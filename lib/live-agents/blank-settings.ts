import type { AgentSettingsSpec } from "./types";

const isBlank = (v: unknown) =>
  v === undefined || v === null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0);

/**
 * A blank setting never stops a run: the default is used, and a line for "Needs a human" says so.
 * Settings that were never sent get the default quietly. Anything filled in is left for zod to check.
 */
export function fillBlankSettings<T>(spec: AgentSettingsSpec<T>, given: unknown): { values: unknown; notes: string[] } {
  const defaults = spec.defaults as Record<string, unknown>;
  const input = given && typeof given === "object" && !Array.isArray(given) ? (given as Record<string, unknown>) : {};
  const values: Record<string, unknown> = { ...defaults, ...input };
  const notes: string[] = [];
  for (const f of spec.fields) {
    if (!(f.key in input) || !isBlank(input[f.key])) continue;
    values[f.key] = defaults[f.key];
    if (isBlank(defaults[f.key])) continue; // optional: blank is fine
    const label = f.label.replace(/\s*\(.*\)$/, "");
    const used = Array.isArray(defaults[f.key]) ? "the default" : `"${String(defaults[f.key])}"`;
    notes.push(`${label} was left blank, so this draft uses ${used}. Fill it in and run again to change it.`);
  }
  return { values, notes };
}
