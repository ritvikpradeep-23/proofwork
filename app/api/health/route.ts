import { aiStatus } from "@/lib/live-agents/llm";

// Read on each request, so the answer follows the server's settings and not the last build's.
export const dynamic = "force-dynamic";

/** GET /api/health: whether the agents have an AI model, and which. Never the key. */
export function GET() {
  return Response.json(aiStatus(), { headers: { "Cache-Control": "no-store" } });
}
