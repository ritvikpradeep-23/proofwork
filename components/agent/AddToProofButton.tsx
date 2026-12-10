"use client";

import { proofActions, useProofStore } from "@/lib/proof-store";
import { cx } from "@/components/ui/cx";
import styles from "./AddToProofButton.module.css";

type Props = {
  id: string;
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
};

/** Toggle an agent on the proof list. Same look as the design's "Add to proof" / "Added ✓". */
export function AddToProofButton({ id, name, size = "sm", className }: Props) {
  const on = useProofStore((s) => s.picked.includes(id));
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cx(styles.btn, styles[size], on && styles.on, className)}
      onClick={() => proofActions.togglePick(id)}
    >
      {on ? (
        <>
          Added<span className="sr-only"> to proof list: {name}</span> <span aria-hidden="true">✓</span>
        </>
      ) : (
        <>
          Add<span className="sr-only"> {name}</span> to proof
        </>
      )}
    </button>
  );
}
