/**
 * Meeting Recapper without AI: lines with "will", "needs to", "has to", "should", "by <date>",
 * "action:", "decided" or "agreed", word for word. check.ts then treats them like the AI's lines, so
 * hedged ones become questions.
 */
import { findDates } from "../notes";
import { HEDGED, plain, sentences, speaker, type Proposed } from "./check";

const NAME = "[A-Z][\\p{L}]+(?:\\s[A-Z][\\p{L}]+)?";
/** Verbs a person does, so "Meera will send" has an owner and "Budget will rise" doesn't. */
const DOES =
  "(?:send|share|call|check|write|draft|prepare|book|confirm|review|fix|update|get|find|arrange|talk|speak|ask|upload|create|design|shoot|give|finali[sz]e|revert|follow|set|schedule|sign|approve|pay|raise|collect|add|make|build|run|look|come|bring|test|publish|post|edit|plan|move|remove|change|provide|email|message|ping)";
const ADVERB = "(?:(?:also|still|just|now|then|really|urgently|probably)\\s+)?";
/**
 * "Someone needs to write the copy" and "the logo has to be fixed" are tasks. "We have to wait" and
 * "it needs to be bigger" are remarks.
 */
const NEEDS_TO = new RegExp(
  `\\b(?:needs?|has|have)\\s+to\\s+${ADVERB}(?:be\\s+${ADVERB}(?:\\p{L}+ed|done|sent|written|made|built|shot|chosen|redone|rewritten|taken|given|put|set)\\b|(?!(?:be|do with|have|know|think|say|admit|wait|leave|understand|remember|see|feel|like|agree|decide|worry|run now|go now|go[.!]?$)\\b)\\p{L})`,
  "iu",
);
/** "Should" is often a guess ("that should give us time"), so it needs a person and something they do. */
const SHOULD = new RegExp(
  `\\b(?:I|we|you|he|she|they|someone|somebody|team|(?!(?:This|That|These|Those|It|There|What|Which|Everything)\\b)\\p{Lu}\\p{Ll}+)\\s+${ADVERB}should\\s+${ADVERB}(?!(?:get|find|come|look)\\b)${DOES}\\b`,
  "u",
);
/** "You don't need to send it", "nobody has to" and "if you need to change it" aren't tasks. */
const NO_NEED =
  /(?:n't|\b(?:not|never|no|nobody|no one))\s+(?:\w+\s+)?(?:needs?|has|have)\s+to\b|\b(?:if|unless|whenever|in case)\b[^,]*\b(?:(?:needs?|has|have)\s+to|should)\b/i;
/** Things people do and things don't, so "Website needs to look better" never makes Website the owner. */
const PERSON_DOES =
  "(?:send|share|call|check|write|draft|prepare|book|confirm|review|fix|arrange|talk|speak|ask|upload|design|shoot|finali[sz]e|sign|approve|collect|email|message|ping|schedule|edit|publish|test|plan|update|create)";
const NOT_WHO = /^(The|This|That|These|Those|It|We|They|He|She|You|There|Then|Also|And|But|So|Who|What|Everyone|Nobody|Action)$/;

export function pullLines(notes: string, callDate: string): Proposed {
  const out: Proposed = { decisions: [], actions: [], questions: [] };
  for (const raw of plain(notes).split("\n")) {
    const line = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim();
    if (!line || /^\[[^\]]*\]$/.test(line) || /^(attendees|participants|present)\b/i.test(line)) continue;
    const { said } = speaker(raw);
    for (const s of sentences(said)) {
      if (s.length < 8 || s.length > 390) continue;
      const labelled = /^(?:next step|action(?: item)?|to ?do)s?\s*(?:\(([^)]{1,40})\))?\s*[:-]\s*(.+)$/i.exec(s);
      const decided = /\b(decided|agreed)\b|^decisions?\s*:/i.test(s);
      const dates = findDates(s, callDate).filter((d) => d.iso !== callDate);
      const deadline = /\bby\b/i.test(s) && dates.length > 0;
      const mustDo = !s.endsWith("?") && !NO_NEED.test(s) && (NEEDS_TO.test(s) || SHOULD.test(s));
      const willDo = mustDo || /\b(will|\w+'ll)\b/i.test(s);
      if (/^(open )?questions?\s*:|^open\s*:/i.test(s)) {
        out.questions.push({ value: s.replace(/^[^:]*:\s*/, ""), evidence: s });
      } else if (/\b(will not|won't)\b/i.test(s)) {
        // Something ruled out: not a task, and not clearly agreed either, so a person confirms it.
        out.questions.push({ value: `Confirm: ${s}`, evidence: s });
      } else if (labelled || ((willDo || deadline) && !decided)) {
        const what = labelled ? labelled[2]! : s;
        const found =
          labelled?.[1] ??
          new RegExp(`^(${NAME})\\s+to\\s+${DOES}\\b`, "u").exec(what)?.[1] ??
          new RegExp(`\\b(${NAME})\\s+(?:will|to)\\s+(?:also\\s+)?${DOES}\\b`, "u").exec(what)?.[1] ??
          new RegExp(`\\b(${NAME})'ll\\s+(?:also\\s+)?${DOES}\\b`, "u").exec(what)?.[1] ??
          new RegExp(`\\b(${NAME})\\s+${ADVERB}(?:(?:needs|has)\\s+to|should)\\s+${ADVERB}${PERSON_DOES}\\b`, "u").exec(what)?.[1] ??
          null;
        const named = found?.replace(/^(?:Then|Also|And|But|So)\s+/, ""); // "Then Divya" is Divya
        out.actions.push({
          owner: named && !NOT_WHO.test(named.split(" ")[0]!) ? named : null,
          what,
          // Two dates in one line: which one is the deadline is for a person to say.
          due: dates.length === 1 ? dates[0]!.iso : null,
          evidence: s,
        });
      } else if (decided) {
        out.decisions.push({ value: s.replace(/^decisions?\s*:\s*/i, ""), evidence: s });
      } else if (HEDGED.test(s) && !s.endsWith("?")) {
        // A plain question is often answered on the next line; "maybe" and "let's see" usually aren't.
        out.questions.push({ value: s, evidence: s });
      }
    }
  }
  return out;
}
