import { z } from "zod";
import type { AgentSettingsSpec } from "../types";

export const RecapSettingsSchema = z.object({
  signOff: z.string().trim().min(1).max(60),
  tone: z.enum(["friendly", "formal"]),
  maxWords: z.number().int().min(80).max(600),
  internalList: z.boolean(),
});
export type RecapSettings = z.infer<typeof RecapSettingsSchema>;

export const recapSettingsSpec: AgentSettingsSpec<RecapSettings> = {
  defaults: { signOff: "Account manager", tone: "friendly", maxWords: 250, internalList: true },
  fields: [
    { key: "signOff", label: "Sign-off name (approves and sends the email)", kind: "text", maxLength: 60 },
    {
      key: "tone",
      label: "Tone",
      kind: "choice",
      options: [
        { value: "friendly", label: "Friendly" },
        { value: "formal", label: "Formal" },
      ],
    },
    {
      key: "maxWords",
      label: "Max words in the email",
      kind: "number",
      min: 80,
      max: 600,
      step: 10,
      help: "Open questions are left out first. Decisions and action items never are.",
    },
    { key: "internalList", label: "Add the internal to-do list", kind: "toggle" },
  ],
};
