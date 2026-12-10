import { describe, expect, it } from "vitest";
import { AGENTS, NICHES } from "@/lib/agents";
import { SUGGESTIONS, matchAgents, stem, tokenize } from "@/lib/match";

const top = (text: string, niche: string | null = null) => matchAgents(AGENTS, text, { niche })[0]?.agent.id;

describe("matchAgents", () => {
  it.each([
    ["typing invoices into tally", "ca", "invoice-reader"],
    ["GSTR-2B mismatches", "ca", "gstr2b-matcher"],
    ["weekly client reports from meta and google ads", "agency", "report-runner"],
    ["clients take forever to approve creatives", "agency", "approval-chaser"],
    ["too many where is my order calls", "ecom", "order-status-desk"],
    ["cash on delivery orders getting returned", "ecom", "cod-confirmer"],
    ["screening 300 CVs for one role", "hr", "resume-screener"],
    ["patients don't show up", "clinic", "no-show-reducer"],
    ["parents don't pay fees on time", "edu", "fee-reminder"],
    ["billable hours from email", "legal", "time-logger"],
    ["Instagram DMs for table bookings", "hosp", "reservation-desk"],
    ["checking packing list vs invoice", "logi", "export-doc-checker"],
    ["release notes", "saas", "changelog-writer"],
    ["filling timesheets", "dev", "timesheet-filler"],
  ])("%s (%s) → %s", (text, niche, id) => {
    expect(top(text, niche)).toBe(id);
  });

  it("works without a team type", () => {
    expect(top("screening resumes")).toBe("resume-screener");
  });

  it("lets the team type break a tie", () => {
    expect(top("replying to reviews", "hosp")).toBe("zomato-replier");
    expect(top("replying to reviews", "ecom")).toBe("review-responder");
  });

  it("returns nothing for unrelated or empty text", () => {
    expect(matchAgents(AGENTS, "making my coffee")).toEqual([]);
    expect(matchAgents(AGENTS, "   ")).toEqual([]);
    expect(matchAgents(AGENTS, "the a and")).toEqual([]);
  });

  it("caps results and reports the visitor's own words", () => {
    const r = matchAgents(AGENTS, "cash on delivery orders", { niche: "ecom", limit: 2 });
    expect(r.length).toBeLessThanOrEqual(2);
    expect(r[0]?.matched).toContain("cash on delivery");
  });
});

describe("tokenize and stem", () => {
  it("folds plurals and synonyms", () => {
    expect(stem("invoices")).toBe("invoice");
    expect(tokenize("bills").map((t) => t.term)).toEqual(["invoice"]);
    expect(tokenize("CVs and resumes").map((t) => t.term)).toEqual(["resume", "resume"]);
  });
  it("drops stop words and bare numbers", () => {
    expect(tokenize("we spend 10 hours every week")).toEqual([]);
  });
});

describe("suggestions", () => {
  // The agent each tappable suggestion should put first.
  const expected: Record<string, string[]> = {
    agency: ["report-runner", "approval-chaser", "caption-batcher"],
    saas: ["ticket-tagger", "changelog-writer", "meeting-recapper"],
    ecom: ["cod-confirmer", "order-status-desk", "review-responder"],
    ca: ["invoice-reader", "gstr2b-matcher", "document-chaser"],
    hr: ["resume-screener", "interview-scheduler", "attendance-summary"],
    re: ["lead-qualifier", "site-visit-booker", "milestone-reminder"],
    clinic: ["appointment-desk", "no-show-reducer", "report-notifier"],
    edu: ["fee-reminder", "admission-desk", "progress-remarks"],
    legal: ["hearing-tracker", "clause-checker", "time-logger"],
    hosp: ["reservation-desk", "zomato-replier", "itinerary-builder"],
    logi: ["shipment-tracker", "export-doc-checker", "freight-quote"],
    dev: ["standup-summarizer", "timesheet-filler", "bug-triage"],
    other: ["fee-reminder", "lead-qualifier", "report-runner"],
  };
  it("covers every team type plus Something else", () => {
    expect(Object.keys(SUGGESTIONS).sort()).toEqual([...NICHES.map((x) => x.id), "other"].sort());
  });
  it.each(Object.entries(expected))("%s suggestions find the right agent", (niche, ids) => {
    const list = SUGGESTIONS[niche]!;
    expect(list).toHaveLength(3);
    list.forEach((text, i) => expect(top(text, niche === "other" ? null : niche), text).toBe(ids[i]));
  });
});
