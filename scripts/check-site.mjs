#!/usr/bin/env node
/**
 * Checks a deployed Proofwork site end to end: that each live agent answers, and that Claude is
 * switched on there (ANTHROPIC_API_KEY set on Vercel, and the site redeployed after it was set).
 *
 *   npm run check:site -- https://your-site.vercel.app
 *
 * It runs each agent once on the made-up samples the site serves, so it uses a few Claude calls
 * (a few US cents) and counts toward the site's per-visitor and daily limits.
 * Needs Node 18 or later. No packages.
 */
const base = (process.argv[2] || "").replace(/\/+$/, "");
if (!/^https?:\/\//.test(base)) {
  console.error("Give the site's address, e.g.  npm run check:site -- https://your-site.vercel.app");
  process.exit(2);
}

let failed = 0;
const pass = (m) => console.log(`  PASS  ${m}`);
const fail = (m) => {
  failed++;
  console.log(`  FAIL  ${m}`);
};
const warn = (m) => console.log(`  WARN  ${m}`);
/** PASS when ok, else FAIL (or WARN when soft). */
const check = (ok, good, bad, soft = false) => (ok ? pass(good) : soft ? warn(bad) : fail(bad));

async function call(path, init = {}, timeoutMs = 70_000) {
  const t = Date.now();
  const res = await fetch(base + path, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const type = res.headers.get("content-type") || "";
  const body = type.includes("json") ? await res.json() : await res.text();
  return { status: res.status, body, s: ((Date.now() - t) / 1000).toFixed(1) };
}
const sample = async (p) => {
  const r = await call(`/samples/${p}`);
  if (r.status !== 200) throw new Error(`couldn't load the sample ${p} (${r.status})`);
  return r.body;
};
const post = (path, json) =>
  call(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(json) });
const why = (r) => (typeof r.body === "object" && r.body?.error ? r.body.error : `HTTP ${r.status}`);

async function step(name, fn) {
  console.log(`\n${name}`);
  try {
    await fn();
  } catch (e) {
    fail(e?.name === "TimeoutError" ? "no answer within 70 seconds" : String(e?.message || e));
  }
}

await step("1. The site is up", async () => {
  const r = await call("/");
  check(r.status === 200 && String(r.body).includes("Proofwork"), `home page (${r.s} s)`, `home page: ${r.status}`);
  const a = await call("/agents/brief-builder");
  if (a.status !== 200) return fail(`Brief Builder page: ${a.status}`);
  check(
    !String(a.body).includes("switched on"),
    "Brief Builder's page shows it as live",
    "Brief Builder's page says Claude isn't switched on: add ANTHROPIC_API_KEY on Vercel, then redeploy",
  );
});

await step("2. Agent matcher", async () => {
  const r = await post("/api/match", {
    text: "We keep chasing clients on WhatsApp to approve the creatives",
    niche: "agency",
  });
  if (r.status !== 200) return fail(`/api/match: ${why(r)}`);
  check(
    r.body.source === "claude",
    `Claude picked the agents (${r.s} s): ${r.body.matches.map((m) => m.id).join(", ")}`,
    "the word matcher answered, not Claude. Either ANTHROPIC_API_KEY isn't set on Vercel, the key was rejected, or MATCH_DAILY_LIMIT was reached. Vercel's function logs say which ([match] lines).",
  );
  if (r.body.matches.some((m) => m.id === "approval-chaser")) pass("Approval Chaser was among the matches");
  else warn(`Approval Chaser wasn't among the matches: ${r.body.matches.map((m) => m.id).join(", ") || "none"}`);
});

await step("3. Report Runner", async () => {
  const dir = "report-runner/case-1-normal-week";
  const form = new FormData();
  for (const n of ["meta_ads_daily.csv", "google_ads_daily.csv", "ga4_daily.csv"])
    form.append("files", new Blob([await sample(`${dir}/${n}`)], { type: "text/csv" }), n);
  form.append(
    "context",
    JSON.stringify({
      clientName: "Vellam Organics",
      owner: "Rahul Menon",
      mode: "sales",
      targetRoas: 3,
      prev: { spend: 32761, revenue: 187453, purchases: 292, sessions: 13106 },
    }),
  );
  const r = await call("/api/agents/report-runner", { method: "POST", body: form });
  if (r.status !== 200) return fail(why(r));
  pass(`report built (${r.s} s)`);
  check(
    r.body.meta?.summarySource === "ai",
    "Claude reworded the summary and the number checks passed",
    "the summary used the template wording: Claude is off, the daily limit was reached, or its wording failed the number checks. Run it again; if it stays like this, check Vercel's logs.",
    true,
  );
});

await step("4. Approval Chaser (tracker)", async () => {
  const r = await post("/api/agents/approval-chaser", {
    tracker: await sample("approval-chaser/case-1-daily-run/approvals_tracker.csv"),
    today: "2026-12-18",
    settings: { accountManager: "Meera Krishnan" },
  });
  if (r.status !== 200) return fail(why(r));
  check(r.body.nudges?.length === 4, `4 nudges drafted (${r.s} s)`, `expected 4 nudges, got ${r.body.nudges?.length}`);
  check(
    r.body.output?.find((d) => d.id === "AP-107")?.action === "escalate",
    "AP-107 escalated after 2 nudges",
    "AP-107 should be escalated",
  );
  check(
    r.body.meta?.summarySource === "ai",
    "Claude polished the nudges and they passed the checks",
    "the nudges kept the built-in wording: Claude is off, the daily limit was reached, or a polish failed the checks",
    true,
  );
});

await step("5. Brief Builder", async () => {
  const r = await post("/api/agents/brief-builder", {
    notes: await sample("brief-builder/case-2-edge-messy-notes/intern_notes.txt"),
    today: "2026-12-16",
    settings: { accountLead: "Meera Krishnan" },
  });
  if (r.status === 503 && r.body?.notConfigured)
    return fail("Claude isn't set up on the server: add ANTHROPIC_API_KEY on Vercel, then redeploy");
  if (r.status !== 200) return fail(why(r));
  pass(`brief built by Claude (${r.s} s)`);
  const report = String(r.body.report);
  check(report.includes("Nila"), "client found: Nila Handlooms", "the client's name is missing");
  check(
    report.includes("CONFLICT"),
    "the two launch dates are shown as a conflict",
    "no CONFLICT shown for the launch dates",
  );
  check(
    report.includes("[MISSING: budget]"),
    "budget marked missing (it wasn't discussed)",
    "a budget appeared that the notes never gave",
  );
  if (Number(r.s) > 45) warn("it took over 45 seconds; runs give up at 55");
});

console.log(failed ? `\n${failed} check(s) failed.` : "\nEverything works.");
process.exit(failed ? 1 : 0);
