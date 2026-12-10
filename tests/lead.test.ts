import { describe, expect, it } from "vitest";
import { checkLead } from "@/lib/lead-rules";
import { LeadSchema } from "@/lib/lead-schema";
import { clientIp, hashIp, isRateLimited, RATE_LIMIT } from "@/lib/rate-limit";

describe("checkLead (client)", () => {
  it("accepts a normal lead", () => {
    expect(checkLead("asha@firm.in", "Last month's GST filing")).toEqual({});
  });
  it("flags a bad email and a too-short job", () => {
    const e = checkLead("asha@", "x");
    expect(e.email).toBeTruthy();
    expect(e.job).toBeTruthy();
  });
});

describe("LeadSchema (server)", () => {
  it("trims, drops unknown and duplicate agent ids", () => {
    const r = LeadSchema.parse({
      email: "  asha@firm.in ",
      jobDescription: "  weekly report ",
      pickedAgentIds: ["report-runner", "report-runner", "made-up"],
    });
    expect(r.email).toBe("asha@firm.in");
    expect(r.jobDescription).toBe("weekly report");
    expect(r.pickedAgentIds).toEqual(["report-runner"]);
    expect(r.company).toBe("");
  });
  it("rejects bad input", () => {
    expect(LeadSchema.safeParse({ email: "nope", jobDescription: "ok job" }).success).toBe(false);
    expect(LeadSchema.safeParse({ email: "a@b.co", jobDescription: "x".repeat(1001) }).success).toBe(false);
    expect(LeadSchema.safeParse({ email: "a@b.co", jobDescription: "ok job", pickedAgentIds: Array(61).fill("x") }).success).toBe(false);
  });
});

describe("rate limit (no database)", () => {
  it(`allows ${RATE_LIMIT} tries then blocks`, async () => {
    const results = [];
    for (let i = 0; i < RATE_LIMIT + 1; i++) results.push(await isRateLimited(null, "203.0.113.7"));
    expect(results).toEqual([...Array(RATE_LIMIT).fill(false), true]);
    expect(await isRateLimited(null, "203.0.113.8")).toBe(false);
  });
  it("hashes IPs and reads the first forwarded address", () => {
    expect(hashIp("1.2.3.4")).not.toContain("1.2.3.4");
    expect(hashIp("1.2.3.4")).toHaveLength(40);
    expect(clientIp(new Headers({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" }))).toBe("9.9.9.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
