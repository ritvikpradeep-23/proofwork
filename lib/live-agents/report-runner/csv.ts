/**
 * Small, strict CSV reader. Handles: BOM, CRLF, quoted fields with commas and
 * escaped quotes, comment lines starting with '#'. Refuses anything too big
 * instead of trying its best, so one bad upload can't slow the server down.
 */

export class InputError extends Error {}

export interface Table {
  headers: string[];
  rows: Record<string, string>[];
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
  if (q) throw new InputError("A quoted value is never closed.");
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

export function parseCsv(text: string, maxRows: number, fileName: string): Table {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "" && !l.trimStart().startsWith("#"));
  if (lines.length === 0) throw new InputError(`${fileName} is empty.`);
  if (lines.length - 1 > maxRows)
    throw new InputError(`${fileName} has ${lines.length - 1} rows. The limit is ${maxRows}.`);
  const headers = splitLine(lines[0]!).map(normHeader);
  if (headers.length < 2) throw new InputError(`${fileName} doesn't look like a CSV with column headers.`);
  const rows = lines.slice(1).map((l, i) => {
    const cells = splitLine(l);
    if (cells.length > headers.length + 1)
      throw new InputError(`${fileName} row ${i + 2} has more values than columns.`);
    const r: Record<string, string> = {};
    headers.forEach((h, j) => (r[h] = cells[j] ?? ""));
    return r;
  });
  return { headers, rows };
}

/** Parse a number from an export cell. Blank -> null. Junk -> error. */
export function num(v: string | undefined, where: string): number | null {
  if (v === undefined) return null;
  const s = v.replace(/[₹,\s%]/g, "").replace(/^Rs\.?/i, "");
  if (s === "" || s === "--" || s === "-") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) throw new InputError(`"${v.slice(0, 20)}" is not a number (${where}).`);
  if (Math.abs(n) > 1e12) throw new InputError(`A number is too large (${where}).`);
  return n;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DMY = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;

/** True for a date that exists. `new Date` rolls 2026-02-31 over to 3 March, so compare the round trip. */
function realDay(iso: string): boolean {
  const d = new Date(iso + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/** Accepts 2026-12-07 or 07/12/2026 (Indian day-first). Returns ISO. */
export function date(v: string | undefined, where: string): string {
  const s = (v ?? "").trim();
  if (ISO.test(s) && realDay(s)) return s;
  const m = DMY.exec(s);
  if (m) {
    const iso = `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
    if (realDay(iso)) return iso;
  }
  throw new InputError(`"${s.slice(0, 20)}" is not a date I can read (${where}). Use YYYY-MM-DD.`);
}
