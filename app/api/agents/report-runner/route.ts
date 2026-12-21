/**
 * POST /api/agents/report-runner
 * multipart/form-data: files (1 to 3 CSVs) + context (JSON string)
 *
 * Guardrails, in order:
 *   1. Same-origin only (other sites can't spend our quota).
 *   2. Rate limit per IP (hashed, in Postgres when DATABASE_URL is set), and a cap on runs at once.
 *   3. Body size checked before the files are read.
 *   4. Only .csv files, with size and count limits.
 *   5. The agent validates everything again and never trusts the form.
 *   6. A hard time limit on the whole run. Files are never stored or logged.
 * Claude rewords the summary only when ANTHROPIC_API_KEY is set and the daily cap isn't reached.
 */
import { getDb } from "@/lib/db/client";
import { claudeFromEnv } from "@/lib/live-agents/claude-llm";
import { REPORT_RUNNER_LIMITS as L, reportRunner } from "@/lib/live-agents/report-runner";
import type { LlmClient } from "@/lib/live-agents/types";
import { attemptsToday, clientIp, isRateLimited, type Limit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Per IP: enough to try both samples and a few real exports. */
const RUN_LIMIT: Limit = { bucket: "agent", limit: 10, windowMs: 10 * 60 * 1000 };
/** Runs per 24 hours, across all visitors, that may use Claude. Past it, runs use the template wording. */
const DAILY_CLAUDE_CAP = Number(process.env.REPORT_RUNNER_DAILY_LIMIT) || 300;
const RUN_TIMEOUT_MS = 25_000;
/** Runs at once on this server instance, so a burst can't slow the site for everyone. */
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
      return fail(429, "That's a lot of reports in a short time. Try again in 10 minutes.");
    }
    if (llm && (await attemptsToday(db, "agent")) > DAILY_CLAUDE_CAP) llm = null;
  } catch (err) {
    // The run itself is cheap; only Claude costs money. If the limiter can't be checked, skip Claude.
    console.error("[report-runner] rate limit check failed:", err instanceof Error ? err.name : "unknown");
    llm = null;
  }

  // 3. Body size before parsing
  const len = Number(req.headers.get("content-length") || "0");
  if (!len || len > L.maxTotalBytes + 200_000) {
    return fail(413, "The upload is empty or too large. Export one week of daily data.");
  }
  if (!(req.headers.get("content-type") || "").includes("multipart/form-data")) {
    return fail(415, "Send the files as a form upload.");
  }

  if (running >= MAX_RUNNING) return fail(503, "Busy right now. Try again in a few seconds.");
  running++;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), RUN_TIMEOUT_MS);
  try {
    const form = await req.formData();

    // 4. Files
    const entries = form.getAll("files").filter((v): v is File => typeof v !== "string");
    if (entries.length === 0) return fail(400, "Add at least one CSV export.");
    if (entries.length > L.maxFiles) return fail(400, `Add at most ${L.maxFiles} files.`);
    const files: { name: string; text: string }[] = [];
    for (const f of entries) {
      const name = f.name.slice(0, 60);
      if (!/\.csv$/i.test(f.name)) return fail(400, `${name} is not a .csv file.`);
      if (f.size > L.maxFileBytes) return fail(413, `${name} is larger than 1 MB.`);
      const text = await f.text();
      if (text.includes("\u0000")) return fail(400, `${name} isn't a text CSV.`);
      files.push({ name: f.name, text });
    }

    let context: unknown;
    try {
      const raw = form.get("context");
      context = typeof raw === "string" && raw.length < 5_000 ? JSON.parse(raw) : null;
    } catch {
      return fail(400, "The form details couldn't be read.");
    }

    // 5 + 6. Run, with a hard time limit
    const result = await Promise.race([
      reportRunner.run({ files, context }, { llm, signal: ctl.signal }),
      new Promise<never>((_, reject) =>
        ctl.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true }),
      ),
    ]);

    if (result.status === "rejected")
      return fail(422, result.inputErrors.join(" "), { inputErrors: result.inputErrors });
    return Response.json(
      { ok: true, status: result.status, report: result.report, needsHuman: result.needsHuman, meta: result.meta },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof Error && e.message === "timeout")
      return fail(504, "That took too long. Try again with one week of data.");
    // Log the error type only, never the uploaded data.
    console.error("[report-runner] failed:", e instanceof Error ? e.name : "unknown");
    return fail(500, "Something went wrong on our side. Your files were not saved.");
  } finally {
    clearTimeout(timer);
    running--;
  }
}
