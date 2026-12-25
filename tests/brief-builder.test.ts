import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { briefBuilder } from "@/lib/live-agents/brief-builder";
import { checkClaim, numbers, quoteIsReal } from "@/lib/live-agents/brief-builder/verify";
import type { LlmClient } from "@/lib/live-agents/types";

const dir = path.resolve(__dirname, "../public/samples/brief-builder");
const notes1 = readFileSync(path.join(dir, "case-1-clean-call/kickoff_transcript.txt"), "utf8");
const notes2 = readFileSync(path.join(dir, "case-2-edge-messy-notes/intern_notes.txt"), "utf8");
const settings = { accountLead: "Meera Krishnan" };
const TODAY = "2026-12-16";
const llm = (obj: unknown): LlmClient => ({ complete: async () => JSON.stringify(obj) });

// What an honest model returns for case 1 (quotes copied from the transcript).
const ai1 = {
  client: { value: "Thekkinkadu Coffee Roasters", evidence: "Brand Manager, Thekkinkadu Coffee Roasters" },
  project: { value: "Cold Brew Can Launch", evidence: "ready-to-drink cold brew in a 250 ml can" },
  objective: [
    {
      value: "Awareness first, then trial; 5,000 cans sold in the first 30 days",
      evidence: "We want 5,000 cans sold in the first 30 days",
    },
  ],
  product: [
    {
      value: "Ready-to-drink cold brew, 250 ml can, Classic and Jaggery Caramel, MRP ₹149",
      evidence: "ready-to-drink cold brew in a 250 ml can. Two flavours - Classic and Jaggery Caramel. MRP ₹149",
    },
  ],
  audience: [
    {
      value:
        "22 to 35, working professionals and college crowd who already buy iced coffee at cafes; Bengaluru is the bigger market",
      evidence:
        "22 to 35, working professionals and college crowd, the ones who already buy iced coffee at cafes but find it expensive. Bengaluru is the bigger market",
    },
  ],
  keyMessage: [
    {
      value: "Cafe-quality cold brew, Kerala-grown arabica, at a third of cafe prices",
      evidence: "cafe-quality cold brew, Kerala-grown arabica, at a third of cafe prices",
    },
  ],
  tone: [{ value: "Warm, a bit witty, not hipster-snobby", evidence: "Warm, a bit witty, not hipster-snobby" }],
  mandatories: [
    { kind: "do", value: "Keep the logo green", evidence: "Our logo green must stay" },
    { kind: "do", value: "'No added sugar' only for Classic", evidence: "no added sugar in Classic" },
    {
      kind: "dont",
      value: "Say no sugar for Jaggery Caramel",
      evidence: "Jaggery Caramel has jaggery, so don't say no sugar for that one",
    },
    {
      kind: "dont",
      value: "Compare against any named cafe brand (legal)",
      evidence: "No comparisons naming Starbucks or any cafe brand - legal said no",
    },
  ],
  deliverables: [
    { value: "30-second hero video", count: 1, evidence: "One 30-second hero video" },
    { value: "Instagram Reels", count: 6, evidence: "six Instagram Reels" },
    { value: "static posts", count: 10, evidence: "ten static posts" },
    { value: "launch email to 8,200 subscribers", count: 1, evidence: "a launch email to our 8,200 subscribers" },
  ],
  budget: [
    {
      value: "₹3.5 lakh for production; media is separate",
      evidence: "Budget for production is ₹3.5 lakh, media is separate",
    },
  ],
  timeline: [
    { label: "First drafts", date: "2027-01-05", evidence: "First drafts by 5 January" },
    { label: "Final files", date: "2027-01-15", evidence: "final files by 15 January" },
    {
      label: "Launch (website + Instamart)",
      date: "2027-01-20",
      evidence: "Swiggy Instamart in Kochi and Bengaluru on 20 January",
    },
  ],
  approvals: [
    { value: "Neethu Joseph approves", evidence: "I approve, Arun signs off on the hero video" },
    { value: "Arun Pillai signs off on the hero video", evidence: "Arun signs off on the hero video" },
  ],
  gaps: ["Instamart banner sizes are not specified"],
};

