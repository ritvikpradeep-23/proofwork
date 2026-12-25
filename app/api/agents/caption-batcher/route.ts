/**
 * POST /api/agents/caption-batcher
 * application/json: { calendar: string (CSV text), rules?: string, settings: {...} }
 * The guardrails are in lib/live-agents/json-route.ts.
 */
import { CAPTION_LIMITS, captionBatcher, toCsv } from "@/lib/live-agents/caption-batcher";
import { jsonAgentRoute } from "@/lib/live-agents/json-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = jsonAgentRoute({
  id: "caption-batcher",
  limit: { bucket: "captions", limit: 6, windowMs: 10 * 60 * 1000 },
  // A full calendar is up to ten AI calls, so fewer runs a day than the other agents.
  dailyAiRuns: Number(process.env.CAPTION_BATCHER_DAILY_LIMIT) || 50,
  maxTextBytes: CAPTION_LIMITS.maxTotalBytes,
  tooLarge: "The calendar is empty or larger than 200 KB, so upload one month at a time.",
  timeoutMs: 55_000,
  run: (b, { llm, aiOff, signal }) =>
    captionBatcher.run(
      {
        calendar: typeof b.calendar === "string" ? b.calendar : "",
        rules: typeof b.rules === "string" ? b.rules : "",
        settings: b.settings,
        aiOff,
      },
      { llm, signal },
    ),
  extra: (f) => ({ csv: toCsv(f.captions) }),
});
