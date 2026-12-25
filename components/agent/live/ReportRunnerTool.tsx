"use client";

import { useEffect, useId, useRef, useState } from "react";
import { readUploads, UploadError } from "@/lib/live-agents/uploads";
import { FileDrop } from "./FileDrop";
import { HowItWorks } from "./HowItWorks";
import styles from "./ReportRunnerTool.module.css";
import { ReportView } from "./ReportView";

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
const UPLOADS = { extensions: [".csv"], maxFiles: 3, maxFileBytes: 1_000_000, maxTotalBytes: 2_500_000 };

/** Blank → undefined; anything else must be a number (₹, commas and spaces allowed). */
function num(s: string): number | undefined | "bad" {
  const t = s.replace(/[₹,\s]/g, "");
  if (t === "") return undefined;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : "bad";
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

  async function pickFiles(list: File[]) {
    try {
      const read = await readUploads(list, UPLOADS);
      setResult(null);
      setFiles(read.map((f) => new File([f.text], f.name, { type: "text/csv" })));
      setAnnounce(`${read.map((f) => f.name).join(", ")} loaded.`);
    } catch (e) {
      showError(e instanceof UploadError ? e.message : "Those files couldn't be read, so try adding them again.");
    }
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
      return { form: s.form, files: loaded };
    } catch {
      showError("The sample files didn't load, so check your connection and try again.");
    }
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length) return showError("There are no files yet, so add your CSV exports or press Try with sample.");
    await execute(form, files);
  }

  async function trySample() {
    if (busy) return;
    const s = await loadSample("sales");
    if (s) await execute(s.form, s.files);
  }

  async function execute(form: Form, files: File[]) {
    if (busy) return;
    const values = {
      target: num(form.target),
      spend: num(form.prevSpend),
      revenue: num(form.prevRevenue),
      purchases: num(form.prevPurchases),
      sessions: num(form.prevSessions),
      leads: num(form.prevLeads),
    };
    if (Object.values(values).includes("bad")) return showError("A target or one of last period's totals isn't a number, so use digits only, like 45000.");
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
      if (!data) return showError("Something went wrong on our side and your files weren't saved, so try again in a minute.");
      if (!data.ok) return showError(data.error);
      // What the visitor waited, upload included: the honest number for the race.
      setResult({ ...data, seconds: (performance.now() - started) / 1000 });
      setAnnounce(
        data.status === "draft"
          ? "Draft report ready to review."
          : `Draft report ready. ${data.needsHuman.length} ${data.needsHuman.length === 1 ? "item needs" : "items need"} a human.`,
      );
    } catch {
      showError("The agent didn't answer, so check your connection and try again.");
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
    <>
      <HowItWorks
        give="this period's Meta Ads, Google Ads and GA4 exports, as CSV files or a .zip."
        does="the sums in code, compares them with last period, and spots broken tracking and wasted spend."
        get="a client report with a 5-line summary and tables, as a draft for you to approve."
        busy={busy}
        onSample={trySample}
      />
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

          <FileDrop
            extensions={UPLOADS.extensions}
            multiple
            title={files.length ? files.map((f) => f.name).join(", ") : "Choose or drop CSV exports"}
            hintId={id("drop-hint")}
            hint="Meta Ads and Google Ads with a daily breakdown, plus GA4 if you have it, or a .zip of them. One week, or up to a month. Up to 3 files, 1 MB each. Files are read once and thrown away, never stored."
            onFiles={pickFiles}
          />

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
                  ? "Summary worded by the AI, then checked line by line against the computed numbers."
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
    </>
  );
}
