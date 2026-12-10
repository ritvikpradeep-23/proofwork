import { z } from "zod";
import { AGENTS, NICHES } from "@/lib/agents";
import { claudeEnabled, matchWithClaude } from "@/lib/claude-match";
import { getDb } from "@/lib/db/client";
import { matchAgents } from "@/lib/match";
import { attemptsToday, clientIp, isRateLimited, type Limit } from "@/lib/rate-limit";

/** Per IP: plenty for someone trying a few phrasings, too few to run up a bill. */
const MATCH_LIMIT: Limit = { bucket: "match", limit: 20, windowMs: 10 * 60 * 1000 };
/** Claude calls across all visitors per 24 hours. Past it, everyone gets the word matcher. */
const DAILY_CAP = Number(process.env.MATCH_DAILY_LIMIT) || 500;

const Body = z.object({
  text: z.string().trim().min(1).max(300),
  niche: z
    .string()
    .nullish()
    .transform((v) => (v && NICHES.some((n) => n.id === v) ? v : null)),
});

export type MatchResponse = {
  /** "claude" when Claude picked the agents, "words" when the word matcher did. */
  source: "claude" | "words";
  understood: string;
  matches: { id: string; reason?: string; matched?: string[] }[];
};

function json(status: number, body: unknown) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

function byWords(text: string, niche: string | null): MatchResponse {
  const found = matchAgents(AGENTS, text, { niche });
  return { source: "words", understood: "", matches: found.map((r) => ({ id: r.agent.id, matched: r.matched })) };
}

/** POST /api/match: { text, niche? } → up to three agents. Never stores what the visitor typed. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host && originHost(origin) !== host) return json(403, { error: "Not allowed." });
  if (!req.headers.get("content-type")?.includes("application/json")) return json(415, { error: "Send JSON." });

  const raw = await req.text();
  if (raw.length > 2_000) return json(413, { error: "That's too long." });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "Couldn't read that request." });
  }
  const parsed = Body.safeParse(body);
  if (!parsed.success) return json(400, { error: "Describe the work in 1 to 300 characters." });
  const { text, niche } = parsed.data;

  if (!claudeEnabled()) return json(200, byWords(text, niche));

  const db = getDb();
  try {
    if (await isRateLimited(db, clientIp(req.headers), MATCH_LIMIT)) return json(200, byWords(text, niche));
    if ((await attemptsToday(db, "match")) > DAILY_CAP) return json(200, byWords(text, niche));
  } catch (err) {
    // If the limiter can't be checked, don't spend on Claude.
    console.error("[match] rate limit check failed:", err);
    return json(200, byWords(text, niche));
  }

  const result = await matchWithClaude(text, niche);
  if (!result) return json(200, byWords(text, niche));
  return json(200, { source: "claude", ...result } satisfies MatchResponse);
}
