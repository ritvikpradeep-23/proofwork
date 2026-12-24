import type { ZodType } from "zod";

/**
 * The contract every Proofwork agent follows.
 *
 * One agent = one job, done the same way every time. Keeping every agent behind
 * this one interface is what later makes "teams" (several agents chained
 * together) and "custom agents" (a user-configured copy of an agent) possible
 * without rewriting each agent.
 */

export type Niche =
  | "agency"
  | "saas"
  | "ecom"
  | "ca"
  | "hr"
  | "re"
  | "clinic"
  | "edu"
  | "legal"
  | "hosp"
  | "logi"
  | "dev"
  | "cross"; // works for any business

/** Where a run's output goes: always a draft for a person to approve. */
export type RunStatus = "draft" | "needs_input" | "rejected";

export interface AgentMeta {
  id: string; // stable slug, e.g. "report-runner"
  name: string; // shown on the website
  niche: Niche;
  job: string; // one sentence: the single job it does
  version: string; // bump on any change to logic or prompt
  teamTimeMinutes: number; // how long a person takes, for the proof race
  inputs: string[]; // human-readable list of what it needs
  output: string; // what comes back
}

export interface AgentLimits {
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
  maxRowsPerFile: number;
}

export interface AgentResult<TFacts = unknown> {
  status: RunStatus;
  /** The finished draft (markdown). Empty when status is "rejected". */
  report: string;
  /** Every number in the report comes from here, computed in code. */
  facts: TFacts;
  /** Things a person must check before approving. */
  needsHuman: string[];
  /** Problems with the input that the user can fix. */
  inputErrors: string[];
  meta: {
    agentId: string;
    agentVersion: string;
    /** "ai" if the summary wording came from the language model and passed checks. */
    summarySource: "ai" | "template";
    ms: number;
  };
}

/**
 * A rule a business can change without touching code. The agent page draws a "Your rules"
 * form from these and the agent validates them with zod. Guardrails (drafts only, no
 * invented facts, size limits) are never settings, so no one can switch them off.
 */
export type SettingField =
  | { key: string; label: string; kind: "number"; min: number; max: number; step?: number; help?: string }
  | { key: string; label: string; kind: "text"; maxLength: number; help?: string }
  | { key: string; label: string; kind: "choice"; options: { value: string; label: string }[]; help?: string }
  | { key: string; label: string; kind: "toggle"; help?: string }
  | { key: string; label: string; kind: "multi"; options: { value: string; label: string }[]; help?: string };

export interface AgentSettingsSpec<TSettings = Record<string, unknown>> {
  fields: SettingField[];
  defaults: TSettings;
}

export interface AgentDefinition<TInput, TFacts> {
  meta: AgentMeta;
  limits: AgentLimits;
  /** Rules each business can customise, if the agent has any. */
  settings?: AgentSettingsSpec;
  run(input: TInput, opts?: { llm?: LlmClient | null; signal?: AbortSignal }): Promise<AgentResult<TFacts>>;
}

/**
 * A minimal language-model client, so agents don't depend on one provider. The site's own
 * implementation is lib/live-agents/claude-llm.ts; tests pass in fakes.
 */
export interface LlmClient {
  complete(args: {
    system: string;
    user: string;
    maxTokens: number;
    /** "string-array": the answer must be a JSON array of strings. Clients that can enforce a format do. */
    format?: "string-array";
    /**
     * The answer must be JSON matching this schema. Clients that support structured output
     * enforce it; the agent still validates the answer itself.
     */
    schema?: ZodType;
    /** Per-call time limit in ms, for calls that read long input. */
    timeoutMs?: number;
    signal?: AbortSignal;
  }): Promise<string>;
}
