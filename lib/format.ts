/** ₹ with Indian digit grouping, rounded to the rupee: inr(250000) → "₹2,50,000". */
export function inr(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

/** Minutes as a clock label: 9 → "9m", 240 → "4h 00m". */
export function clock(minutes: number): string {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h}h ${String(r).padStart(2, "0")}m` : `${r}m`;
}

/** First letters of the first two words: "GSTR-2B Matcher" → "G2", "Report Runner" → "RR". */
export function initials(name: string): string {
  return name
    .split(/\s|-/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
}
