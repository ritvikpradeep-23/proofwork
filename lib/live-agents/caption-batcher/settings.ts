import { z } from "zod";
import type { AgentSettingsSpec } from "../types";

export const CaptionSettingsSchema = z.object({
  approver: z.string().trim().min(1).max(60),
  length: z.enum(["short", "medium", "long"]),
  emoji: z.boolean(),
  hashtags: z.number().int().min(0).max(30),
  cta: z.enum(["question", "soft", "direct", "none"]),
  language: z.enum(["english", "mix"]),
});
export type CaptionSettings = z.infer<typeof CaptionSettingsSchema>;

/** Most words in a caption, hashtags aside. X's own limit is tighter still. */
export const MAX_WORDS = { short: 40, medium: 90, long: 220 } as const;

export const captionSettingsSpec: AgentSettingsSpec<CaptionSettings> = {
  defaults: {
    approver: "Account manager",
    length: "medium",
    emoji: true,
    hashtags: 5,
    cta: "soft",
    language: "english",
  },
  fields: [
    { key: "approver", label: "Who approves the captions", kind: "text", maxLength: 60 },
    {
      key: "length",
      label: "Caption length",
      kind: "choice",
      options: [
        { value: "short", label: `Short (up to ${MAX_WORDS.short} words)` },
        { value: "medium", label: `Medium (up to ${MAX_WORDS.medium} words)` },
        { value: "long", label: `Long (up to ${MAX_WORDS.long} words)` },
      ],
    },
    {
      key: "emoji",
      label: "Allow emoji",
      kind: "toggle",
      help: "If the brand rules say no emoji, that wins.",
    },
    {
      key: "hashtags",
      label: "Hashtags per caption (most)",
      kind: "number",
      min: 0,
      max: 30,
      help: "Required hashtags are always added, even past this number.",
    },
    {
      key: "cta",
      label: "Call to action",
      kind: "choice",
      options: [
        { value: "soft", label: "Soft (save, share, have a look)" },
        { value: "question", label: "A question to answer" },
        { value: "direct", label: "Direct (order, book, visit)" },
        { value: "none", label: "None" },
      ],
    },
    {
      key: "language",
      label: "Language",
      kind: "choice",
      options: [
        { value: "english", label: "English" },
        { value: "mix", label: "Malayalam-English mix" },
      ],
    },
  ],
};
