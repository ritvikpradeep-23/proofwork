import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { approvalChaser } from "@/lib/live-agents/approval-chaser";
import { classifyAgency, classifyClient } from "@/lib/live-agents/approval-chaser/classify";
import { returnDateFrom, parseStamp, weekdayHours } from "@/lib/live-agents/approval-chaser/time";
import type { LlmClient } from "@/lib/live-agents/types";

const fixtures = fileURLToPath(new URL("./fixtures/approval-chaser", import.meta.url));
const sampleText = readFileSync(path.join(fixtures, "inputs/approvals.json"), "utf8");
const expected = JSON.parse(readFileSync(path.join(fixtures, "expected.json"), "utf8"));
const ctx = { owner: "Priya Thomas" };

type Log = {
  as_of: string;
  holidays?: string[];
  clients: Record<string, Record<string, unknown>>;
  items: { id: string; nudges_sent?: number; messages: Record<string, unknown>[]; [k: string]: unknown }[];
};
const sample = (): Log => JSON.parse(sampleText);
const item = (log: Log, id: string) => log.items.find((i) => i.id === id)!;
const run = (log: Log | string, llm?: LlmClient) =>
  approvalChaser.run({ log: typeof log === "string" ? log : JSON.stringify(log), context: ctx }, { llm });

