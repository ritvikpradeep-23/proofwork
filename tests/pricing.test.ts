import { describe, expect, it } from "vitest";
import { proofListPrice, yearlyPerMonth, yearlyTotal } from "@/lib/pricing";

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
