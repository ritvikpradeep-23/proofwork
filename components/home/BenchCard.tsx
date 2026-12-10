"use client";

import type { ReactNode } from "react";
import { proofActions } from "@/lib/proof-store";

/** Selects the agent in the catalogue; the link's own #agents jump does the scrolling. */
export function BenchCard({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <a href="#agents" className={className} onClick={() => proofActions.select(id, true)}>
      {children}
    </a>
  );
}
