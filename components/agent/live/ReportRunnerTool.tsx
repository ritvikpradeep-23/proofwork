"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./ReportRunnerTool.module.css";

type Mode = "sales" | "leads";
type Form = {
  clientName: string;
  owner: string;
  mode: Mode;
  target: string;
  prevSpend: string;
  prevRevenue: string;
  prevPurchases: string;
  prevSessions: string;
  prevLeads: string;
  eventDate: string;
  eventNote: string;
};
type Ok = {
  ok: true;
  status: "draft" | "needs_input";
  report: string;
  needsHuman: string[];
  meta: { ms: number; summarySource: "ai" | "template"; agentVersion: string };
};
type Result = (Ok & { seconds: number }) | { ok: false; error: string };

const EMPTY: Form = {
  clientName: "",
  owner: "",
  mode: "sales",
  target: "",
  prevSpend: "",
  prevRevenue: "",
  prevPurchases: "",
  prevSessions: "",
  prevLeads: "",
  eventDate: "",
  eventNote: "",
};

/** Made-up sample data from the Proofwork test kit, served from public/samples/report-runner. */
const SAMPLES = {
  sales: {
    label: "Normal week (online sales)",
    dir: "case-1-normal-week",
    files: ["meta_ads_daily.csv", "google_ads_daily.csv", "ga4_daily.csv"],
    form: {
      ...EMPTY,
      clientName: "Vellam Organics",
      owner: "Rahul Menon",
      target: "3",
      prevSpend: "32761",
      prevRevenue: "187453",
      prevPurchases: "292",
      prevSessions: "13106",
    },
  },
  leads: {
    label: "Broken tracking (leads)",
    dir: "case-2-edge-broken-tracking",
    files: ["meta_ads_daily.csv", "google_ads_daily.csv", "ga4_daily.csv"],
    form: {
      ...EMPTY,
      clientName: "Kayal Interiors",
      owner: "Divya Nair",
      mode: "leads" as Mode,
      target: "200",
      eventDate: "2026-12-11",
      eventNote: "New website theme went live",
    },
  },
  month: {
    label: "Google Ads month, as downloaded",
    dir: "case-3-google-ads-month",
    files: ["google_ads_november.csv"],
    form: {
      ...EMPTY,
      clientName: "Vellam Organics",
      owner: "Rahul Menon",
      target: "3",
      prevSpend: "61000",
    },
  },
};
const MAX_FILES = 3;
const MAX_FILE = 1_000_000;

/** Blank → undefined; anything else must be a number (₹, commas and spaces allowed). */
function num(s: string): number | undefined | "bad" {
  const t = s.replace(/[₹,\s]/g, "");
  if (t === "") return undefined;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : "bad";
}

/** Renders the report's plain-text format (numbered lines, tables, a list) as React. No raw HTML. */
function ReportView({ text, headingRef }: { text: string; headingRef: React.Ref<HTMLHeadingElement> }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (l.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.startsWith("|")) {
        if (!/^\|[-| ]+\|$/.test(lines[i]!))
          rows.push(
            lines[i]!.slice(1, -1)
              .split("|")
              .map((c) => c.trim()),
          );
        i++;
      }
      i--;
      const [head = [], ...body] = rows;
      const label = head[0] === "Metric" ? "Metrics" : "Campaigns";
      blocks.push(
        // Wide tables scroll sideways; tabIndex lets keyboard users scroll them too.
        <div className={styles.tableWrap} key={i} tabIndex={0} role="region" aria-label={`${label} table`}>
          <table>
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, k) => (
                <tr key={k}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^\d\. /.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\d\. /.test(lines[i]!)) items.push(lines[i++]!.replace(/^\d\. /, ""));
      i--;
      blocks.push(
        <ol key={i} className={styles.summary}>
          {items.map((s, k) => (
            <li key={k}>{s}</li>
          ))}
        </ol>,
      );
    } else if (l.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i]!.startsWith("- ")) items.push(lines[i++]!.slice(2));
      i--;
      blocks.push(
        <ul key={i} className={styles.needs}>
          {items.map((s, k) => (
            <li key={k}>{s}</li>
          ))}
        </ul>,
      );
    } else if (l.startsWith("SUMMARY")) {
      blocks.push(
        <h3 key={i} ref={headingRef} tabIndex={-1} className={`tb-x ${styles.reportTitle}`}>
          {l.replace(/^SUMMARY - /, "")}
        </h3>,
      );
    } else if (l.startsWith("Needs a human:")) {
      blocks.push(
        <p key={i} className={styles.needsHead}>
          {l}
        </p>,
      );
    } else if (l.startsWith("Status:")) {
      blocks.push(
        <p key={i} className={styles.status}>
          {l}
        </p>,
      );
    } else if (l.trim()) blocks.push(<p key={i}>{l}</p>);
  }
  return <div className={styles.report}>{blocks}</div>;
}

