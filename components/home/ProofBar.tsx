"use client";

import { inr } from "@/lib/format";
import { proofListPrice } from "@/lib/pricing";
import { proofActions, useProofStore } from "@/lib/proof-store";
import styles from "./ProofBar.module.css";

/** Sticky pill: what's on the proof list, the hours it should give back and what it would cost. */
export function ProofBar({ hours }: { hours: Record<string, number> }) {
  const pickedRaw = useProofStore((s) => s.picked);
  const picked = pickedRaw.filter((id) => id in hours);
  const count = picked.length;
  const hrs = picked.reduce((t, id) => t + (hours[id] ?? 0), 0);
  const line = `${count} ${count === 1 ? "agent" : "agents"} on your proof list`;

  return (
    <div className={styles.dock}>
      <p className="sr-only" role="status">
        {count > 0 ? `${line}, about ${hrs} hours back a week, ${inr(proofListPrice(count))} a month after the proof.` : ""}
      </p>
      {count > 0 && (
        <div className={`glass ${styles.bar}`}>
          <p className={styles.text}>
            <b>{line}</b>{" "}
            <span className={styles.meta}>
              · ~{hrs} h back a week · {inr(proofListPrice(count))}/mo after the proof
            </span>
          </p>
          <div className={styles.actions}>
            <button type="button" className="btn2" onClick={() => proofActions.clearPicks()}>
              Clear
            </button>
            <a href="#claim" className="btn">
              Prove these on my work
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
