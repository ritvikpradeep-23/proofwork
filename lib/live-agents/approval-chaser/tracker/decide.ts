/**
 * Every decision (nudge / wait / escalate / skip) is made here in plain code,
 * following the agency's SOP settings and what clients said in their threads.
 */
import { InputError, date, parseCsv } from "../../report-runner/csv";
import { cleanText, fmtDate } from "../../report-runner/format";
import type { ChaserSettings } from "./settings";

export interface Item {
  id: string;
  client: string;
  contact: string;
  channel: "WhatsApp" | "Email" | "Slack" | "Other";
  item: string;
  sent: string; // ISO
  lastNudge: string | null;
  nudges: number;
  status: string;
  notes: string;
  blocks: string | null;
}

export type Action = "nudge" | "wait" | "escalate" | "skip";

export interface Decision {
  item: Item;
  daysPending: number | null;
  action: Action;
  level: number; // nudge level (1st, 2nd...), 0 if not nudging
  reason: string;
  resumeOn: string | null;
  doNotContact: boolean;
  deadline: string | null; // ISO date found in notes, if close
}

export interface ThreadSignal {
  client: string;
  kind: "do_not_contact" | "hold";
  until: string | null;
  quote: string;
  saidOn: string | null;
}

const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY);
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "22 Dec" / "22 December" in free text -> ISO date near `today`. */
export function findDayMonth(text: string, today: string): string | null {
  const m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.exec(text);
  if (!m) return null;
  const mon = MONTHS.indexOf(m[2]!.toLowerCase().slice(0, 3));
  let year = Number(today.slice(0, 4));
  const iso = (y: number) => `${y}-${String(mon + 1).padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  if (days(today, iso(year)) < -180) year++;
  const out = iso(year);
  return Number.isNaN(Date.parse(out)) ? null : out;
}

/** The date a client said they'd be back, from "Monday (21st)", "on the 21st" or "Monday". */
function resumeDate(text: string, saidOn: string): string | null {
  const dm = findDayMonth(text, saidOn);
  if (dm) return dm;
  const nth = /\b(\d{1,2})(?:st|nd|rd|th)\b/i.exec(text);
  if (nth) {
    const day = Number(nth[1]);
    const [y, mo, d] = saidOn.split("-").map(Number) as [number, number, number];
    const candidate = new Date(Date.UTC(y, mo - 1 + (day < d ? 1 : 0), day)).toISOString().slice(0, 10);
    return candidate;
  }
  const wd = WEEKDAYS.findIndex((w) => new RegExp(`\\b${w}\\b`, "i").test(text));
  if (wd >= 0) {
    const cur = new Date(saidOn + "T00:00:00Z").getUTCDay();
    return addDays(saidOn, (wd - cur + 7) % 7 || 7);
  }
  if (/\btomorrow\b/i.test(text)) return addDays(saidOn, 1);
  if (/\bnext week\b/i.test(text)) return addDays(saidOn, 7);
  return null;
}

const DO_NOT_CONTACT =
  /\b(stop (spamming|messaging|texting|chasing|reminding)|another agency|switch(ing)? agenc|look for (an)?other agency|don'?t (ever )?(message|contact) me|i'?m done with|unprofessional|harass)/i;
const HOLD =
  /\b(don'?t|do not|please don'?t|no need to)\s+(keep\s+)?(message|messaging|remind|chase|follow up)|\bno (more )?(messages|reminders)\b|\bwill (check|review|look|get back|reply)\b.{0,60}\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|\d{1,2}(st|nd|rd|th))/i;

/**
 * Reads "WhatsApp thread - <Client> (<Contact>)" style blocks. Only the
 * client's own lines count; the agency's lines are ignored.
 */
export function readThreads(text: string, items: Item[], today: string): ThreadSignal[] {
  const out: ThreadSignal[] = [];
  const blocks = text
    .replace(/\r/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .split(/\n\s*\n/);
  const clients = [...new Set(items.map((i) => i.client))];
  for (const b of blocks) {
    const lines = b.split("\n").filter((l) => l.trim());
    if (!lines.length) continue;
    const header = lines[0]!.toLowerCase();
    const client = clients.find((c) => header.includes(c.toLowerCase()));
    if (!client) continue;
    const contactFirst = items
      .find((i) => i.client === client)!
      .contact.replace(/^(dr|mr|ms|mrs)\.?\s+/i, "")
      .split(" ")[0]!
      .toLowerCase();
    for (const l of lines.slice(1)) {
      // "14 Dec, 6:02 pm  Joseph: text" or a WhatsApp export "[14/12/26, 18:02] Joseph: text"
      const m = /^\s*(.+?)\s{2,}([^:]{1,40}):\s*(.+)$/.exec(l) ?? /^\s*\[([^\]]+)\]\s*([^:]{1,40}):\s*(.+)$/.exec(l);
      if (!m) continue;
      const who = m[2]!.trim().toLowerCase();
      if (!who.includes(contactFirst)) continue; // only the client's words
      const said = m[3]!;
      const saidOn = findDayMonth(m[1]!, today);
      if (DO_NOT_CONTACT.test(said))
        out.push({ client, kind: "do_not_contact", until: null, quote: cleanText(said, 160), saidOn });
      else if (HOLD.test(said))
        out.push({
          client,
          kind: "hold",
          until: resumeDate(said, saidOn ?? today),
          quote: cleanText(said, 160),
          saidOn,
        });
    }
  }
  return out;
}

const CHANNEL: Record<string, Item["channel"]> = {
  whatsapp: "WhatsApp",
  email: "Email",
  "e-mail": "Email",
  slack: "Slack",
};

/** Columns the tracker can't do without, and what goes in each. The rest are optional. */
const REQUIRED: Record<string, string> = {
  item_id: "a short id per row, like AP-101",
  client: "the client's name",
  contact: "the person who approves",
  item: "what is waiting for approval",
  sent_to_client: "the date it was sent, like 2026-12-10",
  status: "values like pending/approved",
};

export function readTracker(text: string, today: string, maxRows: number): Item[] {
  const t = parseCsv(text, maxRows, "tracker");
  const missing = Object.keys(REQUIRED).filter((c) => !t.headers.includes(c));
  if (missing.length === 1)
    throw new InputError(
      `Your tracker has no \`${missing[0]}\` column. Add one with ${REQUIRED[missing[0]!]}, or download the sample to see the format.`,
    );
  if (missing.length)
    throw new InputError(
      `The tracker needs these columns: ${Object.keys(REQUIRED).join(", ")}. Yours has no ${missing.join(", ")}, so add them, or download the sample to see the format.`,
    );
  const seen = new Set<string>();
  return t.rows.map((r, i) => {
    const where = `tracker row ${i + 2}`;
    const id = cleanText(r["item_id"] ?? "", 30);
    if (!id) throw new InputError(`${where}: item_id is blank, so give the row a short id like AP-101.`);
    if (seen.has(id)) throw new InputError(`${where}: item_id ${id} appears twice, so give each row its own id.`);
    seen.add(id);
    const notes = cleanText(r["notes"] ?? "", 200);
    const countCol = r["nudge_count"] ?? r["nudges"];
    const fromNotes = /(\d+)\s+nudges?/i.exec(notes);
    const lastNudge = r["last_nudge"]?.trim() ? date(r["last_nudge"], where) : null;
    const nudges = countCol?.trim() ? Number(countCol) : fromNotes ? Number(fromNotes[1]) : lastNudge ? 1 : 0;
    if (!Number.isFinite(nudges) || nudges < 0) throw new InputError(`${where}: the nudge count isn't a number, so use 0, 1, 2 and so on.`);
    const sent = date(r["sent_to_client"], where);
    if (days(sent, today) < 0) throw new InputError(`${where}: the sent date is after today, so correct it or change "Today's date".`);
    return {
      id,
      client: cleanText(r["client"] ?? "", 60),
      contact: cleanText(r["contact"] ?? "", 60) || "[MISSING: contact]",
      channel: CHANNEL[(r["channel"] ?? "").trim().toLowerCase()] ?? "Other",
      item: cleanText(r["item"] ?? "", 80),
      sent,
      lastNudge,
      nudges,
      status: (r["status"] ?? "").trim().toLowerCase(),
      notes,
      blocks: r["blocks"]?.trim() ? cleanText(r["blocks"], 80) : null,
    };
  });
}

