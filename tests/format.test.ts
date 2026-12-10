import { describe, expect, it } from "vitest";
import { clock, inr, initials } from "@/lib/format";

describe("inr", () => {
  it("uses Indian digit grouping and rounds", () => {
    expect(inr(2499)).toBe("₹2,499");
    expect(inr(250000)).toBe("₹2,50,000");
    expect(inr(2082.5)).toBe("₹2,083");
  });
});

describe("clock", () => {
  it("formats minutes", () => {
    expect(clock(9)).toBe("9m");
    expect(clock(240)).toBe("4h 00m");
    expect(clock(231)).toBe("3h 51m");
    expect(clock(0)).toBe("0m");
  });
});

describe("initials", () => {
  it("takes the first letters of the first two words", () => {
    expect(initials("Report Runner")).toBe("RR");
    expect(initials("GSTR-2B Matcher")).toBe("G2");
    expect(initials("No-show Reducer")).toBe("Ns");
    expect(initials("Freight Quote Collector")).toBe("FQ");
  });
});
