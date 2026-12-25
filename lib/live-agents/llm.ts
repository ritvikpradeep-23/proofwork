import "server-only";
import { z } from "zod";
import { AGENT_MODEL, claudeFromEnv } from "./claude-llm";
import type { LlmClient } from "./types";

/*
 * Picks the language model for the live agents:
 *   1. ANTHROPIC_API_KEY set: Claude (claude-llm.ts).
 *   2. Otherwise LLM_API_KEY + LLM_BASE_URL + LLM_MODEL: any service with an OpenAI-compatible
 *      chat endpoint.
 *   3. Neither: null, and every agent runs in its no-AI mode.
 *
 * A free option is Google Gemini (key from https://aistudio.google.com/apikey):
 *   LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
 *   LLM_MODEL=gemini-3.8-flash
 * On Google's unpaid tier, Google may use what you send to improve its products and people may
 * read it, so don't run confidential client material through it. A billing-enabled project isn't
 * used that way. Model names change: check https://ai.google.dev/gemini-api/docs/models.
 */

const TIMEOUT_MS = 20_000;

interface CompatibleConfig {
  key: string;
  baseUrl: string;
  model: string;
}

/** Null unless all three are set and the address is https (http only for this computer). */
function compatibleConfig(): CompatibleConfig | null {
  const key = process.env.LLM_API_KEY?.trim();
  const base = process.env.LLM_BASE_URL?.trim();
  const model = process.env.LLM_MODEL?.trim();
  if (!key || !base || !model) return null;
  try {
    const u = new URL(base);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    if (u.protocol !== "https:" && !(local && u.protocol === "http:")) return null;
  } catch {
    return null;
  }
  return { key, baseUrl: base.replace(/\/+$/, ""), model };
}

const Lines = z.object({ lines: z.array(z.string()) });
const Reply = z.object({
  choices: z.array(z.object({ finish_reason: z.string().nullish(), message: z.object({ content: z.string().nullish() }) })).min(1),
});

function jsonFormat(schema: z.ZodType) {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return { type: "json_schema", json_schema: { name: "answer", strict: true, schema: json } };
}

export function compatibleClient(c: CompatibleConfig): LlmClient {
  return {
    async complete({ system, user, format, schema, timeoutMs, signal }) {
      const limit = AbortSignal.timeout(timeoutMs ?? TIMEOUT_MS);
      const shape = schema ?? (format === "string-array" ? Lines : null);
      const res = await fetch(`${c.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.key}` },
        // No output cap is sent: services count thinking toward it differently, and a cut-off answer
        // is refused below anyway. The time limit bounds the call.
        body: JSON.stringify({
          model: c.model,
          messages: [
            {
              role: "system",
              content: schema || !shape ? system : `${system}\nReturn the array as the "lines" field of a JSON object.`,
            },
            { role: "user", content: user },
          ],
          ...(shape ? { response_format: jsonFormat(shape) } : {}),
        }),
        signal: signal ? AbortSignal.any([signal, limit]) : limit,
        redirect: "error",
      });
      // The status only: an error body can repeat what was sent.
      if (!res.ok) throw new Error(`The AI service answered ${res.status}`);
      const choice = Reply.parse(await res.json()).choices[0]!;
      if (choice.finish_reason && choice.finish_reason !== "stop")
        throw new Error(`The AI service stopped with ${choice.finish_reason}`);
      const text = choice.message.content ?? "";
      if (!text) throw new Error("The AI service returned nothing");
      if (schema) return JSON.stringify(schema.parse(JSON.parse(text)));
      if (shape) return JSON.stringify(Lines.parse(JSON.parse(text)).lines);
      return text.slice(0, 8000);
    },
  };
}

export function llmFromEnv(): LlmClient | null {
  const claude = claudeFromEnv();
  if (claude) return claude;
  const c = compatibleConfig();
  return c ? compatibleClient(c) : null;
}

/** What /api/health says. Never includes a key. */
export function aiStatus(): { ai: boolean; model: string | null } {
  if (process.env.ANTHROPIC_API_KEY) return { ai: true, model: AGENT_MODEL };
  const c = compatibleConfig();
  return c ? { ai: true, model: c.model } : { ai: false, model: null };
}
