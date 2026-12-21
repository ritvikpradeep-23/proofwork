"use client";

import { useEffect, useRef, useState } from "react";
import { clock } from "@/lib/format";
import styles from "./RaceCard.module.css";

/** Sample jobs from the design. Example numbers, labelled as such on the card. */
const JOBS = [
  { label: "Client report", what: "client report", agent: "Report Runner", team: 240, bot: 9 },
  { label: "COD confirmations", what: "COD confirmations", agent: "COD Confirmer", team: 120, bot: 6 },
  { label: "Approvals", what: "approvals", agent: "Approval Chaser", team: 95, bot: 4 },
] as const;

/** The team's bar fills in this long; the agent's is scaled to its share of the time. */
const TEAM_S = 1.6;

/**
 * "Caught on camera": the team's time against the agent's, as two bars. The bars, the red
 * ring and the "saved!" stamp are CSS transitions, so reduced motion simply shows the end state.
 */
export function RaceCard() {
  const [jobIndex, setJobIndex] = useState(0);
  const [ran, setRan] = useState(false);
  const [status, setStatus] = useState("");
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const job = JOBS[jobIndex] ?? JOBS[0];
  const agentS = Math.max(0.35, TEAM_S * (job.bot / job.team) * 3);
  const saved = clock(job.team - job.bot);

  function clearTimers() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }

  function pick(i: number) {
    clearTimers();
    setJobIndex(i);
    setRan(false);
    setStatus("");
  }

  function run() {
    clearTimers();
    setRan(false);
    setStatus("");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A beat at zero first, so "Again!" visibly restarts the bars.
    timers.current.push(window.setTimeout(() => setRan(true), 60));
    timers.current.push(
      window.setTimeout(
        () => setStatus(`Example: the team took ${clock(job.team)}, the agent ${clock(job.bot)}. ${saved} saved.`),
        reduce ? 80 : TEAM_S * 1000 + 100,
      ),
    );
  }

  return (
    <div className={`tb-clip ${styles.card}`} style={{ "--rot": "-2deg" } as React.CSSProperties}>
      <h2 className={`tb-x ${styles.title}`}>Caught on camera:</h2>
      <p className={styles.sub}>An agent redoes the {job.what} while the team watches</p>

      <div className={styles.jobs} role="group" aria-label="Sample job">
        {JOBS.map((j, i) => (
          <button
            key={j.label}
            type="button"
            className="chip chip-white tb-btn"
            aria-pressed={i === jobIndex}
            onClick={() => pick(i)}
          >
            {j.label}
          </button>
        ))}
      </div>

      <div className={styles.bars}>
        <div>
          <div className={styles.barHead}>
            <span>The team</span>
            <span>{clock(job.team)}</span>
          </div>
          <div className={styles.track}>
            <div
              className={`${styles.bar} ${styles.team}`}
              style={{ transform: `scaleX(${ran ? 1 : 0})`, transitionDuration: ran ? `${TEAM_S}s` : "0s" }}
            />
          </div>
        </div>
        <div>
          <div className={styles.barHead}>
            <span>{job.agent}</span>
            <span className={styles.agentTime}>
              {clock(job.bot)}
              <svg width="110" height="56" viewBox="0 0 110 56" className={styles.ring} aria-hidden="true">
                <ellipse
                  cx="55"
                  cy="28"
                  rx="50"
                  ry="22"
                  fill="none"
                  stroke="#FF3B1F"
                  strokeWidth="3.5"
                  pathLength={100}
                  strokeDasharray="100"
                  transform="rotate(-6 55 28)"
                  className={styles.ringPath}
                  style={{ strokeDashoffset: ran ? 0 : 100, transitionDelay: ran ? ".5s" : "0s" }}
                />
              </svg>
            </span>
          </div>
          <div className={styles.track}>
            <div
              className={`${styles.bar} ${styles.agent}`}
              style={{ transform: `scaleX(${ran ? 1 : 0})`, transitionDuration: ran ? `${agentS.toFixed(2)}s` : "0s" }}
            />
          </div>
        </div>
      </div>

      <div className={styles.foot}>
        <button type="button" className={`btn btn-red btn-sm tb-btn ${styles.run}`} onClick={run}>
          {ran ? "Again!" : "Roll the tape"}
        </button>
        <span
          className={`tb-mk ${styles.saved}`}
          aria-hidden="true"
          style={{ opacity: ran ? 1 : 0, transform: `rotate(-4deg) scale(${ran ? 1 : 0.6})` }}
        >
          {saved} saved!
        </span>
      </div>
      <p className={styles.note}>Example numbers. Your proof uses your team&apos;s real time.</p>
      <p className="sr-only" role="status">
        {status}
      </p>
    </div>
  );
}