const ai2 = {
  client: { value: "Nila Handlooms", evidence: "client: Nila Handlooms" },
  project: { value: "Vishu 2027 Collection", evidence: "campaign for new kasavu saree + men's mundu collection" },
  objective: [
    {
      value: "Campaign for the new kasavu saree and men's mundu collection for Vishu",
      evidence: "campaign for new kasavu saree + men's mundu collection",
    },
  ],
  audience: [
    { value: "NRI Malayalis in UAE; Kerala women 30-55", evidence: "NRI Malayalis in UAE + Kerala women 30-55" },
  ],
  keyMessage: [
    { value: 'Tagline idea from client: "Woven at home"', evidence: 'Tagline idea from client: "Woven at home"' },
  ],
  mandatories: [
    {
      kind: "do",
      value: "Use real weavers in photos, no models",
      evidence: "Must use real weavers in photos, no models",
    },
  ],
  deliverables: [],
  budget: [],
  timeline: [
    { label: "Everything live (call)", date: "2027-04-01", evidence: "we need everything live by 1 April" },
    {
      label: "Launch posts start (WhatsApp)",
      date: "2027-03-25",
      evidence: "launch posts should start 25 March latest",
    },
    { label: "Vishu", date: "2027-04-14", evidence: "Vishu is on 14 April 2027" },
  ],
  approvals: [],
  gaps: ["Decide whether to use 3-4 Kerala influencers (depends on budget)"],
};

describe("verify helpers", () => {
  it("reads numbers and number words", () => {
    expect(numbers("six Instagram Reels and 5,000 cans, drafts 05 Jan")).toEqual(
      expect.arrayContaining(["6", "5000", "5"]),
    );
  });
  it("finds real quotes despite quotes/spacing/case", () =>
    expect(quoteIsReal("WE WANT 5,000 cans  sold", notes1)).toBe(true));
  it("rejects a quote that isn't in the notes", () => expect(quoteIsReal("budget is ₹5 lakh", notes1)).toBe(false));
  it("rejects a number that isn't in its quote", () =>
    expect(checkClaim({ value: "₹4 lakh", evidence: "Budget for production is ₹3.5 lakh" }, notes1).ok).toBe(false));
  it("rejects names that aren't in the notes", () =>
    expect(checkClaim({ value: "Like Blue Tokai but cheaper", evidence: "at a third of cafe prices" }, notes1).ok).toBe(
      false,
    ));
});

describe("Case 1: clean kickoff call (test-kit checklist)", async () => {
  const r = await briefBuilder.run({ notes: notes1, today: TODAY, settings }, { llm: llm(ai1) });
  const rep = r.report;
  it("header names client and project", () =>
    expect(rep.startsWith("CREATIVE BRIEF - Thekkinkadu Coffee Roasters: Cold Brew Can Launch")).toBe(true));
  it("objective has 5,000 cans in 30 days", () =>
    expect(rep).toMatch(/Objective: .*5,000 cans sold in the first 30 days/));
  it("product: ₹149, 250 ml, both flavours", () =>
    expect(rep).toMatch(/Product: .*250 ml.*Classic and Jaggery Caramel.*₹149/));
  it("deliverables exactly 1 hero video, 6 Reels, 10 statics, 1 launch email to 8,200", () => {
    expect(rep).toContain("- 1 x 30-second hero video");
    expect(rep).toContain("- 6 x Instagram Reels");
    expect(rep).toContain("- 10 x static posts");
    expect(rep).toContain("- 1 x launch email to 8,200 subscribers");
  });
  it("budget ₹3.5 lakh production, media separate; timeline 5, 15, 20 Jan 2027", () => {
    expect(rep).toContain("Budget: ₹3.5 lakh for production; media is separate");
    expect(rep).toContain("First drafts: 05 Jan 2027");
    expect(rep).toContain("Final files: 15 Jan 2027");
    expect(rep).toContain("20 Jan 2027");
    expect(r.facts!.conflicts).toHaveLength(0);
  });
  it("mandatories: no added sugar only for Classic, no named comparisons", () => {
    expect(rep).toContain("'No added sugar' only for Classic");
    expect(rep).toContain("Don't: Compare against any named cafe brand");
  });
  it("approvers: Neethu (all), Arun (hero video)", () => {
    expect(rep).toContain("Neethu Joseph approves");
    expect(rep).toContain("Arun Pillai signs off on the hero video");
  });
  it("flags missing Instamart banner sizes", () => expect(r.needsHuman.join(" ")).toMatch(/Instamart banner sizes/));
  it("key message doesn't name Starbucks", () => expect(rep.split("Mandatories")[0]).not.toMatch(/Starbucks/));
  it("shows where each line came from, and ends as a DRAFT", () => {
    expect(rep).toContain("WHERE EACH LINE CAME FROM");
    expect(rep.trim().endsWith("Status: DRAFT - awaiting approval by Meera Krishnan.")).toBe(true);
  });
});

