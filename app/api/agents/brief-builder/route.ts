/**
 * POST /api/agents/brief-builder
 * application/json: { notes: string (transcript or notes), today: "YYYY-MM-DD" (the call's date), settings: {...} }
 *
 * Every run asks Claude to read the notes, so the guardrails are tighter than the other agents':
 *   1. Same-origin only.
 *   2. 6 runs per IP per 10 minutes, and BRIEF_BUILDER_DAILY_LIMIT runs a day across all visitors.
 *   3. Body size checked before it's read; at most a few runs at once.
 *   4. The agent checks every line Claude proposes against the notes, and drops what they don't support.
 *   5. A hard time limit on the whole run. The notes are never stored or logged.
 */
import { getDb } from "@/lib/db/client";
import { BRIEF_LIMITS as L, briefBuilder } from "@/lib/live-agents/brief-builder";
import { claudeFromEnv } from "@/lib/live-agents/claude-llm";
import { attemptsToday, clientIp, isRateLimited, type Limit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RUN_LIMIT: Limit = { bucket: "brief", limit: 6, windowMs: 10 * 60 * 1000 };
/** Runs per 24 hours, across all visitors. Each one is a Claude call on up to 300 KB of notes. */
const DAILY_CAP = Number(process.env.BRIEF_BUILDER_DAILY_LIMIT) || 100;
const RUN_TIMEOUT_MS = 55_000;
const MAX_RUNNING = 4;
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

  const llm = claudeFromEnv();
  if (!llm)
    return fail(503, "Brief Builder needs Claude to read the notes, and it isn't set up on this server yet.", {
      notConfigured: true,
    });

  // 2. Rate limits. If the check itself fails, refuse: every run here costs a Claude call.
  const db = getDb();
  try {
    if (await isRateLimited(db, clientIp(req.headers), RUN_LIMIT))
      return fail(429, "That's a lot of briefs in a short time. Try again in 10 minutes.");
    if ((await attemptsToday(db, "brief")) > DAILY_CAP)
      return fail(429, "Brief Builder has done all its runs for today. Try again tomorrow.");
  } catch (err) {
    console.error("[brief-builder] rate limit check failed:", err instanceof Error ? err.name : "unknown");
    return fail(503, "Busy right now. Try again in a minute.");
  }

  // 3. Body size before parsing (JSON escaping can grow text, so allow for it)
  const len = Number(req.headers.get("content-length") || "0");
  if (!len || len > L.maxTotalBytes * 1.5 + 10_000) return fail(413, "The notes are empty or larger than 300 KB.");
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
    const b = (body ?? {}) as { notes?: unknown; today?: unknown; settings?: unknown };
    if (typeof b.notes !== "string") return fail(400, "Paste the kickoff notes or transcript first.");
    if (b.notes.includes("\u0000")) return fail(400, "The notes aren't text.");

    // 4 + 5. Run, with a hard time limit
    const result = await Promise.race([
      briefBuilder.run(
        { notes: b.notes, today: typeof b.today === "string" ? b.today : "", settings: b.settings },
        { llm, signal: ctl.signal },
      ),
      new Promise<never>((_, reject) =>
        ctl.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true }),
      ),
    ]);

    if (result.status === "rejected" || !result.facts)
      return fail(422, result.inputErrors.join(" "), { inputErrors: result.inputErrors });
    return Response.json(
      {
        ok: true,
        status: result.status,
        report: result.report,
        needsHuman: result.needsHuman,
        dropped: result.facts.dropped,
        meta: result.meta,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof Error && e.message === "timeout") return fail(504, "That took too long. Try again.");
    console.error("[brief-builder] failed:", e instanceof Error ? e.name : "unknown");
    return fail(500, "Something went wrong on our side. Your notes were not saved.");
  } finally {
    clearTimeout(timer);
    running--;
  }
}
