"use client";

import Link from "next/link";
import { useProofStore } from "@/lib/proof-store";

/** "3 agents on your proof list · Send them for a proof →", once something is on the list. */
export function ProofListLink() {
  const count = useProofStore((s) => s.picked.length);
  return (
    <p className="sm" role="status" style={{ minHeight: 21 }}>
      {count > 0 && (
        <>
          {count} {count === 1 ? "agent" : "agents"} on your proof list ·{" "}
          <Link href="/#claim" className="go" style={{ fontSize: 14 }}>
            Send them for a proof →
          </Link>
        </>
      )}
    </p>
  );
}
