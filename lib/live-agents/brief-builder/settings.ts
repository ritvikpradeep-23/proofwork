import { z } from "zod";
import type { AgentSettingsSpec } from "../types";

export const SECTIONS = [
  ["objective", "Objective"],
  ["product", "Product"],
  ["audience", "Audience"],
  ["keyMessage", "Key message"],
  ["tone", "Tone"],
  ["mandatories", "Mandatories (do & don't)"],
  ["deliverables", "Deliverables"],
  ["budget", "Budget"],
  ["timeline", "Timeline"],
  ["approvals", "Approvals"],
] as const;
export type SectionKey = (typeof SECTIONS)[number][0];

export const BriefSettingsSchema = z.object({
  accountLead: z.string().trim().min(1, "Account lead is required").max(60),
  sections: z
    .array(z.enum(SECTIONS.map((s) => s[0]) as [SectionKey, ...SectionKey[]]))
    .min(3, "Keep at least 3 sections")
    .max(SECTIONS.length),
  flagMissingBudget: z.boolean(),
  showEvidence: z.boolean(),
});
export type BriefSettings = z.infer<typeof BriefSettingsSchema>;

export const BRIEF_DEFAULTS: BriefSettings = {
  accountLead: "",
  sections: SECTIONS.map((s) => s[0]),
  flagMissingBudget: true,
  showEvidence: true,
};

export const briefSettingsSpec: AgentSettingsSpec<BriefSettings> = {
  defaults: BRIEF_DEFAULTS,
  fields: [
    { key: "accountLead", label: "Account lead (approves the brief)", kind: "text", maxLength: 60 },
    {
      key: "sections",
      label: "Sections in your brief template",
      kind: "multi",
      options: SECTIONS.map(([value, label]) => ({ value, label })),
    },
    { key: "flagMissingBudget", label: "Flag a missing budget", kind: "toggle" },
    {
      key: "showEvidence",
      label: "Show where each line came from",
      kind: "toggle",
      help: "Adds the exact quote from the notes under the brief, so the team can check it.",
    },
  ],
};
