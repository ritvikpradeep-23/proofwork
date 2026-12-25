/**
 * POST /api/agents/meeting-recapper
 * application/json: { notes: string, callDate: "YYYY-MM-DD", settings: {...} }
 * The guardrails are in lib/live-agents/json-route.ts.
 */
import { jsonAgentRoute } from "@/lib/live-agents/json-route";
import { meetingRecapper, RECAP_LIMITS } from "@/lib/live-agents/meeting-recapper";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = jsonAgentRoute({
  id: "meeting-recapper",
  limit: { bucket: "recap", limit: 6, windowMs: 10 * 60 * 1000 },
  dailyAiRuns: Number(process.env.MEETING_RECAPPER_DAILY_LIMIT) || 100,
  maxTextBytes: RECAP_LIMITS.maxTotalBytes,
  tooLarge: "The notes are empty or larger than 300 KB, so paste one call's notes.",
  timeoutMs: 55_000,
  run: (b, { llm, aiOff, signal }) =>
    meetingRecapper.run(
      {
        notes: typeof b.notes === "string" ? b.notes : "",
        callDate: typeof b.callDate === "string" ? b.callDate : "",
        settings: b.settings,
        aiOff,
      },
      { llm, signal },
    ),
  extra: (f) => ({ dropped: f.dropped }),
});
