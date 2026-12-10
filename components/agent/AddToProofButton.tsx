"use client";

import { proofActions, useProofStore } from "@/lib/proof-store";
import { cx } from "@/components/ui/cx";

type Props = {
  id: string;
  name: string;
  size?: "sm" | "lg";
  className?: string;
};

/** Toggle an agent on the proof list: the design's "Hire for a proof" / "Hired". */
export function AddToProofButton({ id, name, size = "sm", className }: Props) {
  const on = useProofStore((s) => s.picked.includes(id));
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cx("btn tb-btn", size === "sm" && "btn-sm", on && "btn-red", className)}
      onClick={() => proofActions.togglePick(id)}
    >
      {/* One inline run, so the spaces around the screen-reader text survive the flex layout. */}
      {on ? (
        <span>
          Hired<span className="sr-only"> for a proof: {name}</span>
        </span>
      ) : (
        <span>
          Hire<span className="sr-only"> {name}</span> for a proof
        </span>
      )}
    </button>
  );
}
