"use client";

import { useState } from "react";
import styles from "./ReportRunnerTool.module.css";
import { ReportView } from "./ReportView";
import type { useAgentRun } from "./useAgentRun";

/** The right-hand panel: waiting, working, an error, or the draft with its copy and download buttons. */
export function DraftPanel({
  id,
  run,
  teamTime,
  empty,
  working,
  source,
  csvName,
}: {
  id: string;
  run: ReturnType<typeof useAgentRun>;
  teamTime: string;
  empty: string;
  working: string;
  source: (r: { ai: boolean; dropped: number }) => string;
  /** The file name for the CSV button, when the agent returns one. */
  csvName?: string;
}) {
  const [copied, setCopied] = useState(false);
  const { busy, result, announce, heading, errorBox } = run;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function download(csv: string, name: string) {
    // The byte-order mark makes Excel read ₹ and Malayalam correctly.
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className={`tb-clip ${styles.out}`} aria-labelledby={id}>
      <h3 id={id} className={`tb-x ${styles.outTitle}`}>
        The draft
      </h3>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {!result && !busy && <p className={styles.empty}>{empty}</p>}
      {busy && (
        <>
          <p className={styles.empty}>{working}</p>
          <div className={styles.skeleton} aria-hidden="true" />
        </>
      )}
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
              <dd>{result.seconds < 1 ? "Under a second" : `${result.seconds.toFixed(0)} seconds`}</dd>
            </div>
            <div>
              <dt>By hand (estimate)</dt>
              <dd>{teamTime}</dd>
            </div>
            <div>
              <dt>Check</dt>
              <dd className={result.status === "draft" ? styles.ok : styles.warn}>
                {result.status === "draft"
                  ? "Ready to review"
                  : `${result.needsHuman.length} ${result.needsHuman.length === 1 ? "point needs" : "points need"} a human`}
              </dd>
            </div>
          </dl>
          <ReportView text={result.report} headingRef={heading} />
          <p className={styles.source}>
            {source({ ai: result.meta.summarySource === "ai", dropped: result.dropped?.length ?? 0 })} v
            {result.meta.agentVersion}.
          </p>
          <div className={styles.copyRow}>
            <button type="button" className="btn btn-line btn-sm tb-btn" onClick={() => copy(result.report)}>
              {copied ? "Copied" : "Copy the draft"}
            </button>
            {csvName && result.csv && (
              <button
                type="button"
                className="btn btn-line btn-sm tb-btn"
                onClick={() => download(result.csv!, csvName)}
              >
                Download as CSV
              </button>
            )}
          </div>
          <span className="sr-only" aria-live="polite">
            {copied ? "Draft copied" : ""}
          </span>
        </>
      )}
    </section>
  );
}
