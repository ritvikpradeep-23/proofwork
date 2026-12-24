/**
 * Agents that actually run. The other catalogue entries in data/agents.json are listings
 * until they appear here. Each agent page checks this list to decide whether to show
 * the "Try it live" tool, and the catalogue marks these agents as live.
 */
import { approvalChaser } from "./approval-chaser";
import { briefBuilder } from "./brief-builder";
import { reportRunner } from "./report-runner";

export const LIVE_AGENTS = {
  "report-runner": reportRunner,
  "approval-chaser": approvalChaser,
  "brief-builder": briefBuilder,
} as const;

export type LiveAgentId = keyof typeof LIVE_AGENTS;

export const isLiveAgent = (id: string): id is LiveAgentId => Object.prototype.hasOwnProperty.call(LIVE_AGENTS, id);

/** Agents that can't run at all without Claude (the others fall back to fixed wording). */
const NEEDS_CLAUDE = new Set<string>(["brief-builder"]);

/**
 * Whether the site can run this agent right now. Read when pages are built, so set
 * ANTHROPIC_API_KEY before deploying for Brief Builder to show as live.
 */
export const canRun = (id: string) =>
  isLiveAgent(id) && (!NEEDS_CLAUDE.has(id) || Boolean(process.env.ANTHROPIC_API_KEY));