export function ReportRunnerTool({ teamMinutes }: { teamMinutes: number }) {
  const uid = useId();
  const [form, setForm] = useState<Form>(EMPTY);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [announce, setAnnounce] = useState("");
  const [copied, setCopied] = useState(false);
  const reportHeading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);

  // Move focus to whatever just appeared, so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (!result) return;
    if (result.ok) reportHeading.current?.focus();
    else errorBox.current?.focus();
  }, [result]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const id = (k: string) => `${uid}-${k}`;

  function showError(error: string) {
    setResult({ ok: false, error });
    setAnnounce("");
  }

  function pickFiles(list: FileList | null) {
    const arr = Array.from(list ?? []);
    if (arr.length === 0) return;
    const bad = arr.find((f) => !/\.csv$/i.test(f.name) || f.size > MAX_FILE);
    if (bad) return showError(`${bad.name.slice(0, 60)}: only .csv files under 1 MB.`);
    if (arr.length > MAX_FILES) return showError("Pick at most 3 files: Meta Ads, Google Ads and GA4.");
    setResult(null);
    setFiles(arr);
  }

  async function loadSample(key: keyof typeof SAMPLES) {
    const s = SAMPLES[key];
    try {
      const loaded = await Promise.all(
        s.files.map(async (name) => {
          const res = await fetch(`/samples/report-runner/${s.dir}/${name}`);
          if (!res.ok) throw new Error(String(res.status));
          return new File([await res.blob()], name, { type: "text/csv" });
        }),
      );
      setForm(s.form);
      setFiles(loaded);
      setResult(null);
      setAnnounce(
        `Sample loaded: ${s.label}. ${s.files.length === 1 ? "One file" : `${s.files.length} files`} and the form are filled in.`,
      );
    } catch {
      showError("Couldn't load the sample files. Check your connection and try again.");
    }
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!files.length) return showError("Add your CSV exports first, or load a sample.");
    const values = {
      target: num(form.target),
      spend: num(form.prevSpend),
      revenue: num(form.prevRevenue),
      purchases: num(form.prevPurchases),
      sessions: num(form.prevSessions),
      leads: num(form.prevLeads),
    };
    if (Object.values(values).includes("bad")) return showError("Targets and last period's totals must be numbers.");
    const v = values as Record<keyof typeof values, number | undefined>;
    const sales = form.mode === "sales";
    const context = {
      clientName: form.clientName,
      owner: form.owner,
      mode: form.mode,
      ...(sales ? { targetRoas: v.target } : { targetCpl: v.target }),
      prev: sales
        ? { spend: v.spend, revenue: v.revenue, purchases: v.purchases, sessions: v.sessions }
        : { spend: v.spend, leads: v.leads, sessions: v.sessions },
      events: form.eventDate && form.eventNote.trim() ? [{ date: form.eventDate, note: form.eventNote }] : [],
    };
    const body = new FormData();
    files.forEach((f) => body.append("files", f));
    body.append("context", JSON.stringify(context));

    setBusy(true);
    setResult(null);
    setAnnounce("Building the report…");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 35_000);
    const started = performance.now();
    try {
      const res = await fetch("/api/agents/report-runner", { method: "POST", body, signal: ctl.signal });
      const data = (await res.json().catch(() => null)) as Ok | { ok: false; error: string } | null;
      if (!data) return showError("Something went wrong on our side. Your files were not saved.");
      if (!data.ok) return showError(data.error);
      // What the visitor waited, upload included: the honest number for the race.
      setResult({ ...data, seconds: (performance.now() - started) / 1000 });
      setAnnounce(
        data.status === "draft"
          ? "Draft report ready to review."
          : `Draft report ready. ${data.needsHuman.length} ${data.needsHuman.length === 1 ? "item needs" : "items need"} a human.`,
      );
    } catch {
      showError("Couldn't reach the agent. Check your connection and try again.");
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  async function copy() {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(result.report);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const sales = form.mode === "sales";
  const hours = Math.round((teamMinutes / 60) * 10) / 10;

  return (
    <div className={styles.grid}>
      <form className={`tb-clip ${styles.panel}`} onSubmit={run}>
        <p className={styles.step}>1 · Add the exports</p>
        <div className={styles.samples}>
          <span className={styles.samplesLabel}>No exports to hand? Try made-up sample data:</span>
          <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={() => loadSample("sales")}>
            {SAMPLES.sales.label}
          </button>
          <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={() => loadSample("leads")}>
            {SAMPLES.leads.label}
          </button>
          <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={() => loadSample("month")}>
            {SAMPLES.month.label}
          </button>
        </div>

        <label
          className={styles.drop}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pickFiles(e.dataTransfer.files);
          }}
        >
          <input
            type="file"
            accept=".csv,text/csv"
            multiple
            className="sr-only"
            aria-describedby={id("drop-hint")}
            onChange={(e) => pickFiles(e.target.files)}
          />
          <strong>{files.length ? files.map((f) => f.name).join(", ") : "Choose or drop CSV exports"}</strong>
          <span id={id("drop-hint")}>
            Meta Ads and Google Ads with a daily breakdown, plus GA4 if you have it. One week, or up to a month. Up to 3
            files, 1 MB each. Files are read once and thrown away, never stored.
          </span>
        </label>

        <p className={styles.step}>2 · About the client</p>
        <div className={styles.row}>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("client")}>
              Client name
            </label>
            <input
              id={id("client")}
              className="field"
              value={form.clientName}
              onChange={set("clientName")}
              maxLength={80}
              required
              autoComplete="off"
            />
          </div>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("owner")}>
              Who approves it
            </label>
            <input
              id={id("owner")}
              className="field"
              value={form.owner}
              onChange={set("owner")}
              maxLength={60}
              required
              autoComplete="name"
            />
          </div>
        </div>
        <div className={styles.row}>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("mode")}>
              Client goal
            </label>
            <select id={id("mode")} className="field" value={form.mode} onChange={set("mode")}>
              <option value="sales">Online sales (ROAS)</option>
              <option value="leads">Leads (cost per lead)</option>
            </select>
          </div>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("target")}>
              {sales ? "Target ROAS, e.g. 3" : "Target cost per lead, ₹"} (optional)
            </label>
            <input
              id={id("target")}
              className="field"
              inputMode="decimal"
              value={form.target}
              onChange={set("target")}
            />
          </div>
        </div>

        <details className={styles.more}>
          <summary>Last period&apos;s totals, for the comparison (optional)</summary>
          <div className={styles.row}>
            <div className="field-wrap">
              <label className="field-label" htmlFor={id("ps")}>
                Ad spend, ₹
              </label>
              <input
                id={id("ps")}
                className="field"
                inputMode="numeric"
                value={form.prevSpend}
                onChange={set("prevSpend")}
              />
            </div>
            {sales ? (
              <>
                <div className="field-wrap">
                  <label className="field-label" htmlFor={id("pr")}>
                    GA4 revenue, ₹
                  </label>
                  <input
                    id={id("pr")}
                    className="field"
                    inputMode="numeric"
                    value={form.prevRevenue}
                    onChange={set("prevRevenue")}
                  />
                </div>
                <div className="field-wrap">
                  <label className="field-label" htmlFor={id("pp")}>
                    GA4 purchases
                  </label>
                  <input
                    id={id("pp")}
                    className="field"
                    inputMode="numeric"
                    value={form.prevPurchases}
                    onChange={set("prevPurchases")}
                  />
                </div>
              </>
            ) : (
              <div className="field-wrap">
                <label className="field-label" htmlFor={id("pl")}>
                  Leads
                </label>
                <input
                  id={id("pl")}
                  className="field"
                  inputMode="numeric"
                  value={form.prevLeads}
                  onChange={set("prevLeads")}
                />
              </div>
            )}
            <div className="field-wrap">
              <label className="field-label" htmlFor={id("pse")}>
                GA4 sessions
              </label>
              <input
                id={id("pse")}
                className="field"
                inputMode="numeric"
                value={form.prevSessions}
                onChange={set("prevSessions")}
              />
            </div>
          </div>
        </details>
        <details className={styles.more}>
          <summary>Anything that changed in this period? (optional)</summary>
          <div className={styles.row}>
            <div className="field-wrap">
              <label className="field-label" htmlFor={id("ed")}>
                Date
              </label>
              <input id={id("ed")} className="field" type="date" value={form.eventDate} onChange={set("eventDate")} />
            </div>
            <div className="field-wrap">
              <label className="field-label" htmlFor={id("en")}>
                What happened
              </label>
              <input
                id={id("en")}
                className="field"
                value={form.eventNote}
                onChange={set("eventNote")}
                maxLength={140}
                placeholder="e.g. new website theme went live"
              />
            </div>
          </div>
        </details>

        <button className={`btn btn-red tb-btn ${styles.go}`} type="submit" disabled={busy} aria-busy={busy}>
          {busy ? "Building the report…" : "Build the report"}
        </button>
      </form>

      <section className={`tb-clip ${styles.out}`} aria-labelledby={id("out-title")}>
        <h3 id={id("out-title")} className={`tb-x ${styles.outTitle}`}>
          The draft
        </h3>
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
        {!result && !busy && (
          <p className={styles.empty}>
            Your draft report appears here. Nothing goes to the client: a person reads and approves it first.
          </p>
        )}
        {busy && <div className={styles.skeleton} aria-hidden="true" />}
        {result && !result.ok && (
          <p ref={errorBox} tabIndex={-1} role="alert" className={styles.error}>
            {result.error}
          </p>
        )}
        {result?.ok && (
          <>
            <dl className={styles.race}>
              <div>
                <dt>Agent</dt>
                <dd>{result.seconds < 1 ? "Under 1 second" : `${result.seconds.toFixed(1)} seconds`}</dd>
              </div>
              <div>
                <dt>By hand (estimate)</dt>
                <dd>~{hours} hours</dd>
              </div>
              <div>
                <dt>Check</dt>
                <dd className={result.status === "draft" ? styles.ok : styles.warn}>
                  {result.status === "draft"
                    ? "Ready to review"
                    : `${result.needsHuman.length} ${result.needsHuman.length === 1 ? "item needs" : "items need"} a human`}
                </dd>
              </div>
            </dl>
            <ReportView text={result.report} headingRef={reportHeading} />
            <p className={styles.source}>
              {result.meta.summarySource === "ai"
                ? "Summary worded by Claude, then checked line by line against the computed numbers."
                : "Summary from the built-in template."}{" "}
              Every number is calculated in code. Report Runner v{result.meta.agentVersion}.
            </p>
            <button type="button" className="btn btn-line btn-sm tb-btn" onClick={copy}>
              {copied ? "Copied" : "Copy the report"}
            </button>
            <span className="sr-only" aria-live="polite">
              {copied ? "Report copied" : ""}
            </span>
          </>
        )}
      </section>
    </div>
  );
}
