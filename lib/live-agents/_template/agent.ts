/**
 * EMPTY AGENT TEMPLATE. Copy this folder to lib/live-agents/<agent-id>/ and fill in.
 * Read AGENT_SPEC.md first. Code follows the spec, not the other way round.
 *
 * Shape every agent follows:
 *   1. parse   - read and validate the input. Reject clearly; never guess.
 *   2. compute - every number and flag, in plain code. Deterministic.
 *   3. narrate - (optional) the language model rewords the facts. Its output is checked.
 *   4. render  - build the final draft from the facts.
 */
import type { AgentDefinition, AgentResult } from "../types";

// Replace with the real input shape.
// e.g. files: { name: string; text: string }[];
export type TemplateInput = Record<string, unknown>;

// Replace with the facts the agent computes.
// e.g. total: number;
export type TemplateFacts = Record<string, unknown>;

export const templateAgent: AgentDefinition<TemplateInput, TemplateFacts> = {
  meta: {
    id: "template",
    name: "Template agent",
    niche: "cross",
    job: "Describe the single job in one sentence.",
    version: "0.0.0",
    teamTimeMinutes: 0,
    inputs: [],
    output: "",
  },
  limits: { maxFiles: 1, maxFileBytes: 512_000, maxTotalBytes: 512_000, maxRowsPerFile: 1_000 },

  async run(): Promise<AgentResult<TemplateFacts>> {
    const started = Date.now();
    // 1. parse
    // 2. compute
    // 3. narrate (optional, verified)
    // 4. render
    return {
      status: "rejected",
      report: "",
      facts: {},
      needsHuman: [],
      inputErrors: ["This agent is not built yet."],
      meta: { agentId: "template", agentVersion: "0.0.0", summarySource: "template", ms: Date.now() - started },
    };
  },
};
