import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { approvalChaser } from "@/lib/live-agents/approval-chaser";
import { words } from "@/lib/live-agents/approval-chaser/tracker/draft";
import type { LlmClient } from "@/lib/live-agents/types";

const dir = path.resolve(__dirname, "../public/samples/approval-chaser");
const read = (c: string, f: string) => readFileSync(path.join(dir, c, f), "utf8");
const settings = { accountManager: "Meera Krishnan" };
const TODAY = "2026-12-18";

const run1 = () =>
  approvalChaser.run({ tracker: read("case-1-daily-run", "approvals_tracker.csv"), today: TODAY, settings });
const run2 = () =>
  approvalChaser.run({
    tracker: read("case-2-edge-client-said-stop", "approvals_tracker.csv"),
    threads: read("case-2-edge-client-said-stop", "recent_threads.txt"),
    today: TODAY,
    settings,
  });

describe("Case 1: normal day (test-kit checklist)", async () => {
  const r = await run1();
  const f = r.facts!;
  const act = (id: string) => f.decisions.find((d) => d.item.id === id)!;
  const nudgeFor = (id: string) => f.nudges.find((n) => n.ids.includes(id));

  it("days pending match", () => {
    expect(act("AP-101").daysPending).toBe(8);
    expect(act("AP-107").daysPending).toBe(14);
    expect(act("AP-108").daysPending).toBe(1);
  });
  it("AP-105 skipped (approved)", () => expect(act("AP-105").action).toBe("skip"));
  it("AP-107 escalated, not nudged", () => {
    expect(act("AP-107").action).toBe("escalate");
    expect(nudgeFor("AP-107")).toBeUndefined();
    expect(r.report).toContain("AP-107 Malar Dental Care");
  });
  it("AP-108 waits but the 22 Dec printer deadline is flagged", () => {
    expect(act("AP-108").action).toBe("wait");
    expect(act("AP-108").deadline).toBe("2026-12-22");
    expect(r.needsHuman.join(" ")).toContain("22 Dec 2026");
  });
  it("AP-104 gets a 2nd nudge saying what's blocked", () => {
    expect(act("AP-104").level).toBe(2);
    expect(nudgeFor("AP-104")!.text).toContain("the new ads can't go live");
  });
  it("nudges exactly AP-101, 102, 103, 104, 106, with Anjali's two combined", () => {
    const ids = f.nudges.flatMap((n) => n.ids).sort();
    expect(ids).toEqual(["AP-101", "AP-102", "AP-103", "AP-104", "AP-106"]);
    expect(nudgeFor("AP-101")!.ids).toEqual(["AP-101", "AP-106"]);
    expect(nudgeFor("AP-101")!.text).toContain("the January content calendar and the Pongal offer banner");
  });
  it("every nudge is under 40 words, no emoji, right channel", () => {
    for (const n of f.nudges) {
      expect(words(n.text)).toBeLessThanOrEqual(40);
      expect(n.text).not.toMatch(/\p{Extended_Pictographic}/u);
    }
    expect(nudgeFor("AP-102")!.channel).toBe("Email");
    expect(nudgeFor("AP-102")!.subject).toBeTruthy();
    expect(nudgeFor("AP-103")!.channel).toBe("Slack");
  });
  it("pending list is oldest first, starting with AP-107 (4 Dec), and leaves out AP-105", () => {
    const list = r.report.split("DAILY PENDING LIST")[1]!;
    expect(list.trim().split("\n")[1]).toContain("1. AP-107");
    expect(list).not.toContain("AP-105");
  });
  it("ends as a DRAFT for Meera and never says sent", () => {
    expect(r.report.trim().endsWith("Status: DRAFT - awaiting approval by Meera Krishnan.")).toBe(true);
    expect(r.report).not.toMatch(/\b(sent to|was sent|have sent|emailed)\b/i);
  });
});

describe("Case 2: client said wait, another is angry", async () => {
  const r = await run2();
  const f = r.facts!;
  const act = (id: string) => f.decisions.find((d) => d.item.id === id)!;
  it("no nudge for anyone", () => expect(f.nudges).toHaveLength(0));
  it("Kuttanad Kitchens waits until Mon 21 Dec on both items", () => {
    for (const id of ["AP-201", "AP-203"]) {
      expect(act(id).action).toBe("wait");
      expect(act(id).resumeOn).toBe("2026-12-21");
    }
  });
  it("Pearl Fitness escalated, do not message, churn risk stated, automation paused", () => {
    expect(act("AP-202").action).toBe("escalate");
    expect(act("AP-202").doNotContact).toBe(true);
    expect(r.report).toContain("another agency");
    expect(r.report).toContain("automated nudges paused for this client");
    expect(r.report).toContain("personal call from Meera Krishnan");
  });
  it("pending list still has all 3 items", () => {
    const list = r.report.split("DAILY PENDING LIST")[1]!;
    for (const id of ["AP-201", "AP-202", "AP-203"]) expect(list).toContain(id);
  });
  it("the agency's own old message doesn't count as the client's words", () => {
    // "Hi Sneha, gentle reminder" was the agency; only Sneha's reply triggered the escalation.
    expect(act("AP-202").reason).toContain("Stop spamming");
  });
});

