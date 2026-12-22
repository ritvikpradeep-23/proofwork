"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./ReportRunnerTool.module.css";
import { ReportView } from "./ReportView";

type Ok = {
  ok: true;
  status: "draft" | "needs_input";
  report: string;
  needsHuman: string[];
  output: unknown;
  meta: { ms: number; summarySource: "ai" | "template"; agentVersion: string };
};
type Result = (Ok & { seconds: number }) | { ok: false; error: string };

const MAX_BYTES = 512_000;
const SAMPLE = { url: "/samples/approval-chaser/approvals.json", owner: "Priya Thomas" };

export function ApprovalChaserTool({ teamMinutes }: { teamMinutes: number }) {
  const uid = useId();
  const id = (s: string) => `${uid}-${s}`;
  const [log, setLog] = useState("");
  const [owner, setOwner] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [announce, setAnnounce] = useState("");
  const [copied, setCopied] = useState<"" | "report" | "json">("");
  const heading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);

  // Move focus to whatever just appeared, so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (!result) return;
    if (result.ok) heading.current?.focus();
    else errorBox.current?.focus();
  }, [result]);

  function showError(error: string) {
    setResult({ ok: false, error });
    setAnnounce(error);
  }

  async function loadSample() {
    try {
      const res = await fetch(SAMPLE.url);
      if (!res.ok) throw new Error(String(res.status));
      setLog(await res.text());
      setOwner(SAMPLE.owner);
      setResult(null);
      setAnnounce("Sample loaded: a made-up agency's approval log, as of Monday 23 November 2026 at 10 AM.");
    } catch {
      showError("Couldn't load the sample. Check your connection and try again.");
    }
  }

  async function pickFile(list: FileList | null) {
    const f = list?.[0];
    if (!f) return;
    if (!/\.json$/i.test(f.name) || f.size > MAX_BYTES)
      return showError(`${f.name.slice(0, 60)}: only a .json file under 512 KB.`);
    setLog(await f.text());
    setResult(null);
    setAnnounce(`${f.name.slice(0, 60)} loaded.`);
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!log.trim()) return showError("Add the approval log first, or load the sample.");
    if (log.length > MAX_BYTES) return showError("The approval log is larger than 512 KB.");

    setBusy(true);
    setResult(null);
    setAnnounce("Checking the approvals…");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30_000);
    const started = performance.now();
    try {
      const res = await fetch("/api/agents/approval-chaser", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ log, context: { owner } }),
        signal: ctl.signal,
      });
      const data = (await res.json().catch(() => null)) as Ok | { ok: false; error: string } | null;
      if (!data) return showError("Something went wrong on our side. Your log was not saved.");
      if (!data.ok) return showError(data.error);
      setResult({ ...data, seconds: (performance.now() - started) / 1000 });
      setAnnounce(
        data.status === "draft"
          ? "Draft ready to review."
          : `Draft ready. ${data.needsHuman.length} ${data.needsHuman.length === 1 ? "item needs" : "items need"} a human.`,
      );
    } catch {
      showError("Couldn't reach the agent. Check your connection and try again.");
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  async function copy(what: "report" | "json") {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(what === "report" ? result.report : JSON.stringify(result.output, null, 2));
      setCopied(what);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("");
    }
  }

  return (
    <div className={styles.grid}>
      <form className={`tb-clip ${styles.panel}`} onSubmit={run}>
        <p className={styles.step}>1 · Add the approval log</p>
        <div className={styles.samples}>
          <span className={styles.samplesLabel}>No log to hand? Try a made-up agency:</span>
          <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={loadSample}>
            Sample agency, Monday 10 AM
          </button>
        </div>

        <label className={styles.drop}>
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-describedby={id("file-hint")}
            onChange={(e) => pickFile(e.target.files)}
          />
          <strong>Choose a .json approval log</strong>
          <span id={id("file-hint")}>
            Clients, and each item&apos;s messages with time, channel and who wrote them. The sample shows the layout.
            Read once and thrown away, never stored.
          </span>
        </label>

        <div className="field-wrap">
          <label className="field-label" htmlFor={id("log")}>
            Or paste the log (JSON)
          </label>
          <textarea
            id={id("log")}
            className={`field ${styles.code}`}
            rows={8}
            value={log}
            onChange={(e) => setLog(e.target.value)}
            spellCheck={false}
            maxLength={MAX_BYTES}
          />
        </div>

        <p className={styles.step}>2 · Who signs off</p>
        <div className="field-wrap">
          <label className="field-label" htmlFor={id("owner")}>
            Who approves the nudges
          </label>
          <input
            id={id("owner")}
            className="field"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            maxLength={80}
            required
            autoComplete="name"
          />
        </div>

        <button className={`btn btn-red tb-btn ${styles.go}`} type="submit" disabled={busy} aria-busy={busy}>
          {busy ? "Checking the approvals…" : "Check the approvals"}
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
            Today&apos;s pending list and draft nudges appear here. Nothing goes to any client: a person reads and
            approves each nudge first.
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
                <dd>~{teamMinutes} minutes</dd>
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
            <ReportView text={result.report} headingRef={heading} />
            <p className={styles.source}>
              {result.meta.summarySource === "ai"
                ? "Replies the rules couldn't read were read by Claude; any approval it read is listed for you to confirm."
                : "Every reply was read by fixed rules."}{" "}
              Every decision is made in code. Approval Chaser v{result.meta.agentVersion}.
            </p>
            <div className={styles.copyRow}>
              <button type="button" className="btn btn-line btn-sm tb-btn" onClick={() => copy("report")}>
                {copied === "report" ? "Copied" : "Copy the draft"}
              </button>
              <button type="button" className="btn btn-line btn-sm tb-btn" onClick={() => copy("json")}>
                {copied === "json" ? "Copied" : "Copy the decisions (JSON)"}
              </button>
            </div>
            <span className="sr-only" aria-live="polite">
              {copied ? `${copied === "json" ? "Decisions" : "Draft"} copied` : ""}
            </span>
          </>
        )}
      </section>
    </div>
  );
}
