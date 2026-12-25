/**
 * POST /api/agents/brief-builder
 * application/json: { notes: string (transcript or notes), today: "YYYY-MM-DD" (the call's date), settings: {...} }
 *
 * The guardrails are in lib/live-agents/json-route.ts. The agent checks every line the AI proposes
 * against the notes and drops what they don't support; without AI it pulls exact matches only.
 */
import { BRIEF_LIMITS, briefBuilder } from "@/lib/live-agents/brief-builder";
import { jsonAgentRoute } from "@/lib/live-agents/json-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = jsonAgentRoute({
  id: "brief-builder",
  limit: { bucket: "brief", limit: 6, windowMs: 10 * 60 * 1000 },
  dailyAiRuns: Number(process.env.BRIEF_BUILDER_DAILY_LIMIT) || 100,
  maxTextBytes: BRIEF_LIMITS.maxTotalBytes,
  tooLarge: "The notes are empty or larger than 300 KB, so paste one call's notes.",
  timeoutMs: 55_000,
  run: (b, { llm, aiOff, signal }) =>
    briefBuilder.run(
      {
        notes: typeof b.notes === "string" ? b.notes : "",
        today: typeof b.today === "string" ? b.today : "",
        settings: b.settings,
        aiOff,
      },
      { llm, signal },
    ),
  extra: (f) => ({ dropped: f.dropped }),
});
