"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { goToClaim } from "@/lib/go-to-claim";
import { proofActions } from "@/lib/proof-store";
import styles from "./HeroJobForm.module.css";

/** "Prove it": copies the job into the lead form, scrolls there and focuses the email field. */
export function HeroJobForm() {
  const [job, setJob] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (job.trim()) proofActions.setJob(job.trim());
    goToClaim();
  }

  return (
    <form
      className={`rise ${styles.form}`}
      style={{ "--d": ".24s" } as CSSProperties}
      action="#claim"
      onSubmit={onSubmit}
    >
      <label htmlFor="hero-job" className="sr-only">
        A job your team did last week
      </label>
      <input
        id="hero-job"
        name="job"
        value={job}
        onChange={(e) => setJob(e.target.value)}
        placeholder="e.g. last Friday's client report"
        autoComplete="off"
        maxLength={1000}
        className={styles.input}
      />
      <button type="submit" className="btn">
        Prove it
      </button>
    </form>
  );
}
