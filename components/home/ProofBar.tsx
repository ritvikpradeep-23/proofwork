"use client";

import { Money } from "@/components/ui/Money";
import { inr } from "@/lib/format";
import { bundleNudge, proofListPrice } from "@/lib/pricing";
import { proofActions, useProofStore } from "@/lib/proof-store";
import styles from "./ProofBar.module.css";

/** Sticky black strip: agents picked, hours they should give back, and the monthly price. */
export function ProofBar({ hours }: { hours: Record<string, number> }) {
  const pickedRaw = useProofStore((s) => s.picked);
  const picked = pickedRaw.filter((id) => id in hours);
  const count = picked.length;
  const hrs = picked.reduce((t, id) => t + (hours[id] ?? 0), 0);
  const price = proofListPrice(count);
  const nudge = bundleNudge(count);
  const line = `${count} ${count === 1 ? "agent" : "agents"} picked`;

  return (
    <div className={styles.dock}>
      <p className="sr-only" role="status">
        {count > 0 ? `${line}, about ${hrs} hours back a week, ${inr(price)} a month after the proof.` : ""}
      </p>
      {count > 0 && (
        <div className={`on-dark ${styles.bar}`}>
          <p className={styles.text}>
            {line} · ~{hrs}h back a week · <Money inrValue={price} /> a month after the proof
            {nudge && (
              <span className={styles.nudge}>
                Add {nudge.more} more to make five: only <Money inrValue={nudge.extra} /> extra
              </span>
            )}
          </p>
          <div className={styles.actions}>
            <button type="button" className="btn btn-sm btn-ghost-light" onClick={() => proofActions.clearPicks()}>
              Clear
            </button>
            <a href="#claim" className="btn btn-sm btn-yellow tb-btn">
              Prove them!
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
