/**
 * Small, strict CSV reader. Handles: BOM, CRLF, quoted fields with commas and
 * escaped quotes, comment lines starting with '#'. Refuses anything too big
 * instead of trying its best, so one bad upload can't slow the server down.
 */

export class InputError extends Error {}

export interface Table {
  headers: string[];
  rows: Record<string, string>[];
  /** The file's line number for each row, for error messages. */
  rowLines: number[];
  /** "Total: …" rows the export added under the data. Not counted, only used to cross-check. */
  totals: Record<string, string>[];
  /** Exact copies of an earlier row that were dropped. */
  duplicates: number;
  /** Lines above the header (Google Ads: report title, date range). */
  preamble: string[];
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  if (q) throw new InputError('A quoted value is never closed, so export the file again or fix the stray " in it.');
  out.push(cur);
  return out.map((s) => s.trim());
}

export function normHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/[(\[].*?[)\]]/g, "") // drop "(INR)" etc
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/** Column names that mark the header line of an export we know. */
const HEADER_HINTS = new Set(["date", "day", "reporting_starts", "campaign", "campaign_name", "sessions"]);
/** Google Ads puts a report title and a date-range line above the header. Look this far down for it. */
const MAX_PREAMBLE = 10;
const TOTAL = /^total\b/i;

export function parseCsv(text: string, maxRows: number, fileName: string): Table {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l, i) => ({ l, n: i + 1 }))
    .filter(({ l }) => l.trim() !== "" && !l.trimStart().startsWith("#"));
  if (lines.length === 0) throw new InputError(`${fileName} is empty, so export it again and add the new file.`);

  // The header is the first line naming a column we know, so title lines above it are skipped.
  let start = lines.slice(0, MAX_PREAMBLE + 1).findIndex(({ l }) => {
    const cells = splitLine(l).map(normHeader);
    return cells.length >= 2 && cells.some((c) => HEADER_HINTS.has(c));
  });
  if (start < 0) start = 0;
  const body = lines.slice(start + 1);
  if (body.length > maxRows) throw new InputError(`${fileName} has ${body.length} rows. The limit is ${maxRows}, so split it or export a shorter period.`);
  const headers = splitLine(lines[start]!.l).map(normHeader);
  if (headers.length < 2) throw new InputError(`${fileName} doesn't look like a CSV with column headers, so export it again as CSV.`);

  const rows: Record<string, string>[] = [];
  const rowLines: number[] = [];
  const totals: Record<string, string>[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (const { l, n } of body) {
    const cells = splitLine(l);
    if (cells.length > headers.length + 1) throw new InputError(`${fileName} row ${n} has more values than columns, so put quotes round any value with a comma in it.`);
    const r: Record<string, string> = {};
    headers.forEach((h, j) => (r[h] = cells[j] ?? ""));
    // Google Ads adds "Total: Account", "Total: Search" … rows under the data. Never count them.
    if (TOTAL.test(cells[0] ?? "") || TOTAL.test(cells[1] ?? "")) {
      totals.push(r);
      continue;
    }
    const key = cells.join("\u0000");
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    rows.push(r);
    rowLines.push(n);
  }
  const preamble = lines.slice(0, start).map(({ l }) => l.replace(/^"|"$/g, "").trim());
  return { headers, rows, rowLines, totals, duplicates, preamble };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Reads a stated range such as "November 1, 2026 - November 30, 2026". Returns ISO dates or null. */
export function statedRange(line: string): { from: string; to: string } | null {
  const m = /([A-Za-z]{3,9})\.? (\d{1,2}), (\d{4})\s*[-–]\s*([A-Za-z]{3,9})\.? (\d{1,2}), (\d{4})/.exec(line);
  if (!m) return null;
  const iso = (mon: string, d: string, y: string) => {
    const i = MONTHS.indexOf(mon.slice(0, 3).toLowerCase());
    if (i < 0) return null;
    const s = `${y}-${String(i + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
    return realDay(s) ? s : null;
  };
  const from = iso(m[1]!, m[2]!, m[3]!);
  const to = iso(m[4]!, m[5]!, m[6]!);
  return from && to && from <= to ? { from, to } : null;
}

/** Parse a number from an export cell. Blank -> null. Junk -> error. */
export function num(v: string | undefined, where: string): number | null {
  if (v === undefined) return null;
  const s = v.replace(/[₹,\s%]/g, "").replace(/^Rs\.?/i, "");
  if (s === "" || s === "--" || s === "-") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) throw new InputError(`"${v.slice(0, 20)}" is not a number (${where}), so correct it in the file.`);
  if (Math.abs(n) > 1e12) throw new InputError(`A number is too large to be right (${where}), so correct it in the file.`);
  return n;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const COMPACT = /^(\d{4})(\d{2})(\d{2})$/; // GA4 exports dates as 20261207
const DMY = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;

/** True for a date that exists. `new Date` rolls 2026-02-31 over to 3 March, so compare the round trip. */
export function realDay(iso: string): boolean {
  const d = new Date(iso + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/** Accepts 2026-12-07, 20261207 (GA4) or 07/12/2026 (Indian day-first). Returns ISO. */
export function date(v: string | undefined, where: string): string {
  const s = (v ?? "").trim();
  if (ISO.test(s) && realDay(s)) return s;
  const c = COMPACT.exec(s);
  if (c) {
    const iso = `${c[1]}-${c[2]}-${c[3]}`;
    if (realDay(iso)) return iso;
  }
  const m = DMY.exec(s);
  if (m) {
    const iso = `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
    if (realDay(iso)) return iso;
  }
  throw new InputError(`"${s.slice(0, 20)}" is not a date I can read (${where}). Use YYYY-MM-DD.`);
}
