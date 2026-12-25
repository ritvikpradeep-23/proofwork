"use client";

import { useEffect, useState } from "react";
import styles from "./ReportRunnerTool.module.css";

type Health = { ai: boolean; model: string | null };

/** "AI: on / off", asked of the server so it's right even when the page was built before a key was added. */
function AiState() {
  const [health, setHealth] = useState<Health | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    fetch("/api/health", { signal: ctl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Health>) : null))
      .then(setHealth)
      .catch(() => {});
    return () => ctl.abort();
  }, []);
  if (!health) return null;
  return (
    <>
      <span className={styles.aiState}>{health.ai ? `AI: on (${health.model})` : "AI: off"}</span>
      <span className={styles.aiNote}>
        {!health.ai
          ? "The agent still runs, on fixed rules and templates."
          : /gemini/i.test(health.model ?? "")
            ? "What the AI reads goes to Google. On Google's free plan it may be used to improve their products and read by people, so leave out anything confidential."
            : ""}
      </span>
    </>
  );
}

/** The three-step strip above an agent's form, with a button that runs it on made-up data. */
export function HowItWorks({
  give,
  does,
  get,
  busy,
  onSample,
}: {
  give: string;
  does: string;
  get: string;
  busy: boolean;
  onSample: () => void;
}) {
  return (
    <section className={styles.how} aria-label="How it works">
      <ol className={styles.howSteps}>
        <li>
          <strong>You give it…</strong> {give}
        </li>
        <li>
          <strong>It does…</strong> {does}
        </li>
        <li>
          <strong>You get…</strong> {get}
        </li>
      </ol>
      <div className={styles.howGo}>
        <button type="button" className="btn btn-red tb-btn" onClick={onSample} disabled={busy}>
          {busy ? "Running…" : "Try with sample"}
        </button>
        <AiState />
      </div>
    </section>
  );
}
