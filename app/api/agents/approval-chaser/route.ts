/**
 * POST /api/agents/approval-chaser
 * application/json: { log: string (the approval log, as JSON text), context: { owner } }
 *
 * Guardrails, in order:
 *   1. Same-origin only.
 *   2. Rate limit per IP (hashed, in Postgres when DATABASE_URL is set), and a cap on runs at once.
 *   3. Body size checked before it's read.
 *   4. The agent validates everything again and never trusts the form.
 *   5. A hard time limit on the whole run. The log is never stored or logged.
 * Claude reads replies the rules couldn't, only when ANTHROPIC_API_KEY is set and the daily cap isn't reached.
 */
import { getDb } from "@/lib/db/client";
import { APPROVAL_CHASER_LIMITS as L, approvalChaser } from "@/lib/live-agents/approval-chaser";
import { claudeFromEnv } from "@/lib/live-agents/claude-llm";
import type { LlmClient } from "@/lib/live-agents/types";
import { attemptsToday, clientIp, isRateLimited, type Limit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const RUN_LIMIT: Limit = { bucket: "chaser", limit: 10, windowMs: 10 * 60 * 1000 };
/** Runs per 24 hours, across all visitors, that may use Claude. Past it, unread replies go to a person. */
const DAILY_CLAUDE_CAP = Number(process.env.APPROVAL_CHASER_DAILY_LIMIT) || 300;
const RUN_TIMEOUT_MS = 20_000;
const MAX_RUNNING = 8;
let running = 0;

function fail(status: number, error: string, extra?: Record<string, unknown>) {
  return Response.json({ ok: false, error, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
}

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  // 1. Same-origin
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host && originHost(origin) !== host) return fail(403, "Not allowed.");

  // 2. Rate limit
  const db = getDb();
  let llm: LlmClient | null = claudeFromEnv();
  try {
    if (await isRateLimited(db, clientIp(req.headers), RUN_LIMIT)) {
      return fail(429, "That's a lot of runs in a short time. Try again in 10 minutes.");
    }
    if (llm && (await attemptsToday(db, "chaser")) > DAILY_CLAUDE_CAP) llm = null;
  } catch (err) {
    console.error("[approval-chaser] rate limit check failed:", err instanceof Error ? err.name : "unknown");
    llm = null;
  }

  // 3. Body size before parsing
  const len = Number(req.headers.get("content-length") || "0");
  if (!len || len > L.maxTotalBytes * 2 + 10_000) return fail(413, "The approval log is empty or larger than 512 KB.");
  if (!(req.headers.get("content-type") || "").includes("application/json")) return fail(415, "Send JSON.");

  if (running >= MAX_RUNNING) return fail(503, "Busy right now. Try again in a few seconds.");
  running++;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), RUN_TIMEOUT_MS);
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return fail(400, "The request couldn't be read.");
    }
    const b = (body ?? {}) as { log?: unknown; context?: unknown };
    if (typeof b.log !== "string") return fail(400, "Add the approval log first.");
    if (b.log.includes("\u0000")) return fail(400, "The approval log isn't text.");

    // 4 + 5. Run, with a hard time limit
    const result = await Promise.race([
      approvalChaser.run({ log: b.log, context: b.context }, { llm, signal: ctl.signal }),
      new Promise<never>((_, reject) =>
        ctl.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true }),
      ),
    ]);

    if (result.status === "rejected")
      return fail(422, result.inputErrors.join(" "), { inputErrors: result.inputErrors });
    return Response.json(
      {
        ok: true,
        status: result.status,
        report: result.report,
        needsHuman: result.needsHuman,
        nudges: result.facts!.nudgeDrafts,
        output: result.facts!.output,
        meta: result.meta,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof Error && e.message === "timeout") return fail(504, "That took too long. Try again.");
    console.error("[approval-chaser] failed:", e instanceof Error ? e.name : "unknown");
    return fail(500, "Something went wrong on our side. Your log was not saved.");
  } finally {
    clearTimeout(timer);
    running--;
  }
}
