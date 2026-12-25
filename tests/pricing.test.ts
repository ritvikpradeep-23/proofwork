import { describe, expect, it } from "vitest";
import { bundleNudge, pricePerHourBack, proofListPrice, yearlyPerMonth, yearlyTotal } from "@/lib/pricing";

describe("proof list price", () => {
  it("charges singles under five", () => {
    expect(proofListPrice(0)).toBe(0);
    expect(proofListPrice(1)).toBe(2499);
    expect(proofListPrice(4)).toBe(9996);
  });
  it("bundles every full five", () => {
    expect(proofListPrice(5)).toBe(9999);
    expect(proofListPrice(6)).toBe(12498);
    expect(proofListPrice(10)).toBe(19998);
  });
});

describe("yearly", () => {
  it("is ten months, shown per month", () => {
    expect(yearlyTotal(2499)).toBe(24990);
    expect(Math.round(yearlyPerMonth(2499))).toBe(2083);
    expect(Math.round(yearlyPerMonth(9999))).toBe(8333);
  });
});

describe("package deals", () => {
  it("works out what each hour back costs", () => {
    // 16 hours a week is 69.3 a month.
    expect(Math.round(pricePerHourBack(9999, 16))).toBe(144);
  });
  it("nudges only when a team of five is one or two away", () => {
    expect([0, 1, 2, 5, 6, 7].map(bundleNudge)).toEqual([null, null, null, null, null, null]);
    expect(bundleNudge(3)).toEqual({ more: 2, extra: 2502 });
    expect(bundleNudge(4)).toEqual({ more: 1, extra: 3 });
    expect(bundleNudge(9)).toEqual({ more: 1, extra: 3 });
  });
});
