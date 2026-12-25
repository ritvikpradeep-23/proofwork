/**
 * Agents that actually run. The other catalogue entries in data/agents.json are listings
 * until they appear here. Each agent page checks this list to decide whether to show
 * the "Try it live" tool, and the catalogue marks these agents as live. All of them run with or
 * without an AI key.
 */
import { approvalChaser } from "./approval-chaser";
import { briefBuilder } from "./brief-builder";
import { captionBatcher } from "./caption-batcher";
import { meetingRecapper } from "./meeting-recapper";
import { reportRunner } from "./report-runner";

export const LIVE_AGENTS = {
  "report-runner": reportRunner,
  "approval-chaser": approvalChaser,
  "brief-builder": briefBuilder,
  "meeting-recapper": meetingRecapper,
  "caption-batcher": captionBatcher,
} as const;

export type LiveAgentId = keyof typeof LIVE_AGENTS;

export const isLiveAgent = (id: string): id is LiveAgentId => Object.prototype.hasOwnProperty.call(LIVE_AGENTS, id);
