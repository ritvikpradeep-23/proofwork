/**
 * Report Runner: the weekly client ad report, from Meta Ads, Google Ads and GA4
 * daily exports. One job, done the same way every time.
 */
import type { AgentDefinition, AgentResult } from "../types";
import { compute, type Facts } from "./compute";
import { InputError } from "./csv";
import { ContextSchema, readFiles, type ReportContext } from "./inputs";
import { narrate } from "./narrate";
import { needsHuman, renderReport, templateSummary } from "./render";

export interface ReportRunnerInput {
  files: { name: string; text: string }[];
  context: unknown; // validated here, never trusted
}

export const REPORT_RUNNER_LIMITS = {
  maxFiles: 3,
  maxFileBytes: 1_000_000,
  maxTotalBytes: 2_500_000,
  maxRowsPerFile: 5_000,
};

function reject(errors: string[], started: number): AgentResult<Facts | null> {
  return {
    status: "rejected",
    report: "",
    facts: null,
    needsHuman: [],
    inputErrors: errors,
    meta: {
      agentId: "report-runner",
      agentVersion: reportRunner.meta.version,
      summarySource: "template",
      ms: Date.now() - started,
    },
  };
}

export const reportRunner: AgentDefinition<ReportRunnerInput, Facts | null> = {
  meta: {
    id: "report-runner",
    name: "Report Runner",
    niche: "agency",
    job: "Builds the weekly client performance report from Meta Ads, Google Ads and GA4 exports.",
    version: "1.1.0",
    teamTimeMinutes: 240,
    inputs: [
      "Meta Ads daily export (CSV)",
      "Google Ads daily export (CSV)",
      "GA4 daily export (CSV, optional)",
      "Client name, approver, target, last period's totals",
    ],
    output: "5-line summary, metrics table, campaign table, 'Needs a human' list, DRAFT status line",
  },
  limits: REPORT_RUNNER_LIMITS,

  async run(input, opts) {
    const started = Date.now();
    const L = REPORT_RUNNER_LIMITS;

    // Limits are checked again here, not only in the API route, so the agent is safe wherever it's called from.
    if (!Array.isArray(input.files) || input.files.length === 0)
      return reject(["There are no files yet, so upload at least one CSV export."], started);
    if (input.files.length > L.maxFiles) return reject([`That's more than ${L.maxFiles} files, so upload one per platform.`], started);
    const total = input.files.reduce((a, f) => a + f.text.length, 0);
    if (input.files.some((f) => f.text.length > L.maxFileBytes) || total > L.maxTotalBytes)
      return reject(
        ["A file is too large. Export one week (or one month at most) of daily data per platform."],
        started,
      );

    const ctxParsed = ContextSchema.safeParse(input.context);
    if (!ctxParsed.success)
      return reject(
        ctxParsed.error.issues.map((i) =>
          i.message.includes(", so ")
            ? i.message
            : `The form has a value this agent can't use (${i.path.join(".") || "form"}), so check it and try again.`,
        ),
        started,
      );
    const ctx: ReportContext = ctxParsed.data;

    let facts: Facts;
    try {
      const parsed = readFiles(input.files, L.maxRowsPerFile, ctx.mode);
      facts = compute(parsed, ctx);
    } catch (e) {
      if (e instanceof InputError) return reject([e.message], started);
      throw e; // a real bug: let the route log it and return a generic error
    }

    const needs = needsHuman(facts);
    const template = templateSummary(facts, ctx);
    const { lines, source } = await narrate(template, opts?.llm, opts?.signal);
    const report = renderReport(facts, ctx, lines, needs);

    return {
      status: needs.length ? "needs_input" : "draft",
      report,
      facts,
      needsHuman: needs,
      inputErrors: [],
      meta: {
        agentId: "report-runner",
        agentVersion: this.meta.version,
        summarySource: source,
        ms: Date.now() - started,
      },
    };
  },
};
