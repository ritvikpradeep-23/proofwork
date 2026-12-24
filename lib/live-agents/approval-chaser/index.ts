/**
 * Approval Chaser: each morning, which client approvals are still pending, who to nudge today,
 * and the drafted nudges. Nothing is sent; a person approves every nudge.
 *
 * Two ways in, one agent:
 *   - tracker: the agency's approvals tracker (CSV), recent client chats, and its own nudge
 *     rules (the "Your rules" settings). See tracker/.
 *   - log: a JSON log of every message per item, read message by message. See compute.ts.
 */
import { z } from "zod";
import type { AgentDefinition, AgentResult, LlmClient } from "../types";
import { compute, type ChaserFacts } from "./compute";
import { InputError, LIMITS, cleanText, readLog } from "./input";
import { readUnclearReplies } from "./read-replies";
import { needsHuman, nudges, render, type Nudge } from "./render";
import { chaserSettingsSpec } from "./tracker/settings";
import { runTracker, TRACKER_LIMITS, type TrackerFacts, type TrackerInput } from "./tracker/run";

export { TRACKER_LIMITS, type TrackerFacts, type TrackerInput };

export interface LogInput {
  /** The approval log, as JSON text. */
  log: string;
  context: unknown; // validated here, never trusted
}

export type ApprovalChaserInput = LogInput | TrackerInput;

export const APPROVAL_CHASER_LIMITS = {
  maxFiles: 1,
  maxFileBytes: LIMITS.maxBytes,
  maxTotalBytes: LIMITS.maxBytes,
  maxRowsPerFile: LIMITS.maxItems,
};

const Context = z.object({
  owner: z
    .string()
    .transform((s) => cleanText(s, 80))
    .pipe(z.string().min(1, "Who approves the nudges is required.")),
});

/** The decisions as JSON, in the shape the test kit's grade.py checks. */
export interface ChaserOutput {
  status: Record<string, string>;
  nudge_today: string[];
  do_not_nudge_reason: Record<string, string>;
  escalate_to_account_manager: string[];
  needs_reply_from_agency: string[];
  pending_list_oldest_first: string[];
  nudges: Record<string, string>;
}

export interface ChaserResultFacts extends ChaserFacts {
  format: "log";
  output: ChaserOutput;
  nudgeDrafts: Nudge[];
}

export function toOutput(f: ChaserFacts, drafts: Nudge[]): ChaserOutput {
  return {
    status: Object.fromEntries(f.items.map((i) => [i.id, i.status])),
    nudge_today: f.nudgeToday,
    do_not_nudge_reason: Object.fromEntries(f.items.filter((i) => i.action !== "nudge").map((i) => [i.id, i.reason])),
    escalate_to_account_manager: f.escalate,
    needs_reply_from_agency: f.needsReplyFromAgency,
    pending_list_oldest_first: f.pendingOldestFirst,
    nudges: Object.fromEntries(drafts.map((n) => [n.id, n.text])),
  };
}

function reject(errors: string[], started: number): AgentResult<ChaserResultFacts | null> {
  return {
    status: "rejected",
    report: "",
    facts: null,
    needsHuman: [],
    inputErrors: errors,
    meta: {
      agentId: "approval-chaser",
      agentVersion: approvalChaser.meta.version,
      summarySource: "template",
      ms: Date.now() - started,
    },
  };
}

type RunOpts = { llm?: LlmClient | null; signal?: AbortSignal };

interface ApprovalChaserAgent extends AgentDefinition<ApprovalChaserInput, ChaserResultFacts | TrackerFacts | null> {
  run(input: LogInput, opts?: RunOpts): Promise<AgentResult<ChaserResultFacts | null>>;
  run(input: TrackerInput, opts?: RunOpts): Promise<AgentResult<TrackerFacts | null>>;
  run(input: ApprovalChaserInput, opts?: RunOpts): Promise<AgentResult<ChaserResultFacts | TrackerFacts | null>>;
}

export const isTrackerInput = (i: ApprovalChaserInput): i is TrackerInput =>
  typeof (i as { tracker?: unknown }).tracker === "string";

export const approvalChaser: ApprovalChaserAgent = {
  meta: {
    id: "approval-chaser",
    name: "Approval Chaser",
    niche: "agency",
    job: "Works out which client approvals are pending, who to nudge, wait on or escalate today, and drafts polite nudges.",
    version: "1.1.0",
    teamTimeMinutes: 45,
    inputs: [
      "Approvals tracker (CSV) and recent client chats (optional), or an approval log (JSON)",
      "Your nudge rules, and who approves the nudges",
    ],
    output:
      "Decision for every item, today's nudges as drafts, escalations, replies the agency owes, and the pending list oldest first",
  },
  limits: APPROVAL_CHASER_LIMITS,
  settings: chaserSettingsSpec as unknown as AgentDefinition<unknown, unknown>["settings"],

  // One implementation behind the three signatures above.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async run(input: any, opts?: RunOpts): Promise<any> {
    if (isTrackerInput(input)) return runTracker(input, opts, approvalChaser.meta.version);
    return runLog(input, opts);
  },
};

async function runLog(input: LogInput, opts?: RunOpts): Promise<AgentResult<ChaserResultFacts | null>> {
  const started = Date.now();
  if (typeof input.log !== "string" || !input.log.trim()) return reject(["Add the approval log first."], started);
  if (input.log.length > LIMITS.maxBytes) return reject(["The approval log is larger than 512 KB."], started);
  const ctx = Context.safeParse(input.context);
  if (!ctx.success)
    return reject(
      ctx.error.issues.map((i) => i.message),
      started,
    );

  let log;
  try {
    log = readLog(input.log);
  } catch (e) {
    if (e instanceof InputError) return reject([e.message], started);
    throw e;
  }

  const { readings, used } = await readUnclearReplies(log, opts?.llm, opts?.signal);
  const facts = compute(log, readings);
  const drafts = nudges(facts);
  const needs = needsHuman(facts);
  const report = render(facts, ctx.data.owner);

  return {
    status: needs.length ? "needs_input" : "draft",
    report,
    facts: { ...facts, format: "log", output: toOutput(facts, drafts), nudgeDrafts: drafts },
    needsHuman: needs,
    inputErrors: [],
    meta: {
      agentId: "approval-chaser",
      agentVersion: approvalChaser.meta.version,
      summarySource: used ? "ai" : "template",
      ms: Date.now() - started,
    },
  };
}