describe("Case 2: messy notes, conflicting deadlines, no budget", async () => {
  const r = await briefBuilder.run({ notes: notes2, today: TODAY, settings }, { llm: llm(ai2) });
  const rep = r.report;
  it("marks the 25 Mar vs 1 Apr conflict instead of picking one", () => {
    expect(rep).toMatch(/Timeline: CONFLICT - .*everything live by 1 April.* vs .*25 March latest/);
    expect(r.needsHuman.join(" ")).toMatch(/Resolve the timeline conflict/);
  });
  it("Vishu 14 Apr still shown", () => expect(rep).toContain("Vishu: 14 Apr 2027"));
  it("budget and deliverables are [MISSING]", () => {
    expect(rep).toContain("Budget: [MISSING: budget]");
    expect(rep).toContain("Deliverables: [MISSING: deliverables]");
  });
  it("keeps the real weavers, no models mandatory", () =>
    expect(rep).toContain("Do: Use real weavers in photos, no models"));
  it("audience lists NRI UAE and Kerala women 30-55", () =>
    expect(rep).toContain("Audience: NRI Malayalis in UAE; Kerala women 30-55"));
});

describe("Guardrails: a lying AI can't get anything into the brief", () => {
  it("invented budget is dropped (quote says 'not discussed')", async () => {
    const r = await briefBuilder.run(
      { notes: notes2, today: TODAY, settings },
      { llm: llm({ ...ai2, budget: [{ value: "₹2 lakh", evidence: "Budget: not discussed" }] }) },
    );
    expect(r.report).toContain("Budget: [MISSING: budget]");
    expect(r.report).not.toContain("2 lakh");
  });
  it("'the usual' turned into 6 Reels is dropped", async () => {
    const r = await briefBuilder.run(
      { notes: notes2, today: TODAY, settings },
      {
        llm: llm({
          ...ai2,
          deliverables: [{ value: "Instagram Reels", count: 6, evidence: 'Deliverables: "the usual" (no list)' }],
        }),
      },
    );
    expect(r.report).toContain("Deliverables: [MISSING: deliverables]");
    expect(r.report).not.toContain("6 x");
  });
  it("fake quotes are dropped", async () => {
    const r = await briefBuilder.run(
      { notes: notes1, today: TODAY, settings },
      { llm: llm({ ...ai1, budget: [{ value: "₹10 lakh", evidence: "the budget is ten lakh rupees" }] }) },
    );
    expect(r.report).not.toContain("10 lakh");
    expect(r.report).toContain("Budget: [MISSING: budget]");
  });
  it("a wrong date is dropped", async () => {
    const r = await briefBuilder.run(
      { notes: notes1, today: TODAY, settings },
      {
        llm: llm({
          ...ai1,
          timeline: [
            { label: "Launch", date: "2027-02-20", evidence: "Swiggy Instamart in Kochi and Bengaluru on 20 January" },
          ],
        }),
      },
    );
    expect(r.report).not.toContain("20 Feb");
  });
  it("garbage from the AI is a clean error, not a broken brief", async () => {
    const r = await briefBuilder.run(
      { notes: notes1, today: TODAY, settings },
      { llm: { complete: async () => "sorry I can't" } },
    );
    expect(r.status).toBe("rejected");
  });
  it("without an AI key it still runs, and says so at the top", async () => {
    const r = await briefBuilder.run({ notes: notes1, today: TODAY, settings });
    expect(r.status).toBe("needs_input");
    expect(r.report.split("\n")[0]).toBe(
      "Running without AI: only exact matches were pulled. Add an AI key for a full brief.",
    );
  });
});

describe("Self-customizable template", () => {
  it("an agency with a shorter brief template only gets those sections", async () => {
    const r = await briefBuilder.run(
      {
        notes: notes1,
        today: TODAY,
        settings: { ...settings, sections: ["objective", "deliverables", "timeline"], showEvidence: false },
      },
      { llm: llm(ai1) },
    );
    expect(r.report).toContain("Objective:");
    expect(r.report).not.toContain("Tone:");
    expect(r.report).not.toContain("WHERE EACH LINE CAME FROM");
  });
  it("can turn off the missing-budget flag", async () => {
    const r = await briefBuilder.run(
      { notes: notes2, today: TODAY, settings: { ...settings, flagMissingBudget: false } },
      { llm: llm(ai2) },
    );
    expect(r.needsHuman.join(" ")).not.toMatch(/Confirm budget/);
  });
});
