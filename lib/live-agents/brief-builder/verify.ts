/**
 * The AI proposes each line of the brief WITH the exact quote it came from.
 * This file decides what survives. A line is kept only if:
 *   - its quote really is in the notes,
 *   - every number in it appears in that quote,
 *   - every name in it appears somewhere in the notes,
 *   - it isn't a vague placeholder ("the usual", "not discussed").
 * Everything else is dropped and the field becomes [MISSING].
 */

export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d"'`]/g, "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  single: 1,
  a: 1,
  an: 1,
};

/** Numbers as plain strings: "5,000" -> "5000", "05" -> "5", "3.5" -> "3.5", plus number words. */
export function numbers(s: string): string[] {
  const digits = (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ""))));
  const wordsFound = (s.toLowerCase().match(/\b[a-z]+\b/g) ?? [])
    .filter((w) => w in NUMBER_WORDS && w !== "a" && w !== "an")
    .map((w) => String(NUMBER_WORDS[w]));
  return [...digits, ...wordsFound];
}

export function quoteIsReal(quote: string, source: string): boolean {
  const q = norm(quote);
  return q.length >= 3 && q.length <= 400 && norm(source).includes(q);
}

const VAGUE =
  /\b(the usual|as usual|same as (last|before)|not discussed|not decided|tbd|to be decided|no list|not sure|etc\.?)\b|\?\?/i;

/** Capitalised words that aren't sentence starts: likely names, brands, places. */
function names(s: string): string[] {
  // Only capitalised words in mid-sentence (after a lowercase word) count as names.
  return (s.match(/(?<=[a-z,]\s)[A-Z][a-zA-Z]{2,}\b/g) ?? []).filter(
    (w) =>
      !/^(The|And|For|With|Only|Not|No|Do|Don|Must|All|Each|Plus|Classic|First|Final|Launch|Drafts?|Finals?|Media|Budget|Production|Instagram|Reels?|Static|Email|Video|Hero|Approves?|Signs?|Main|Kerala|India|Indian)$/.test(
        w,
      ),
  );
}

export interface Claim {
  value: string;
  evidence: string;
}

export type Check = { ok: true } | { ok: false; why: string };

export function checkClaim(c: Claim, source: string, extraAllowedNumbers: string[] = []): Check {
  if (!c || typeof c.value !== "string" || typeof c.evidence !== "string") return { ok: false, why: "malformed" };
  if (c.value.length > 300) return { ok: false, why: "too long" };
  if (!quoteIsReal(c.evidence, source)) return { ok: false, why: "quote not found in the notes" };
  if (VAGUE.test(c.evidence) && numbers(c.evidence).length === 0) return { ok: false, why: "the notes are vague here" };
  const allowed = new Set([...numbers(c.evidence), ...extraAllowedNumbers]);
  const bad = numbers(c.value).filter((n) => !allowed.has(n));
  if (bad.length) return { ok: false, why: `number ${bad[0]} isn't in the quote` };
  const src = norm(source);
  const unknown = names(c.value).filter((n) => !src.includes(n.toLowerCase()));
  if (unknown.length) return { ok: false, why: `"${unknown[0]}" isn't in the notes` };
  return { ok: true };
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** A date claim: its day and month must be in the quote; the year must be plausible. */
export function checkDate(iso: string, evidence: string, source: string, today: string): Check {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(Date.parse(iso))) return { ok: false, why: "not a date" };
  if (!quoteIsReal(evidence, source)) return { ok: false, why: "quote not found in the notes" };
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const e = norm(evidence);
  const month = MONTHS[m - 1]!;
  const hasMonth = e.includes(month) || e.includes(month.slice(0, 3));
  const hasDay = new RegExp(`\\b0?${d}(st|nd|rd|th)?\\b`).test(e);
  // Written in numbers: 2027-01-05, or day first as in India, 05/01/2027.
  const inNumbers = e.includes(iso) || new RegExp(`\\b0?${d}[/-]0?${m}[/-]${y}\\b`).test(e);
  if (!inNumbers && (!hasMonth || !hasDay)) return { ok: false, why: "day or month isn't in the quote" };
  const ty = Number(today.slice(0, 4));
  if (y !== ty && y !== ty + 1 && !norm(source).includes(String(y))) return { ok: false, why: "year isn't supported" };
  return { ok: true };
}
