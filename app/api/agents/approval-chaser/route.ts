/**
 * POST /api/agents/approval-chaser, application/json, one of:
 *   { tracker: string (CSV text), threads?: string (chat text), today: "YYYY-MM-DD", settings: {...} }
 *   { log: string (the approval log, as JSON text), context: { owner } }
 *
 * Guardrails, in order:
 *   1. Same-origin only.
 *   2. Rate limit per IP (hashed, in Postgres when DATABASE_URL is set), and a cap on runs at once.
 *   3. Body size checked before it's read.
 *   4. The agent validates everything again and never trusts the form.
 *   5. A hard time limit on the whole run. The log is never stored or logged.
 * Claude rewords tracker nudges (checked before use) or reads log replies the rules couldn't,
 * only when ANTHROPIC_API_KEY is set and the daily cap isn't reached.
 */
import { getDb } from "@/lib/db/client";
import { approvalChaser, TRACKER_LIMITS } from "@/lib/live-agents/approval-chaser";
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
  // JSON escaping can grow text; allow for it on top of the agent's own limits, which it checks again.
  if (!len || len > TRACKER_LIMITS.maxTotalBytes * 1.5 + 10_000)
    return fail(413, "The upload is empty or too large (500 KB a file at most).");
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
    const b = (body ?? {}) as {
      log?: unknown;
      context?: unknown;
      tracker?: unknown;
      threads?: unknown;
      today?: unknown;
      settings?: unknown;
    };
    const texts = [b.log, b.tracker, b.threads].filter((t): t is string => typeof t === "string");
    if (!texts.length) return fail(400, "Add the approvals tracker (CSV) or the approval log (JSON) first.");
    if (texts.some((t) => t.includes("\u0000"))) return fail(400, "That file isn't text.");
    if (b.threads !== undefined && typeof b.threads !== "string") return fail(400, "The chats must be text.");

    // 4 + 5. Run, with a hard time limit
    const run =
      typeof b.tracker === "string"
        ? approvalChaser.run(
            {
              tracker: b.tracker,
              threads: typeof b.threads === "string" && b.threads.trim() ? b.threads : undefined,
              today: typeof b.today === "string" ? b.today : "",
              settings: b.settings,
            },
            { llm, signal: ctl.signal },
          )
        : approvalChaser.run(
            { log: typeof b.log === "string" ? b.log : "", context: b.context },
            { llm, signal: ctl.signal },
          );
    const result = await Promise.race([
      run,
      new Promise<never>((_, reject) =>
        ctl.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true }),
      ),
    ]);

    if (result.status === "rejected" || !result.facts)
      return fail(422, result.inputErrors.join(" "), { inputErrors: result.inputErrors });
    const f = result.facts;
    return Response.json(
      {
        ok: true,
        status: result.status,
        report: result.report,
        needsHuman: result.needsHuman,
        nudges: f.format === "tracker" ? f.nudges : f.nudgeDrafts,
        // The decisions as JSON, for a tracker or a tool to read.
        output:
          f.format === "tracker"
            ? f.decisions.map((d) => ({
                id: d.item.id,
                client: d.item.client,
                action: d.action,
                nudge_level: d.level || null,
                days_pending: d.daysPending,
                reason: d.reason,
                resume_on: d.resumeOn,
                do_not_contact: d.doNotContact,
                deadline: d.deadline,
              }))
            : f.output,
        meta: result.meta,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof Error && e.message === "timeout") return fail(504, "That took too long. Try again.");
    console.error("[approval-chaser] failed:", e instanceof Error ? e.name : "unknown");
    return fail(500, "Something went wrong on our side. Nothing you sent was saved.");
  } finally {
    clearTimeout(timer);
    running--;
  }
}
