import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { reportRunner } from "@/lib/live-agents/report-runner";

/**
 * Real exports are messier than the sample kit: title lines, "Total:" rows, split GA4 days, repeated
 * rows, a stray day from the next month. These tests pin how each is handled.
 */
const samples = fileURLToPath(new URL("../public/samples/report-runner", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/report-runner", import.meta.url));
const read = (...p: string[]) => readFileSync(path.join(...p), "utf8");
const c1 = (name: string) => read(samples, "case-1-normal-week", name);
const realGoogle = () => read(fixtures, "google_ads_export_real_layout_november.csv");

const ctx = {
  clientName: "Vellam Organics",
  owner: "Rahul Menon",
  mode: "sales",
  targetRoas: 3,
  prev: { spend: 32761, revenue: 187453, purchases: 292, sessions: 13106 },
};
const monthCtx = { ...ctx, prev: { spend: 61000 } };

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01);

describe("Fix 1: GA4 with several rows a day is added up, not overwritten", () => {
  // Split each GA4 day into two source / medium rows that add up to the original day.
  const lines = c1("ga4_daily.csv")
    .split("\n")
    .filter((l) => /^\d{4}-/.test(l));
  const split = ["date,session_source_medium,sessions,users,purchases,revenue_inr"];
  for (const l of lines) {
    const [d, s, u, p, rev] = l.split(",").map((x, i) => (i === 0 ? x : Number(x))) as [
      string,
      number,
      number,
      number,
      number,
    ];
    const half = (n: number) => Math.floor(n / 2);
    split.push(`${d},google / cpc,${half(s)},${half(u)},${half(p)},${half(rev)}`);
    split.push(`${d},(direct) / (none),${s - half(s)},${u - half(u)},${p - half(p)},${rev - half(rev)}`);
  }
  const files = [
    { name: "meta_ads_daily.csv", text: c1("meta_ads_daily.csv") },
    { name: "google_ads_daily.csv", text: c1("google_ads_daily.csv") },
    { name: "ga4_by_source.csv", text: split.join("\n") },
  ];
  it("matches the one-row-a-day totals: 13,512 sessions, 283 purchases, ₹1,76,843", async () => {
    const r = await reportRunner.run({ files, context: ctx });
    expect(r.status).toBe("draft");
    expect(r.facts!.ga4.sessions).toBe(13512);
    expect(r.facts!.ga4.purchases).toBe(283);
    expect(r.facts!.ga4.revenue).toBe(176843);
    expect(r.report).toContain("blended ROAS 4.91x");
  });
  it("reads GA4's compact 20261207 dates", async () => {
    const compact = c1("ga4_daily.csv").replace(/^(\d{4})-(\d{2})-(\d{2})/gm, "$1$2$3");
    const r = await reportRunner.run({
      files: [files[0]!, files[1]!, { name: "ga4.csv", text: compact }],
      context: ctx,
    });
    expect(r.facts!.ga4.sessions).toBe(13512);
    expect(r.facts!.ga4.missingDays).toEqual([]);
  });
});

describe("Fix 2: exact repeated rows are dropped and reported", () => {
  it("counts a pasted-twice row once and says so", async () => {
    const google = c1("google_ads_daily.csv").split("\n");
    google.splice(4, 0, google[3]!); // the 2026-12-07 PMax row, twice
    const r = await reportRunner.run({
      files: [
        { name: "meta_ads_daily.csv", text: c1("meta_ads_daily.csv") },
        { name: "google_ads_daily.csv", text: google.join("\n") },
        { name: "ga4_daily.csv", text: c1("ga4_daily.csv") },
      ],
      context: ctx,
    });
    expect(Math.round(r.facts!.platforms.find((p) => p.platform === "Google")!.spend)).toBe(14549);
    expect(r.status).toBe("needs_input");
    expect(r.report).toMatch(/google_ads_daily\.csv had 1 exact repeated row, left out/);
  });
});

describe("Fix 3: a real Google Ads download (title lines + Total rows)", async () => {
  const r = await reportRunner.run({
    files: [{ name: "google_ads_export_real_layout_november.csv", text: realGoogle() }],
    context: monthCtx,
  });
  const f = r.facts!;
  it("is read, not refused", () => expect(r.status).not.toBe("rejected"));
  it("matches the export's own Total: Account row", () => {
    near(f.totalSpend, 66323.85);
    expect(f.platforms[0]!.conversions).toBe(369);
    near(f.platformValue!, 324384.64);
  });
  it("covers 1 to 30 November", () => {
    expect(f.start).toBe("2026-11-01");
    expect(f.end).toBe("2026-11-30");
    expect(f.days).toHaveLength(30);
  });
  it("never counts the Total rows as campaigns", () => {
    expect(f.campaigns.map((c) => c.campaign).sort()).toEqual([
      "Search - Brand",
      "Search Partners - Generic",
      "Shopping - Beans",
    ]);
  });
  it("raises no totals-mismatch note when the rows add up", () => expect(r.report).not.toMatch(/doesn't match/));
  it("flags a cut-short export whose rows don't add up to its total", async () => {
    const cut = realGoogle()
      .split("\n")
      .filter((l) => !l.startsWith("2026-11-30,Shopping"))
      .join("\n");
    const r2 = await reportRunner.run({ files: [{ name: "g.csv", text: cut }], context: monthCtx });
    expect(r2.report).toMatch(/total spend \(₹66,324\) doesn't match its rows \(₹64,946\)/);
  });
});

describe("Fix 4: a stray day outside the main range is flagged, not counted", () => {
  const stray = '2026-12-01,Search - Brand,450.00,"4,000",200,6,"5,000.00"';
  const withStray = (text: string) => text.replace("Total: Account", `${stray}\nTotal: Account`);
  it("uses the range the export states", async () => {
    const r = await reportRunner.run({ files: [{ name: "g.csv", text: withStray(realGoogle()) }], context: monthCtx });
    expect(r.facts!.end).toBe("2026-11-30");
    near(r.facts!.totalSpend, 66323.85);
    expect(r.status).toBe("needs_input");
    expect(r.report).toMatch(/1 ad row dated 01 Dec falls outside 01 Nov to 30 Nov \(₹450 spend\) and was left out/);
  });
  it("still catches it when the title lines were deleted", async () => {
    const bare = withStray(realGoogle()).split("\n").slice(2).join("\n");
    const r = await reportRunner.run({ files: [{ name: "g.csv", text: bare }], context: monthCtx });
    expect(r.facts!.end).toBe("2026-11-30");
    expect(r.facts!.outside).toEqual([{ date: "2026-12-01", rows: 1, spend: 450 }]);
  });
  it("keeps a full week that crosses into the next month", async () => {
    const days = ["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
    const rows = days.flatMap((d) => [`${d},A,100,10,1,500`, `${d},B,100,10,1,500`]);
    const r = await reportRunner.run({
      files: [{ name: "g.csv", text: ["date,campaign,cost,clicks,conversions,conv_value", ...rows].join("\n") }],
      context: { ...ctx, prev: {} },
    });
    expect(r.facts!.days).toHaveLength(7);
    expect(r.facts!.outside).toEqual([]);
  });
});

describe("Fix 5: campaigns that spent with no sales go on the Needs a human list", async () => {
  const r = await reportRunner.run({
    files: [{ name: "g.csv", text: realGoogle() }],
    context: monthCtx,
  });
  it("names Search Partners - Generic and what it spent", () => {
    expect(r.facts!.noResults.map((c) => c.campaign)).toEqual(["Search Partners - Generic"]);
    expect(r.report).toMatch(/Search Partners - Generic \(Google\) spent ₹6,202 with no sales in the period/);
  });
  it("doesn't flag a campaign whose conversions column is blank (not tracked)", async () => {
    const text = "date,campaign,cost,clicks,conversions\n2026-12-07,X,100,5,\n2026-12-08,X,100,5,";
    const r2 = await reportRunner.run({ files: [{ name: "g.csv", text }], context: { ...ctx, prev: {} } });
    expect(r2.facts!.noResults).toEqual([]);
  });
});

describe("Fix 6: the comparison is worded for the period", () => {
  it("a month says 'last period', never 'week-on-week'", async () => {
    const r = await reportRunner.run({ files: [{ name: "g.csv", text: realGoogle() }], context: monthCtx });
    expect(r.report).not.toMatch(/week-on-week|last week|next week/i);
    expect(r.report).toContain("| Metric | This period | Last period | Change |");
  });
  it("a week still says 'week-on-week'", async () => {
    const r = await reportRunner.run({
      files: ["meta_ads_daily.csv", "google_ads_daily.csv", "ga4_daily.csv"].map((n) => ({ name: n, text: c1(n) })),
      context: ctx,
    });
    expect(r.report).toContain("week-on-week");
    expect(r.report).toContain("| Metric | This period | Last week | Change |");
  });
});
