import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { LlmClient } from "./types";

/*
 * Claude as the language model for live agents. Agents use it only to reword facts they
 * computed themselves, and check what comes back (see report-runner/narrate.ts), so any
 * failure here just means the plainer template wording is used.
 */

export const AGENT_MODEL = "claude-opus-5-5";
/** Per attempt. With one retry, a run waits at most about 30 s for Claude before using the template. */
const TIMEOUT_MS = 12_000;

const StringArray = z.object({ lines: z.array(z.string()) });

let client: Anthropic | null = null;
function getClient(): Anthropic {
  client ??= new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 1 });
  return client;
}

/** Null when ANTHROPIC_API_KEY isn't set: agents then run in template mode. */
export function claudeFromEnv(): LlmClient | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return {
    async complete({ system, user, format, signal }) {
      const request = {
        model: AGENT_MODEL,
        // Rewording a few short lines: low effort keeps the wait short. Thinking is always on
        // for this model and counts toward max_tokens, so leave it room.
        max_tokens: 4000,
        // If a safety classifier declines, the API retries on a fallback model inside the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default" as const,
        system,
        messages: [{ role: "user" as const, content: user }],
      };

      if (format === "string-array") {
        const response = await getClient().beta.messages.parse(
          { ...request, output_config: { effort: "low", format: betaZodOutputFormat(StringArray) } },
          { signal },
        );
        if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
          throw new Error(`Claude stopped with ${response.stop_reason}`);
        }
        if (!response.parsed_output) throw new Error("Claude returned no lines");
        return JSON.stringify(response.parsed_output.lines);
      }

      const response = await getClient().beta.messages.create(
        { ...request, output_config: { effort: "low" } },
        { signal },
      );
      if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
        throw new Error(`Claude stopped with ${response.stop_reason}`);
      }
      return response.content
        .map((b) => (b.type === "text" ? b.text : ""))
        .join("")
        .slice(0, 8000);
    },
  };
}
