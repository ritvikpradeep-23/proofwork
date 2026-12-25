/** Without AI: three fill-in templates per kind of post. The brackets are for a person to fill. */
import type { Row } from "./input";
import type { CaptionSettings } from "./settings";

const CTA: Record<CaptionSettings["cta"], string> = {
  soft: "Save this for later.",
  question: "[ASK: one question your followers can answer]",
  direct: "[ADD: how to order, book or visit]",
  none: "",
};

/** Matched against post_type in order; the last one fits anything. */
const KINDS: [RegExp, [string, string, string]][] = [
  [
    /reel|video|short/,
    [
      "[HOOK: the first line they read]\n{topic}.\n[SAY: what happens in the video]",
      "{topic}, in one short video.\n[ADD: why it's worth watching to the end]",
      "[ASK: a question the video answers]\n{topic}. Watch to find out.",
    ],
  ],
  [
    /carousel|slides?|document/,
    [
      "{topic}.\nSwipe for [ADD: what each slide shows].",
      "[HOOK: the problem this solves]\n{topic}, slide by slide.",
      "{topic}: [ADD: the one thing to remember].\nSwipe through.",
    ],
  ],
  [
    /story|stories/,
    ["{topic}. [ADD: poll or link]", "[HOOK: three words]\n{topic}.", "{topic}.\n[ADD: what to tap]"],
  ],
  [
    /article|blog|text|thought/,
    [
      "[HOOK: a view your readers may not share]\n{topic}.\n[ADD: what you learned, with one example]",
      "{topic}.\n[ADD: three short points]",
      "[ASK: a question your readers face at work]\n{topic}: [ADD: your answer in two lines].",
    ],
  ],
  [
    /./,
    [
      "{topic}.\n[ADD: one line on why it matters to your followers]",
      "[HOOK: a short first line]\n{topic}.\n[ADD: one detail from the notes]",
      "{topic}: [ADD: what makes this one different].",
    ],
  ],
];

export function templates(row: Row, s: CaptionSettings): string[] {
  const set = KINDS.find(([re]) => re.test(row.postType))![1];
  const topic = row.topic.replace(/[.!?\s]+$/, "");
  return set.map((t) => [`[TEMPLATE] ${t.replace("{topic}", topic)}`, CTA[s.cta]].filter(Boolean).join("\n"));
}
