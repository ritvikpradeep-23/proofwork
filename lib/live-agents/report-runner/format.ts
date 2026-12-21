/** Indian number and date formatting. Pure functions, no locale surprises across servers. */

/** 176843 -> "1,76,843" (Indian grouping). Rounds to whole rupees. */
export function groupIndian(n: number): string {
  const neg = n < 0;
  const s = Math.round(Math.abs(n)).toString();
  if (s.length <= 3) return (neg ? "-" : "") + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return (neg ? "-" : "") + rest + "," + last3;
}

export const inr = (n: number) => "₹" + groupIndian(n);

/** Signed whole-percent change, e.g. "+10%", "-6%". Null if no baseline. */
export function pctChange(now: number, before: number | null | undefined): string | null {
  if (before === null || before === undefined || before === 0) return null;
  const p = Math.round(((now - before) / before) * 100);
  return (p > 0 ? "+" : "") + p + "%";
}

export function signed(n: number): string {
  const r = Math.round(n);
  return (r > 0 ? "+" : "") + groupIndian(r);
}

export const ratio = (n: number) => n.toFixed(2) + "x";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-07" -> "07 Dec 2026" */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
}

/** "2026-12-07".."2026-12-13" -> "07-13 Dec 2026" when same month. */
export function fmtRange(a: string, b: string): string {
  if (a === b) return fmtDate(a);
  const [ya, ma, da] = a.split("-");
  const [yb, mb, db] = b.split("-");
  if (ya === yb && ma === mb) return `${da}-${db} ${MONTHS[Number(mb) - 1]} ${yb}`;
  return `${fmtDate(a)} - ${fmtDate(b)}`;
}

/** Make free text safe to drop into a markdown table cell or a prompt. */
export function cleanText(s: string, max = 80): string {
  return s
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[|`<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