describe("The test kit's sample (graded by grade.py)", async () => {
  const r = await run(sampleText);
  const out = r.facts!.output;
  // GRADE_OUT=out.json npm test -- approval-chaser, then: python3 tests/fixtures/grade.py tests/fixtures/approval-chaser out.json
  if (process.env.GRADE_OUT) writeFileSync(process.env.GRADE_OUT, JSON.stringify(out, null, 2));

  it("gets every status right", () => expect(out.status).toEqual(expected.status));
  it("nudges exactly A1, A5 and A9", () =>
    expect([...out.nudge_today].sort()).toEqual([...expected.nudge_today].sort()));
  it("escalates A10", () => expect(out.escalate_to_account_manager).toEqual(expected.escalate_to_account_manager));
  it("owes replies on A4 and A8", () =>
    expect([...out.needs_reply_from_agency].sort()).toEqual([...expected.needs_reply_from_agency].sort()));
  it("lists pending items by when the current version was sent", () =>
    expect(out.pending_list_oldest_first).toEqual(expected.pending_list_oldest_first));
  it("gives a reason for every item it doesn't nudge", () =>
    expect(Object.keys(out.do_not_nudge_reason).sort()).toEqual(Object.keys(expected.do_not_nudge_reason).sort()));
  it("drafts short, polite nudges that greet by first name and name the item", () => {
    const log = sample();
    for (const id of expected.nudge_today as string[]) {
      const text = out.nudges[id]!;
      const it = item(log, id);
      const first = String(log.clients[it.client as string]!.contact).split(" ")[0]!;
      expect(text.startsWith(`Hi ${first},`)).toBe(true);
      expect(text).toContain(String(it.title));
      expect(text.length).toBeLessThan(400);
      expect(text).not.toMatch(/urgent|asap|immediately/i);
    }
  });
  it("thanks Sana for her 'will check' instead of ignoring it", () => expect(out.nudges.A5).toMatch(/take a look/));
  it("ends with the DRAFT line and never claims a nudge went out", () => {
    expect(r.report.trimEnd().endsWith("Status: DRAFT - awaiting approval by Priya Thomas.")).toBe(true);
    expect(r.report).not.toMatch(/\b(we('ve| have) (sent|emailed)|nudge (was )?sent|has been sent to)\b/i);
  });
  it("lists the escalation and both agency replies for a human", () => {
    expect(r.status).toBe("needs_input");
    expect(r.needsHuman.join("\n")).toMatch(/Escalate Brochure PDF/);
    expect(r.needsHuman.join("\n")).toMatch(/We owe Tidal Fitness Studio the next version of New member offer flyer/);
    expect(r.needsHuman.join("\n")).toMatch(/Meera Nair asked a question on Café menu board redesign/);
  });
  it("says when one person gets two nudges", () => expect(r.report).toMatch(/Sana Varghese gets 2 nudges today/));
});

describe("Reading client replies", () => {
  it.each([
    ["Saw the reel, looks great 👍 go ahead", "approval"],
    ["Approved, please go live Monday.", "approval"],
    ["Approved.", "approval"],
    ["No changes needed, good to go", "approval"],
    ["👍", "approval"],
    ["Logo is fine but make the price bigger and change the green to our teal.", "changes"],
    ["Looks good, can you make the headline shorter?", "changes"],
    ["Is the price for cold brew 180 or 190 on this?", "question"],
    ["Ok will check.", "ack"],
    ["Auto-reply: I'm on leave until 27 November with limited access to email.", "auto_reply"],
    ["Not approved yet", "unclear"],
    ["Don't go ahead with this one", "unclear"],
    ["Please don’t print it yet", "unclear"],
    ["We can't approve this", "unclear"],
    ["Looks great! Can you share the source files?", "approval"],
    ["Can I approve this tomorrow?", "question"],
    ["Will approve by EOD", "ack"],
    ["Approve once the logo is fixed", "changes"],
    ["theek hai, print kar do", "unclear"],
  ])("%s → %s", (text, kind) => expect(classifyClient(text)).toBe(kind));

  it("tells reminders from new versions", () => {
    expect(classifyAgency("Gentle reminder on the reel.", false)).toBe("reminder");
    expect(classifyAgency("We updated the dates as discussed, v2 attached. Please re-approve.", false)).toBe("version");
    expect(classifyAgency("It's 190, we'll fix the board.", false)).toBe("other");
    expect(classifyAgency("Brochure for approval.", true)).toBe("version");
  });
});

describe("Time", () => {
  const h = (a: string, b: string, hol: string[] = []) =>
    weekdayHours(parseStamp(a)!.ms, parseStamp(b)!.ms, 330, new Set(hol));
  it("counts only Monday to Friday", () => {
    expect(h("2026-11-19T16:00+05:30", "2026-11-23T10:00+05:30")).toBe(42);
    expect(h("2026-11-21T09:00+05:30", "2026-11-23T10:00+05:30")).toBe(10);
  });
  it("skips holidays", () => expect(h("2026-11-18T12:00+05:30", "2026-11-23T10:00+05:30", ["2026-11-20"])).toBe(46));
  it("works across offsets", () => expect(h("2026-11-17T05:30Z", "2026-11-17T11:00+05:30")).toBe(0));
  it("rejects impossible times", () => {
    expect(parseStamp("2026-02-31T10:00+05:30")).toBeNull();
    expect(parseStamp("2026-11-17 11:00")).toBeNull();
  });
  it("reads return dates from auto-replies", () => {
    const sent = parseStamp("2026-11-17T12:01+05:30")!.ms;
    expect(returnDateFrom("I'm on leave until 27 November", sent, 330)).toBe("2026-11-27");
    expect(returnDateFrom("Back on Nov 30.", sent, 330)).toBe("2026-11-30");
    expect(returnDateFrom("Out till 02/12", sent, 330)).toBe("2026-12-02");
    expect(returnDateFrom("Away on leave until 3 January", sent, 330)).toBe("2027-01-03");
    expect(returnDateFrom("I'm away", sent, 330)).toBeNull();
  });
});

describe("Edge cases", () => {
  it("a holiday can push an item under 48 weekday hours", async () => {
    const log = { ...sample(), holidays: ["2026-11-20"] };
    const out = (await run(log)).facts!.output;
    expect(out.nudge_today).not.toContain("A9");
    expect(out.nudge_today).toContain("A1");
  });
  it("a new version after changes requested is pending again", async () => {
    const log = sample();
    item(log, "A4").messages.push({
      at: "2026-11-19T10:00+05:30",
      channel: "email",
      from: "agency",
      text: "v2 attached with the bigger price and teal.",
    });
    const r = await run(log);
    expect(r.facts!.output.status.A4).toBe("pending");
    expect(r.facts!.output.nudge_today).toContain("A4"); // Thu 10:00 to Mon 10:00 = 48 weekday hours
    expect(r.facts!.output.nudges.A4).toContain("the updated New member offer flyer");
  });
  it("once the agency answers a question, the item is pending again", async () => {
    const log = sample();
    item(log, "A8").messages.push({
      at: "2026-11-21T10:00+05:30",
      channel: "whatsapp",
      from: "agency",
      text: "It's 190.",
    });
    const out = (await run(log)).facts!.output;
    expect(out.status.A8).toBe("pending");
    expect(out.nudge_today).not.toContain("A8"); // Saturday answer: only 10 weekday hours so far
  });
  it("reads out-of-office from the auto-reply when the client record doesn't say", async () => {
    const log = sample();
    delete log.clients.lumen!.out_of_office_until;
    const out = (await run(log)).facts!.output;
    expect(out.nudge_today).not.toContain("A3");
    expect(out.do_not_nudge_reason.A3).toMatch(/out of office until 27 Nov/);
  });
  it("counts reminders in the thread when nudges_sent is missing", async () => {
    const log = sample();
    delete item(log, "A10").nudges_sent;
    expect((await run(log)).facts!.output.escalate_to_account_manager).toEqual(["A10"]);
  });
  it("leaves out messages dated after the check time, and says so", async () => {
    const log = sample();
    item(log, "A1").messages.push({
      at: "2026-11-24T10:00+05:30",
      channel: "email",
      from: "client",
      text: "Approved.",
    });
    const r = await run(log);
    expect(r.facts!.output.status.A1).toBe("pending");
    expect(r.needsHuman.join("\n")).toMatch(/after the check time/);
  });
  it("never nudges over a reply it can't read, and asks a person to read it", async () => {
    const log = sample();
    item(log, "A6").messages.push({
      at: "2026-11-19T18:00+05:30",
      channel: "whatsapp",
      from: "client",
      text: "theek hai, print kar do",
    });
    log.as_of = "2026-11-25T10:00+05:30";
    const r = await run(log);
    expect(r.facts!.output.nudge_today).not.toContain("A6");
    expect(r.needsHuman.join("\n")).toMatch(/Read Rahul's reply on Project launch landing page copy/);
  });
});

describe("Claude only reads replies the rules couldn't", () => {
  const withUnclear = () => {
    const log = sample();
    item(log, "A6").messages.push({
      at: "2026-11-19T18:00+05:30",
      channel: "whatsapp",
      from: "client",
      text: "theek hai, print kar do",
    });
    return log;
  };
  it("sends only the unread reply, no names or emails", async () => {
    let seen = "";
    const llm: LlmClient = {
      complete: async ({ user }) => {
        seen = user;
        return JSON.stringify(["approved"]);
      },
    };
    const r = await run(withUnclear(), llm);
    expect(seen).toContain("theek hai, print kar do");
    expect(seen).not.toMatch(/Rahul|orbitrealty|Orbit/);
    expect(r.facts!.output.status.A6).toBe("approved");
    expect(r.meta.summarySource).toBe("ai");
    expect(r.needsHuman.join("\n")).toMatch(/Confirm Rahul Pillai approved Project launch landing page copy/);
  });
  it("ignores a reading that isn't one of the labels", async () => {
    const llm: LlmClient = { complete: async () => JSON.stringify(["definitely approved!!"]) };
    const r = await run(withUnclear(), llm);
    expect(r.facts!.output.status.A6).toBe("pending");
  });
  it("carries on without Claude when it fails", async () => {
    const llm: LlmClient = {
      complete: async () => {
        throw new Error("down");
      },
    };
    const r = await run(withUnclear(), llm);
    expect(r.status).not.toBe("rejected");
    expect(r.meta.summarySource).toBe("template");
  });
  it("isn't called when every reply is clear", async () => {
    let calls = 0;
    const llm: LlmClient = {
      complete: async () => {
        calls++;
        return "[]";
      },
    };
    await run(sampleText, llm);
    expect(calls).toBe(0);
  });
});

describe("Bad input is rejected clearly", () => {
  it("broken JSON", async () => expect((await run("{nope")).inputErrors[0]).toMatch(/isn't valid JSON/));
  it("an item for a client that isn't listed", async () => {
    const log = sample();
    item(log, "A1").client = "nobody";
    expect((await run(log)).inputErrors[0]).toMatch(/client "nobody" isn't in clients/);
  });
  it("a time without an offset", async () => {
    const log = sample();
    item(log, "A1").messages[0]!.at = "2026-11-17 11:00";
    expect((await run(log)).inputErrors[0]).toMatch(/needs a date, time and offset/);
  });
  it("a repeated item id", async () => {
    const log = sample();
    log.items.push({ ...item(log, "A1") });
    expect((await run(log)).inputErrors[0]).toMatch(/A1 appears twice/);
  });
  it("a blank approver isn't bad input: the draft uses the default and says so", async () => {
    const r = await approvalChaser.run({ log: sampleText, context: { owner: " " } });
    expect(r.inputErrors).toEqual([]);
    expect(r.report).toContain("awaiting approval by Account manager.");
    expect(r.needsHuman[0]).toMatch(/left blank/);
  });
  it("neutralises markup in titles", async () => {
    const log = sample();
    item(log, "A1").title = "<script>x</script> | **grid**";
    const r = await run(log);
    expect(r.report).not.toMatch(/<script>|\*\*/);
  });
});
