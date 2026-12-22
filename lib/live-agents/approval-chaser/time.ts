/**
 * Time in the agency's own zone. Every timestamp carries its UTC offset; "today", weekdays and
 * holidays are worked out in the offset of the check time (as_of), so 11 pm in Kochi is still that day.
 */

/** 2026-11-17T11:00+05:30, with optional seconds; Z also allowed. */
const STAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})$/;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export interface Stamp {
  /** Milliseconds since the epoch. */
  ms: number;
  /** Offset from UTC in minutes, e.g. 330 for +05:30. */
  offset: number;
}

export function parseStamp(s: string): Stamp | null {
  const m = STAMP.exec(s.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, sec, z] = m;
  const offset = z === "Z" ? 0 : (z!.startsWith("-") ? -1 : 1) * (Number(z!.slice(1, 3)) * 60 + Number(z!.slice(4, 6)));
  const local = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(sec ?? 0));
  const check = new Date(local);
  // Reject 2026-02-31 and 25:00 instead of rolling them over.
  if (check.getUTCDate() !== Number(d) || check.getUTCHours() !== Number(h) || Number(mi) > 59) return null;
  return { ms: local - offset * 60_000, offset };
}

/** The calendar date (YYYY-MM-DD) of a moment, in the given offset. */
export function localDate(ms: number, offset: number): string {
  return new Date(ms + offset * 60_000).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, in the given offset. */
function localWeekday(ms: number, offset: number): number {
  return new Date(ms + offset * 60_000).getUTCDay();
}

/**
 * Hours between two moments that fall on Monday to Friday (all 24 hours of each such day),
 * leaving out the listed holidays. Days are cut at local midnight in the given offset.
 */
export function weekdayHours(fromMs: number, toMs: number, offset: number, holidays: ReadonlySet<string>): number {
  if (toMs <= fromMs) return 0;
  const shift = offset * 60_000;
  let total = 0;
  let t = fromMs;
  while (t < toMs) {
    const dayStart = Math.floor((t + shift) / DAY_MS) * DAY_MS - shift;
    const next = Math.min(dayStart + DAY_MS, toMs);
    const wd = localWeekday(t, offset);
    if (wd >= 1 && wd <= 5 && !holidays.has(localDate(t, offset))) total += next - t;
    t = next;
  }
  return total / HOUR_MS;
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "17 Nov" */
export function dayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  return `${d} ${SHORT_MONTHS[Number(m) - 1]}`;
}

/** "Mon 23 Nov 2026, 10:00" in the given offset. */
export function longStamp(ms: number, offset: number): string {
  const d = new Date(ms + offset * 60_000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${WEEKDAYS[d.getUTCDay()]} ${dayMonth(localDate(ms, offset))} ${d.getUTCFullYear()}, ${hh}:${mm}`;
}

const MONTHS_LONG = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Reads a return date out of an auto-reply: "on leave until 27 November", "back on Nov 27",
 * "out till 27/11". The year is the next one on or after the message date. Null when there's no date.
 */
export function returnDateFrom(text: string, sentMs: number, offset: number): string | null {
  const t = text.toLowerCase();
  const sent = localDate(sentMs, offset);
  const year = Number(sent.slice(0, 4));
  const build = (day: number, month: number) => {
    for (const y of [year, year + 1]) {
      const iso = `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const check = new Date(`${iso}T00:00:00Z`);
      if (check.getUTCDate() !== day) return null;
      if (iso >= sent) return iso;
    }
    return null;
  };
  const cue = "(?:until|till|til|back on|back by|returning on|return on|back)\\s+(?:the\\s+)?(?:\\w+day,?\\s+)?";
  let m = new RegExp(`${cue}(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?([a-z]{3,9})`).exec(t);
  if (m) {
    const mi = MONTHS_LONG.indexOf(m[2]!.slice(0, 3));
    if (mi >= 0) return build(Number(m[1]), mi + 1);
  }
  m = new RegExp(`${cue}([a-z]{3,9})\\.?\\s+(\\d{1,2})`).exec(t);
  if (m) {
    const mi = MONTHS_LONG.indexOf(m[1]!.slice(0, 3));
    if (mi >= 0) return build(Number(m[2]), mi + 1);
  }
  m = new RegExp(`${cue}(\\d{1,2})[/-](\\d{1,2})\\b`).exec(t); // Indian day-first
  if (m) return build(Number(m[1]), Number(m[2]));
  return null;
}
