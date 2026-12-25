/**
 * What survives into the recap. The AI (or no-ai.ts) proposes lines with the words they came from;
 * this file looks at the whole sentence behind each quote and decides. Anything unsupported is
 * dropped, anything undecided becomes an open question, and an owner or date has to be in the notes.
 */
import { checkClaim, checkDate, norm, quoteIsReal } from "../brief-builder/verify";
import { cleanText } from "../report-runner/format";

export interface Line {
  text: string;
  evidence: string;
}
export interface Action extends Line {
  /** Null: nobody was named, so the draft asks. */
  owner: string | null;
  due: string | null; // ISO
  /** "by Friday": a deadline without a date, exactly as said. */
  dueSaid: string | null;
}
export interface RecapFacts {
  decisions: Line[];
  actions: Action[];
  questions: Line[];
  dropped: { kind: string; text: string; why: string }[];
}
export interface Proposed {
  decisions: { value: string; evidence: string }[];
  actions: { owner: string | null; what: string; due: string | null; evidence: string }[];
  questions: { value: string; evidence: string }[];
}

export const HEDGED =
  /\?|\b(maybe|perhaps|might|let'?s see|we'?ll see|not sure|probably|possibly|tentative(ly)?|tbd|to be (decided|confirmed)|think about it|thinking about|(not|haven'?t|hasn'?t|didn'?t|yet to|still to) (been |be |yet )?(decided?|agreed?|finali[sz]ed?|confirm(ed)?)|(need|have) to (decide|agree))\b/i;
const NOT = /\b(not|no|never|without|cannot|\w+n't)\b/i;
const DUE_SAID =
  /\bby (?:the )?(?:end of (?:the )?(?:day|week|month)|eod|eow|tomorrow|tonight|next (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;
const NOBODY =
  /^(i|me|we|us|he|she|they|you|it|someone|somebody|everyone|anyone|nobody|team|both|all|tbd|unknown|unassigned|n\/?a|none|ask)$/i;
export const SPEAKER = /^\s*(?:\[[^\]]{1,20}\]\s*)?([A-Z][\p{L}. ]{0,40}?)(?:\s*\([^)]{1,40}\))?:\s+(.+)$/u;
const LABEL = /^(action|actions|action items?|decision|decisions|decided|agreed|question|questions|open|open questions?|next steps?|notes?|to ?do|agenda|date|client|deadline|do|don't)$/i;

export const plain = (s: string) => s.replace(/\r/g, "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');

const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

/**
 * Splits "Meera: words" into who and what. A label such as "Action:" isn't a speaker, and neither is
 * the start of a bullet: "- Brochure: 500 copies" is a topic.
 */
export function speaker(line: string): { who: string | null; said: string } {
  if (BULLET.test(line)) return { who: null, said: line.replace(BULLET, "").trim() };
  const m = SPEAKER.exec(line);
  return m && !LABEL.test(m[1]!.trim()) ? { who: m[1]!.trim(), said: m[2]! } : { who: null, said: line };
}

/** Sentences of what was said on a line, without splitting "Rs. 5" or "Dr. Rao". */
export const sentences = (said: string) =>
  said
    .split(/(?<=[\p{Ll}\d)"'][.!?])\s+(?=["'\p{Lu}₹\d])/u)
    .map((s) => s.trim())
    .filter(Boolean);

/** The full sentence a quote sits in, and who said it. A quote can leave out the "maybe". */
function around(quote: string, notes: string): { sentence: string; who: string | null } {
  const q = norm(quote);
  for (const line of notes.split("\n")) {
    if (!norm(line).includes(q)) continue;
    const { who, said } = speaker(line);
    const hit = sentences(said).filter((s) => norm(s).includes(q) || q.includes(norm(s)));
    return { sentence: hit.length ? hit.join(" ") : said, who };
  }
  return { sentence: quote, who: null }; // the quote runs over several lines
}

const STOP = new Set("the and for with will that this from into have has our your their they them then than but are was were its".split(" "));
const words = (s: string) => (norm(s).match(/[\p{L}\d]{3,}/gu) ?? []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 5));

/** The AI's wording if it says what the sentence says; otherwise the sentence itself. */
function faithful(value: string, sentence: string): string {
  const mine = words(value);
  const theirs = new Set(words(sentence));
  const overlap = mine.filter((w) => theirs.has(w)).length / Math.max(1, mine.length);
  const same = overlap >= 0.5 && NOT.test(value) === NOT.test(sentence);
  return cleanText(same ? value : sentence, 240);
}

const MUST = /\b(?:(?:needs?|has|have)\s+to|should)\b/i;
const I_DO = /\bi(?:'ll|\s+(?:\w+\s+)?(?:will|(?:need|have)\s+to|should))\b/i;

/** An owner counts only if the sentence names them, or they said "I" in it. */
function ownerFrom(claimed: string | null, sentence: string, who: string | null): string | null {
  const name = cleanText(claimed ?? "", 60);
  // "You need to send me the photos" and "I think someone should check" aren't the speaker's tasks.
  const saidI = MUST.test(sentence) ? I_DO.test(sentence) : /\b(i|i'll|i'm|i've|me)\b/i.test(sentence);
  if (!name || NOBODY.test(name)) return saidI && who ? who : null;
  const first = norm(name.replace(/^(dr|mr|ms|mrs)\.?\s+/i, "")).split(" ")[0]!;
  const has = (s: string) => new RegExp(`(^|[^\\p{L}])${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}])`, "u").test(norm(s));
  if (has(sentence)) return name;
  if (who && saidI) return who; // the speaker, whatever name was claimed
  return null;
}

export function check(p: Proposed, source: string, callDate: string): RecapFacts {
  const notes = plain(source);
  const out: RecapFacts = { decisions: [], actions: [], questions: [], dropped: [] };
  const seen = new Set<string>();
  const drop = (kind: string, text: string, why: string) => out.dropped.push({ kind, text: cleanText(text, 120), why });
  /** Adds a line once, however many times it was proposed. */
  const add = <T extends Line>(list: T[], line: T, max: number) => {
    const key = norm(line.text);
    if (seen.has(key) || list.length >= max) return;
    seen.add(key);
    list.push(line);
  };

  const supported = (kind: string, value: string, evidence: string) => {
    const text = plain(value);
    const quote = plain(evidence);
    if (!text.trim() || quote.trim().length < 6 || !quoteIsReal(quote, notes)) {
      drop(kind, value, "quote not found in the notes");
      return null;
    }
    const { sentence, who } = around(quote, notes);
    const ok = checkClaim({ value: text, evidence: sentence }, notes);
    // Vague wording is fine in a recap: it's shown as an open question, not a fact.
    if (!ok.ok && ok.why !== "the notes are vague here") {
      drop(kind, value, ok.why);
      return null;
    }
    return { text: faithful(text, sentence), sentence, who, evidence: cleanText(sentence, 240) };
  };

  for (const a of p.actions) {
    const s = supported("action", a.what, a.evidence);
    if (!s) continue;
    if (HEDGED.test(s.sentence)) {
      add(out.questions, { text: s.evidence, evidence: s.evidence }, 30);
      continue;
    }
    const due = a.due && checkDate(a.due, s.sentence, notes, callDate).ok ? a.due : null;
    add(
      out.actions,
      {
        text: s.text,
        evidence: s.evidence,
        owner: ownerFrom(a.owner, s.sentence, s.who),
        due,
        dueSaid: due ? null : (DUE_SAID.exec(s.sentence)?.[0] ?? null),
      },
      40,
    );
  }
  for (const d of p.decisions) {
    const s = supported("decision", d.value, d.evidence);
    if (!s) continue;
    if (HEDGED.test(s.sentence)) add(out.questions, { text: s.evidence, evidence: s.evidence }, 30);
    else add(out.decisions, { text: s.text, evidence: s.evidence }, 30);
  }
  for (const q of p.questions) {
    const s = supported("question", q.value, q.evidence);
    if (s) add(out.questions, { text: s.text, evidence: s.evidence }, 30);
  }
  return out;
}
