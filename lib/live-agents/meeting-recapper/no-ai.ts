/**
 * Meeting Recapper without AI: lines with "will", "by <date>", "action:", "decided" or "agreed",
 * word for word. check.ts then treats them like the AI's lines, so hedged ones become questions.
 */
import { findDates } from "../notes";
import { HEDGED, plain, sentences, speaker, type Proposed } from "./check";

const NAME = "[A-Z][\\p{L}]+(?:\\s[A-Z][\\p{L}]+)?";
/** Verbs a person does, so "Meera will send" has an owner and "Budget will rise" doesn't. */
const DOES =
  "(?:send|share|call|check|write|draft|prepare|book|confirm|review|fix|update|get|find|arrange|talk|speak|ask|upload|create|design|shoot|give|finali[sz]e|revert|follow|set|schedule|sign|approve|pay|raise|collect|add|make|build|run|look|come|bring|test|publish|post|edit|plan|move|remove|change|provide|email|message|ping)";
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
      const willDo = /\b(will|\w+'ll)\b/i.test(s);
      if (/^(open )?questions?\s*:|^open\s*:/i.test(s)) {
        out.questions.push({ value: s.replace(/^[^:]*:\s*/, ""), evidence: s });
      } else if (/\b(will not|won't)\b/i.test(s)) {
        // Something ruled out: not a task, and not clearly agreed either, so a person confirms it.
        out.questions.push({ value: `Confirm: ${s}`, evidence: s });
      } else if (labelled || ((willDo || deadline) && !decided)) {
        const what = labelled ? labelled[2]! : s;
        const named =
          labelled?.[1] ??
          new RegExp(`^(${NAME})\\s+to\\s+${DOES}\\b`, "u").exec(what)?.[1] ??
          new RegExp(`\\b(${NAME})\\s+(?:will|to)\\s+(?:also\\s+)?${DOES}\\b`, "u").exec(what)?.[1] ??
          new RegExp(`\\b(${NAME})'ll\\s+(?:also\\s+)?${DOES}\\b`, "u").exec(what)?.[1] ??
          null;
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