const DONE = /^(approved|done|signed off|closed|rejected|cancelled|canceled)$/;

export function decide(items: Item[], signals: ThreadSignal[], today: string, s: ChaserSettings): Decision[] {
  return items.map((item) => {
    const base = { item, level: 0, resumeOn: null, doNotContact: false, deadline: null as string | null };
    const daysPending = DONE.test(item.status) ? null : days(item.sent, today);
    const noteDate = findDayMonth(item.notes, today);
    const deadline =
      noteDate && days(today, noteDate) >= 0 && days(today, noteDate) <= s.deadlineWarnDays ? noteDate : null;

    if (DONE.test(item.status))
      return { ...base, daysPending, action: "skip" as const, reason: `already ${item.status}` };

    const stop = signals.find((x) => x.client === item.client && x.kind === "do_not_contact");
    if (stop)
      return {
        ...base,
        daysPending,
        deadline,
        doNotContact: true,
        action: "escalate" as const,
        reason: `client asked us to stop messaging: "${stop.quote}"`,
      };

    const hold = signals.find((x) => x.client === item.client && x.kind === "hold");
    if (hold && (!hold.until || days(today, hold.until) > 0))
      return {
        ...base,
        daysPending,
        deadline,
        resumeOn: hold.until,
        action: "wait" as const,
        reason: hold.until
          ? `client asked for no messages till ${fmtDate(hold.until)}`
          : `client asked us to wait (no date given)`,
      };

    if (item.nudges >= s.maxNudgesBeforeEscalate)
      return {
        ...base,
        daysPending,
        deadline,
        action: "escalate" as const,
        reason: `${item.nudges} nudges already, next would be number ${item.nudges + 1}`,
      };

    if (daysPending! < s.nudgeAfterDays)
      return {
        ...base,
        daysPending,
        deadline,
        action: "wait" as const,
        reason: `only ${daysPending} day${daysPending === 1 ? "" : "s"} pending`,
      };

    if (item.lastNudge && days(item.lastNudge, today) < s.minDaysBetweenNudges)
      return {
        ...base,
        daysPending,
        deadline,
        action: "wait" as const,
        reason: `last nudge ${fmtDate(item.lastNudge)}, too soon`,
      };

    const level = item.nudges + 1;
    const reason = item.lastNudge
      ? `last nudge ${fmtDate(item.lastNudge)} (${days(item.lastNudge, today)}d ago)`
      : `pending ${daysPending}d, never nudged`;
    return { ...base, daysPending, deadline, action: "nudge" as const, level, reason };
  });
}
