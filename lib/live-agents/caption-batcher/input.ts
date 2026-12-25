/** The content calendar and the brand rules, read strictly. */
import { InputError, date, parseCsv } from "../report-runner/csv";
import { cleanText } from "../report-runner/format";

export type Platform = "Instagram" | "LinkedIn" | "X";

export interface Row {
  id: number;
  date: string;
  platform: Platform;
  postType: string;
  topic: string;
  notes: string;
}

export interface BrandRules {
  tone: string;
  banned: string[];
  required: string[];
  /** Null: the rules don't say, so the setting decides. */
  emoji: boolean | null;
  /** Lines that fit none of the above. The AI sees them; code can't check them. */
  other: string[];
}

export const MAX_ROWS = 40;
const PLATFORM: Record<string, Platform> = {
  instagram: "Instagram",
  insta: "Instagram",
  ig: "Instagram",
  linkedin: "LinkedIn",
  x: "X",
  twitter: "X",
};
const NEEDED: Record<string, string> = {
  date: "the day of each post, like 2027-01-05",
  platform: "Instagram, LinkedIn or X",
  topic: "what each post is about",
};

export function readCalendar(csv: string): { rows: Row[]; skipped: string[] } {
  const t = parseCsv(csv, MAX_ROWS, "The calendar");
  for (const [col, what] of Object.entries(NEEDED))
    if (!t.headers.includes(col))
      throw new InputError(
        `Your calendar has no \`${col}\` column. Add one with ${what}, or download the sample to see the format.`,
      );
  const rows: Row[] = [];
  const skipped: string[] = [];
  t.rows.forEach((r, i) => {
    const line = t.rowLines[i]!;
    const where = `calendar row ${line}`;
    const topic = cleanText(r.topic ?? "", 160);
    if (!topic) {
      skipped.push(`Row ${line} has no topic, so it was left out. Add what the post is about.`);
      return;
    }
    const named = cleanText(r.platform ?? "", 30);
    const platform = PLATFORM[named.toLowerCase().replace(/\s*\(.*\)$/, "").replace(/\s/g, "")];
    if (!platform) {
      skipped.push(
        `Row ${line} ("${topic.slice(0, 50)}") was left out: ${named ? `there are no limits set up for ${named}` : "the platform is blank"}. Use Instagram, LinkedIn or X.`,
      );
      return;
    }
    rows.push({
      id: rows.length + 1,
      date: date(r.date, where),
      platform,
      postType: cleanText(r.post_type ?? "", 40).toLowerCase() || "post",
      topic,
      notes: cleanText(r.notes ?? "", 400),
    });
  });
  if (t.duplicates)
    skipped.push(
      `${t.duplicates} exact ${t.duplicates === 1 ? "repeat of a row was" : "repeats of rows were"} left out, so check the calendar if that was on purpose.`,
    );
  if (!rows.length)
    throw new InputError(
      skipped.length
        ? `No row can be used, so fix these first. ${skipped.slice(0, 3).join(" ")}`
        : "The calendar has column headings but no rows, so add one row per post.",
    );
  return { rows, skipped };
}

const listOf = (s: string) =>
  s
    .split(/[,;]|\s\|\s/)
    .map((x) => cleanText(x, 60).replace(/^["'“”]+|["'“”.]+$/g, ""))
    .filter(Boolean);

export function readRules(text: string): BrandRules {
  const out: BrandRules = { tone: "", banned: [], required: [], emoji: null, other: [] };
  let last: "banned" | "required" | null = null;
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("[")) {
      last = null;
      continue;
    }
    const m = /^(?:[-*•]\s*)?([A-Za-z' ]{2,40}?)\s*[:=]\s*(.*)$/.exec(line);
    const key = m?.[1]!.toLowerCase() ?? "";
    const value = m?.[2] ?? "";
    if (/^(banned|avoid|never (say|use)|don'?t (say|use)|do not (say|use)|forbidden|blocked)\b/.test(key)) {
      out.banned.push(...listOf(value));
      last = "banned";
    } else if (/hashtags?/.test(key)) {
      out.required.push(...(value.match(/#?[\p{L}\p{M}\p{N}_]+/gu) ?? []));
      last = "required";
    } else if (/^emojis?\b/.test(key)) {
      out.emoji = /^(no|none|off|never|false|0)\b/i.test(value) ? false : /^(yes|on|ok|allowed|true)\b/i.test(value) ? true : null;
      if (out.emoji === null) out.other.push(cleanText(line, 200));
      last = null;
    } else if (/^(tone|voice|brand voice|style)$/.test(key)) {
      out.tone = cleanText(value, 300);
      last = null;
    } else if (last && /^[-*•]\s/.test(line)) {
      // A bulleted list under "Banned words:".
      const item = line.replace(/^[-*•]\s*/, "");
      if (last === "banned") out.banned.push(...listOf(item));
      else out.required.push(...(item.match(/#?[\p{L}\p{M}\p{N}_]+/gu) ?? []));
    } else if (out.other.length < 20) out.other.push(cleanText(line, 200));
  }
  const unique = (xs: string[]) => [...new Map(xs.map((x) => [x.toLowerCase(), x])).values()];
  out.banned = unique(out.banned).slice(0, 100);
  out.required = unique(out.required.map((h) => "#" + h.replace(/^#/, ""))).slice(0, 30);
  return out;
}
