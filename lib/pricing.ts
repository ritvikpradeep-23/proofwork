import { FX_INR_PER_USD } from "@/lib/format";

/** Proposed launch prices (₹ per month, before GST). Change them here only. */
export const PRICE_SINGLE = 2499;
export const PRICE_TEAM = 9999;
export const TEAM_SIZE = 5;
export const EXTRA_TASK_PRICE = 5;

/** How the ₹ / $ switch converts, printed under the prices. */
export const FX_TEXT = `USD at ₹${FX_INR_PER_USD} = $1`;

/** Yearly plans cost 10 months; shown as a per-month figure. */
export const YEARLY_MONTHS_PAID = 10;

export function yearlyPerMonth(monthly: number): number {
  return (monthly * YEARLY_MONTHS_PAID) / 12;
}

export function yearlyTotal(monthly: number): number {
  return monthly * YEARLY_MONTHS_PAID;
}

/** Monthly price for a proof list: every full team of five is one bundle, the rest are singles. */
export function proofListPrice(count: number): number {
  if (count <= 0) return 0;
  return Math.floor(count / TEAM_SIZE) * PRICE_TEAM + (count % TEAM_SIZE) * PRICE_SINGLE;
}

/** Rupees paid for each hour given back, over an average month. */
export function pricePerHourBack(monthly: number, hoursPerWeek: number): number {
  return monthly / ((hoursPerWeek * 52) / 12);
}

/** How many more agents finish a team of five and what they add, once it's one or two away. */
export function bundleNudge(count: number): { more: number; extra: number } | null {
  const more = TEAM_SIZE - (count % TEAM_SIZE);
  if (count <= 0 || more > 2) return null;
  return { more, extra: proofListPrice(count + more) - proofListPrice(count) };
}
