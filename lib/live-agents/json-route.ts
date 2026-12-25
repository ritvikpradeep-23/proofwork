import "server-only";
/**
 * The POST handler shared by agents that take JSON and may read long text with the AI. In order:
 *   1. Same-origin only.
 *   2. Runs per IP, then AI runs per day across all visitors. Past the daily cap, or if the check
 *      itself fails, the run goes ahead without AI.
 *   3. Body size checked before it's read, and a cap on runs at once.
 *   4. A hard time limit on the whole run. What's sent is never stored or logged.
 */
import { getDb } from "@/lib/db/client";
import { attemptsToday, clientIp, isRateLimited, type Limit } from "@/lib/rate-limit";
import { llmFromEnv } from "./llm";
import type { AiOff } from "./no-ai";
import type { AgentResult, LlmClient } from "./types";

export interface JsonRoute<F> {
  id: string;
  limit: Limit;
  /** AI runs per 24 hours across all visitors. */
  dailyAiRuns: number;
  /** The agent's own text limit. JSON escaping can grow text, so the body may be larger. */
  maxTextBytes: number;
  tooLarge: string;
  timeoutMs: number;
  run(body: Record<string, unknown>, ctx: { llm: LlmClient | null; aiOff: AiOff; signal: AbortSignal }): Promise<AgentResult<F | null>>;
  /** More to return with the draft. */
  extra?(facts: F): Record<string, unknown>;
}

const MAX_RUNNING = 4;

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

export function jsonAgentRoute<F>(r: JsonRoute<F>) {
  let running = 0;
  return async function POST(req: Request): Promise<Response> {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (origin && host && originHost(origin) !== host)
      return fail(403, "This page can't run the agent, so open it on the Proofwork site and try there.");

    const db = getDb();
    let llm = llmFromEnv();
    let aiOff: AiOff = "no-key";
    try {
      if (await isRateLimited(db, clientIp(req.headers), r.limit))
        return fail(429, "That's a lot of runs in a short time, so wait 10 minutes and try again.");
      if (llm && (await attemptsToday(db, r.limit.bucket)) > r.dailyAiRuns) {
        llm = null;
        aiOff = "limit";
      }
    } catch (err) {
      console.error(`[${r.id}] rate limit check failed:`, err instanceof Error ? err.name : "unknown");
      if (llm) aiOff = "limit";
      llm = null;
    }

    const len = Number(req.headers.get("content-length") || "0");
    if (!len || len > r.maxTextBytes * 1.5 + 20_000) return fail(413, r.tooLarge);
    if (!(req.headers.get("content-type") || "").includes("application/json"))
      return fail(415, "The request wasn't JSON, so send it with Content-Type: application/json.");

    if (running >= MAX_RUNNING) return fail(503, "The agent is busy right now, so try again in a few seconds.");
    running++;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), r.timeoutMs);
    try {
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return fail(400, "The request couldn't be read, so reload the page and try again.");
      }
      const given = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
      if (Object.values(given).some((v) => typeof v === "string" && v.includes("\u0000")))
        return fail(400, "That isn't plain text, so export it again as .txt or .csv and add that.");

      const result = await Promise.race([
        r.run(given, { llm, aiOff, signal: ctl.signal }),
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
          ...r.extra?.(result.facts),
          meta: result.meta,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch (e) {
      if (e instanceof Error && e.message === "timeout")
        return fail(504, "That took too long, so try again, or run a shorter input.");
      console.error(`[${r.id}] failed:`, e instanceof Error ? e.name : "unknown");
      return fail(500, "Something went wrong on our side and nothing was saved, so try again in a minute.");
    } finally {
      clearTimeout(timer);
      running--;
    }
  };
}
