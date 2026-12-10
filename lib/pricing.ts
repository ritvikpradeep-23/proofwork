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
