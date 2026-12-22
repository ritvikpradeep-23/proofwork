/**
 * Approval Chaser: each morning, which client approvals are still pending, who to nudge today,
 * and the drafted nudges. Nothing is sent; a person approves every nudge.
 */
import { z } from "zod";
import type { AgentDefinition, AgentResult } from "../types";
import { compute, type ChaserFacts } from "./compute";
import { InputError, LIMITS, cleanText, readLog } from "./input";
import { readUnclearReplies } from "./read-replies";
import { needsHuman, nudges, render, type Nudge } from "./render";

export interface ApprovalChaserInput {
  /** The approval log, as JSON text. */
  log: string;
  context: unknown; // validated here, never trusted
}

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

export const approvalChaser: AgentDefinition<ApprovalChaserInput, ChaserResultFacts | null> = {
  meta: {
    id: "approval-chaser",
    name: "Approval Chaser",
    niche: "agency",
    job: "Works out which client approvals are pending, who to nudge today, and drafts polite nudges.",
    version: "1.0.0",
    teamTimeMinutes: 45,
    inputs: ["Approval log (JSON): clients, and each item's messages", "Who approves the nudges"],
    output:
      "Status of every item, today's nudges as drafts, escalations, replies the agency owes, and the pending list oldest first",
  },
  limits: APPROVAL_CHASER_LIMITS,

  async run(input, opts) {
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
      facts: { ...facts, output: toOutput(facts, drafts), nudgeDrafts: drafts },
      needsHuman: needs,
      inputErrors: [],
      meta: {
        agentId: "approval-chaser",
        agentVersion: this.meta.version,
        summarySource: used ? "ai" : "template",
        ms: Date.now() - started,
      },
    };
  },
};
