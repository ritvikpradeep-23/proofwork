"use client";

import Link from "next/link";
import { useProofStore } from "@/lib/proof-store";

/** "3 agents picked · Prove them!", once something is on the proof list. */
export function ProofListLink() {
  const count = useProofStore((s) => s.picked.length);
  return (
    <p role="status" style={{ minHeight: 24, fontWeight: 800, fontSize: 14, textTransform: "uppercase" }}>
      {count > 0 && (
        <>
          {count} {count === 1 ? "agent" : "agents"} picked ·{" "}
          <Link href="/#claim" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>
            Prove them!
          </Link>
        </>
      )}
    </p>
  );
}
