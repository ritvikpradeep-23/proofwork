"use client";

import { useEffect, useRef, useState } from "react";
import { Seg } from "@/components/ui/Seg";
import { clock, inr } from "@/lib/format";
import { PRICE_SINGLE } from "@/lib/pricing";
import styles from "./ProofRace.module.css";

/** Sample jobs from the design. All numbers are examples, and labelled as such. */
const JOBS = [
  { label: "Client report", agent: "Report Runner", team: 240, bot: 9, runs: 4, note: "GA4 + Meta Ads" },
  { label: "COD confirmations", agent: "COD Confirmer", team: 120, bot: 6, runs: 22, note: "Shopify + WhatsApp" },
  { label: "Chasing approvals", agent: "Approval Chaser", team: 95, bot: 4, runs: 8, note: "Gmail + WhatsApp" },
] as const;

const OPTIONS = JOBS.map((j, i) => ({ value: i, label: j.label }));

/** Length of the race: the design's 0.014 progress every 40 ms. */
const RACE_MS = 2860;

export function ProofRace() {
  const [jobIndex, setJobIndex] = useState(0);
  const [prog, setProg] = useState(0);
  const [rate, setRate] = useState(500);
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const job = JOBS[jobIndex] ?? JOBS[0];
  const done = prog >= 1;
  const agentP = Math.min(1, prog / (job.bot / job.team));
  const hrsMonth = ((job.team - job.bot) / 60) * job.runs;
  const value = hrsMonth * rate;
  const multiple = value / PRICE_SINGLE;

  function pick(i: number) {
    cancelAnimationFrame(raf.current);
    setJobIndex(i);
    setProg(0);
  }

  function run() {
    cancelAnimationFrame(raf.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProg(1);
      return;
    }
    setProg(0);
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / RACE_MS);
      setProg(p);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  const verdict =
    value > PRICE_SINGLE
      ? `About ${multiple.toFixed(1)}× what the agent costs. Example numbers.`
      : "At this rate the agent costs more than it saves. Pick a bigger job.";

  return (
    <section id="proof" className={`wrap ${styles.section}`} aria-labelledby="proof-title">
      <div className={styles.grid}>
        <div className={styles.copy}>
          <div>
            <p className="eyebrow">The proof</p>
            <h2 id="proof-title" className="serif h-section" style={{ marginTop: 10 }}>
              Your last job. <em>Done again,</em> by an agent.
            </h2>
            <p className="lead" style={{ marginTop: 14 }}>
              Pick a job and run it. A real proof uses your files and your team&apos;s real time.
            </p>
          </div>
          <Seg options={OPTIONS} value={jobIndex} onChange={pick} label="Sample jobs" idPrefix="proof-jobs" />
          <label className={styles.rate}>
            <span className={styles.rateLabel}>
              Your team&apos;s cost per hour · <span className="serif">{inr(rate)}</span>
            </span>
            <input
              type="range"
              min={200}
              max={2000}
              step={50}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              aria-valuetext={`${inr(rate)} per hour`}
              className={styles.slider}
            />
            <span className={styles.ends} aria-hidden="true">
              <span>₹200</span>
              <span>₹2,000</span>
            </span>
          </label>
        </div>

        <div className="halo">
          <div
            id="proof-jobs-panel"
            role="tabpanel"
            aria-labelledby={`proof-jobs-opt-${jobIndex}`}
            className={`glass gloss ${styles.panel}`}
          >
            <div className={styles.panelHead}>
              <span className="mono">{job.agent} · example</span>
              <span className={`mono ${done ? styles.noteHidden : ""}`}>{job.note}</span>
            </div>

            <div>
              <div className={styles.barHead}>
                <span>Your team, last time</span>
                <span className={`serif ${styles.clock}`}>{clock(prog * job.team)}</span>
              </div>
              <div className="track">
                <div className="bar" style={{ width: `${(prog * 100).toFixed(1)}%`, background: "var(--mu2)" }} />
              </div>
            </div>

            <div>
              <div className={styles.barHead}>
                <span>The agent</span>
                <span className={`serif ${styles.clock}`} style={{ color: "var(--hi)" }}>
                  {clock(Math.min(prog * job.team, job.bot))}
                </span>
              </div>
              <div className="track">
                <div className={`bar ${styles.agentBar}`} style={{ width: `${(agentP * 100).toFixed(1)}%` }} />
              </div>
            </div>

            <dl className={styles.stats}>
              <div>
                <dt className="sm">Hours back / month</dt>
                <dd className={`serif ${styles.stat}`}>{hrsMonth.toFixed(1)}</dd>
              </div>
              <div>
                <dt className="sm">Time value</dt>
                <dd className={`serif ${styles.stat}`}>{inr(value)}</dd>
              </div>
              <div>
                <dt className="sm">Agent costs</dt>
                <dd className={`serif ${styles.stat}`}>{inr(PRICE_SINGLE)}</dd>
              </div>
            </dl>

            <div className={styles.foot}>
              <button type="button" className="btn" onClick={run} disabled={prog > 0 && !done}>
                {done ? "Run it again" : prog > 0 ? "Running…" : "Run the proof"}
              </button>
              <p className="sm" style={{ maxWidth: 260 }}>
                {verdict}
              </p>
            </div>

            {done && (
              <div className={`theme-dark pop ${styles.stamp}`} aria-hidden="true">
                PROVEN
                <br />
                <span>{clock(job.team - job.bot)} saved</span>
              </div>
            )}
          </div>
        </div>
      </div>
      <p className="sr-only" role="status">
        {done
          ? `Example proof finished. Team ${clock(job.team)}, agent ${clock(job.bot)}, ${clock(job.team - job.bot)} saved per run.`
          : ""}
      </p>
    </section>
  );
}
