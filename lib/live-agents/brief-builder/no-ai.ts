/**
 * Brief Builder without AI. Fixed rules pull only what the notes say outright, each with the words
 * it came from; index.ts then checks them the same way it checks the AI's lines. Everything else
 * stays [MISSING]. When a line is hedged ("maybe four reels?"), it isn't pulled.
 */
import { findDates } from "../notes";
import type { Claim } from "./verify";

export interface Pulled {
  mandatories: (Claim & { kind: "do" | "dont" })[];
  deliverables: (Claim & { count: number })[];
  budget: Claim[];
  timeline: { label: string; date: string; evidence: string }[];
  approvals: Claim[];
  /** Things found but not safe to file, for a person. */
  asks: string[];
}

const COUNT: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30,
};
const NOUN =
  "reels?|posts?|statics?|stories|story|carousels?|videos?|creatives?|banners?|ads?|emails?|newsletters?|blogs?|articles?|scripts?|posters?|flyers?|brochures?|mockups?|captions?|photos?|logos?|pages?";
// A count, up to three describing words, then something an agency delivers.
const DELIVERABLE = new RegExp(
  `(?<![\\w,.₹/-])(\\d{1,3}|${Object.keys(COUNT).join("|")})\\s+((?:(?!(?:of|the|in|on|for|and|or|to|a|an)\\b)[\\w'-]+\\s+){0,3}?(?:${NOUN}))\\b(?!\\s+(?:${NOUN})\\b)`,
  "gi",
);
const AMOUNT = /(?:₹|\brs\.?|\binr)\s*\d|\b\d[\d,.]*\s*(?:lakhs?|lacs?|crores?)\b/i;
const HEDGED = /\?|\b(maybe|perhaps|might|not sure|let'?s see|or so|tentative(ly)?|not (decided|discussed|confirmed)|tbd)\b/i;
const NAME = "[A-Z][\\p{L}.]+(?:\\s[A-Z][\\p{L}.]+){0,2}";
const NOT_A_NAME = /^(I|We|He|She|They|It|You|Who|Nobody|Someone|Everyone|Client|The|This|That|No|If|Once|When|Only)\b/;

/** The note without its bullet or "Speaker:" label. "Do:" and "Don't:" are kept. */
function strip(line: string): string {
  const s = line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim();
  const m = /^([A-Z][\p{L}. ]{0,30}):\s+(.+)$/u.exec(s);
  return m && !/^(do|don'?t|always|never|approves?|approvals?|budget)$/i.test(m[1]!) ? m[2]! : s;
}

export function pullExactMatches(notes: string, callDate: string): Pulled {
  const out: Pulled = { mandatories: [], deliverables: [], budget: [], timeline: [], approvals: [], asks: [] };
  for (const raw of notes.replace(/\r/g, "").replace(/[\u2018\u2019]/g, "'").split("\n")) {
    const line = strip(raw);
    if (!line || /^\[.*\]$/.test(line) || /^(attendees|participants)\b/i.test(raw.trim())) continue;
    // Sentences, without splitting "₹3.5 lakh" or "Dr. Rao".
    for (const s of line.split(/(?<=[a-z\d)"'][.!?])\s+(?=["'A-Z₹\d])/).map((x) => x.trim())) {
      if (s.length < 4 || s.length > 280 || HEDGED.test(s)) continue;

      const rule = /^(do\s*:|don'?t\s*:|don'?t\b|always\b|never\b)\s*(.+)$/i.exec(s);
      if (rule) {
        const word = rule[1]!.toLowerCase();
        const kind = /^(don|never)/.test(word) ? "dont" : "do";
        out.mandatories.push({ kind, value: word === "always" ? s : rule[2]!, evidence: s });
      }

      for (const m of s.matchAll(DELIVERABLE)) {
        const count = COUNT[m[1]!.toLowerCase()] ?? Number(m[1]);
        out.deliverables.push({ count, value: m[2]!, evidence: s });
      }

      if (AMOUNT.test(s)) {
        if (/\b(budget|spend|fees?|retainer|cost of production)\b/i.test(s)) out.budget.push({ value: s, evidence: s });
        else out.asks.push(`There's an amount outside the budget, so decide where it goes: "${s.slice(0, 110)}"`);
      }

      for (const d of findDates(s, callDate)) {
        if (d.iso === callDate) continue; // when the call was, not a deadline
        out.timeline.push({ label: d.label || "Date mentioned", date: d.iso, evidence: d.clause });
      }

      for (const clause of s.split(/[,;]\s+/)) {
        const after = new RegExp(`\\b[Aa]pprov(?:es|als?|er)(?:\\s*:|\\s+by)?\\s+(${NAME})`, "u").exec(clause);
        const before = new RegExp(`(${NAME})\\s+(?:approves|signs off)\\b`, "u").exec(clause);
        const name = before?.[1] ?? after?.[1];
        if (!name || NOT_A_NAME.test(name)) continue;
        out.approvals.push({ value: before ? clause.replace(/\.$/, "") : `${name} approves`, evidence: clause });
      }
    }
  }
  return out;
}
