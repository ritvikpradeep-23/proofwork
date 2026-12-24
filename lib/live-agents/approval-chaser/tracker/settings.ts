/** The agency's nudge SOP, as settings each agency can change (the "Your rules" form). */
import { z } from "zod";
import type { AgentSettingsSpec } from "../../types";

export const ChaserSettingsSchema = z.object({
  accountManager: z.string().trim().min(1, "Account manager is required").max(60),
  nudgeAfterDays: z.number().int().min(1).max(30), // pending this many days since sent
  minDaysBetweenNudges: z.number().int().min(1).max(30),
  maxNudgesBeforeEscalate: z.number().int().min(1).max(10), // after this many, escalate instead
  maxWords: z.number().int().min(15).max(80),
  deadlineWarnDays: z.number().int().min(1).max(30), // flag deadlines in notes this close
  tone: z.enum(["friendly", "formal"]),
  allowEmoji: z.boolean(),
  signOff: z.string().trim().max(40).default(""),
});
export type ChaserSettings = z.infer<typeof ChaserSettingsSchema>;

export const CHASER_DEFAULTS: ChaserSettings = {
  accountManager: "",
  nudgeAfterDays: 2,
  minDaysBetweenNudges: 2,
  maxNudgesBeforeEscalate: 2,
  maxWords: 40,
  deadlineWarnDays: 5,
  tone: "friendly",
  allowEmoji: false,
  signOff: "",
};

export const chaserSettingsSpec: AgentSettingsSpec<ChaserSettings> = {
  defaults: CHASER_DEFAULTS,
  fields: [
    {
      key: "accountManager",
      label: "Account manager (gets escalations, approves drafts)",
      kind: "text",
      maxLength: 60,
    },
    { key: "nudgeAfterDays", label: "First nudge after (days pending)", kind: "number", min: 1, max: 30 },
    { key: "minDaysBetweenNudges", label: "Days between nudges", kind: "number", min: 1, max: 30 },
    {
      key: "maxNudgesBeforeEscalate",
      label: "Nudges before escalating",
      kind: "number",
      min: 1,
      max: 10,
      help: "After this many nudges, the agent stops messaging the client and escalates.",
    },
    { key: "maxWords", label: "Max words per nudge", kind: "number", min: 15, max: 80 },
    { key: "deadlineWarnDays", label: "Flag deadlines within (days)", kind: "number", min: 1, max: 30 },
    {
      key: "tone",
      label: "Tone",
      kind: "choice",
      options: [
        { value: "friendly", label: "Friendly" },
        { value: "formal", label: "Formal" },
      ],
    },
    { key: "allowEmoji", label: "Allow one emoji", kind: "toggle" },
    { key: "signOff", label: "Sign-off (optional)", kind: "text", maxLength: 40 },
  ],
};
