/** Reading dates out of call notes with fixed rules. Shared by Brief Builder and Meeting Recapper. */
import { realDay } from "./report-runner/csv";

const MONTH =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATE = new RegExp(
  `\\b(\\d{4})-(\\d{2})-(\\d{2})\\b|\\b(\\d{1,2})[/-](\\d{1,2})[/-](\\d{4})\\b|\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH})\\b(?:,?\\s+(\\d{4}))?|\\b(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`,
  "gi",
);

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export interface FoundDate {
  iso: string;
  /** The words around it, without the date: "First drafts". */
  label: string;
  /** The part of the sentence it sits in, word for word. */
  clause: string;
}

/** "Vishu is on" becomes "Vishu". What comes before the date says what it's for; failing that, what follows. */
function labelFrom(before: string, after: string): string {
  const tidy = (s: string) => {
    const t = s
      .replace(/["()]/g, " ")
      .replace(/\s+/g, " ")
      .replace(/(?:[\s,.:-]+(?:by|on|from|till|until|before|is|are|around|for|latest|the))*[\s,.:-]*$/i, "")
      .replace(/^(?:by|on|from|the|is|and)\s+/i, "")
      .trim();
    const cut = t.length > 70 ? t.slice(0, 67).replace(/\s+\S*$/, "") + "..." : t;
    return cut.charAt(0).toUpperCase() + cut.slice(1);
  };
  const b = tidy(before);
  return /[a-z]{3}/i.test(b) ? b : tidy(after);
}

/** Every full date in a sentence. Without a year it's the next such day on or after the call. */
export function findDates(sentence: string, callDate: string): FoundDate[] {
  const out: FoundDate[] = [];
  // Clauses, so "drafts by 5 Jan, finals by 15 Jan" gives each date its own label.
  for (const clause of sentence.split(/[;,]\s+(?!\d{4}\b)/)) {
    for (const m of clause.matchAll(DATE)) {
      let day: string;
      if (m[1]) day = iso(+m[1], +m[2]!, +m[3]!);
      else if (m[4]) day = iso(+m[6]!, +m[5]!, +m[4]); // day first, as in India
      else {
        const month = MONTHS.indexOf((m[8] ?? m[10])!.slice(0, 3).toLowerCase()) + 1;
        const d = +(m[7] ?? m[11])!;
        const said = m[9] ?? m[12];
        const year = Number(callDate.slice(0, 4));
        day = iso(said ? +said : year, month, d);
        if (!said && day < callDate) day = iso(year + 1, month, d);
      }
      if (!realDay(day)) continue;
      out.push({ iso: day, label: labelFrom(clause.slice(0, m.index), clause.slice(m.index + m[0].length)), clause: clause.trim() });
    }
  }
  return out;
}