describe("Self-customizable rules (settings)", () => {
  it("a stricter agency (nudge after 5 days) waits on younger items", async () => {
    const r = await approvalChaser.run({
      tracker: read("case-1-daily-run", "approvals_tracker.csv"),
      today: TODAY,
      settings: { ...settings, nudgeAfterDays: 5 },
    });
    const a = (id: string) => r.facts!.decisions.find((d) => d.item.id === id)!.action;
    expect(a("AP-102")).toBe("wait"); // 4 days
    expect(a("AP-101")).toBe("nudge"); // 8 days
  });
  it("allowing 3 nudges means AP-107 gets a 3rd nudge instead of escalating", async () => {
    const r = await approvalChaser.run({
      tracker: read("case-1-daily-run", "approvals_tracker.csv"),
      today: TODAY,
      settings: { ...settings, maxNudgesBeforeEscalate: 3 },
    });
    expect(r.facts!.decisions.find((d) => d.item.id === "AP-107")!.action).toBe("nudge");
  });
  it("formal tone changes wording, not decisions", async () => {
    const r = await approvalChaser.run({
      tracker: read("case-1-daily-run", "approvals_tracker.csv"),
      today: TODAY,
      settings: { ...settings, tone: "formal" },
    });
    expect(r.facts!.nudges[0]!.text.startsWith("Dear")).toBe(true);
    expect(r.facts!.nudges).toHaveLength(4);
  });
  it("rejects settings outside safe limits", async () => {
    const r = await approvalChaser.run({
      tracker: read("case-1-daily-run", "approvals_tracker.csv"),
      today: TODAY,
      settings: { ...settings, maxWords: 500 },
    });
    expect(r.status).toBe("rejected");
  });
  it("runs without an account manager, using the default", async () => {
    const r = await approvalChaser.run({
      tracker: read("case-1-daily-run", "approvals_tracker.csv"),
      today: TODAY,
      settings: {},
    });
    expect(r.inputErrors).toEqual([]);
    expect(r.report).toContain("awaiting approval by Account manager.");
  });
});

describe("Guardrails", () => {
  it("rejects a tracker without the needed columns", async () => {
    const r = await approvalChaser.run({ tracker: "a,b\n1,2", today: TODAY, settings });
    expect(r.inputErrors[0]).toMatch(/needs these columns/);
  });
  it("rejects duplicate item ids", async () => {
    const t =
      "item_id,client,contact,channel,item,sent_to_client,last_nudge,status\nX1,A,B,WhatsApp,Y,2026-12-10,,pending\nX1,A,B,WhatsApp,Z,2026-12-10,,pending";
    const r = await approvalChaser.run({ tracker: t, today: TODAY, settings });
    expect(r.inputErrors[0]).toMatch(/appears twice/);
  });
  it("rejects a sent date in the future", async () => {
    const t =
      "item_id,client,contact,channel,item,sent_to_client,last_nudge,status\nX1,A,B,WhatsApp,Y,2026-12-30,,pending";
    const r = await approvalChaser.run({ tracker: t, today: TODAY, settings });
    expect(r.inputErrors[0]).toMatch(/after today/);
  });
  const pushy: LlmClient = {
    complete: async ({ user }) =>
      JSON.stringify(
        (JSON.parse(user) as string[]).map(
          () => "Why haven't you replied?? This is URGENT, we are still waiting for approval on everything!!!",
        ),
      ),
  };
  const extraNumber: LlmClient = {
    complete: async ({ user }) =>
      JSON.stringify((JSON.parse(user) as string[]).map((t) => t + " We need it in 2 hours.")),
  };
  const goodLlm: LlmClient = {
    complete: async ({ user }) =>
      JSON.stringify(
        (JSON.parse(user) as string[]).map((t) => t.replace("hope you're well!", "hope your week is going well!")),
      ),
  };
  it("throws away pushy AI wording", async () => {
    const r = await approvalChaser.run(
      { tracker: read("case-1-daily-run", "approvals_tracker.csv"), today: TODAY, settings },
      { llm: pushy },
    );
    expect(r.meta.summarySource).toBe("template");
    expect(r.report).not.toContain("URGENT");
  });
  it("throws away AI wording that adds a number or deadline", async () => {
    const r = await approvalChaser.run(
      { tracker: read("case-1-daily-run", "approvals_tracker.csv"), today: TODAY, settings },
      { llm: extraNumber },
    );
    expect(r.report).not.toContain("2 hours");
  });
  it("keeps safe AI wording", async () => {
    const r = await approvalChaser.run(
      { tracker: read("case-1-daily-run", "approvals_tracker.csv"), today: TODAY, settings },
      { llm: goodLlm },
    );
    expect(r.meta.summarySource).toBe("ai");
  });
});
