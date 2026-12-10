"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Seg } from "@/components/ui/Seg";

const JOBS = [
  { value: 0, label: "Client report" },
  { value: 1, label: "COD confirmations" },
  { value: 2, label: "Chasing approvals" },
] as const;

/** The stateful half of the gallery: seg, chips and fields respond to input. */
export function DevInteractive({ theme }: { theme: string }) {
  const [job, setJob] = useState<number>(0);
  const [billing, setBilling] = useState<"m" | "y">("m");
  const [chip, setChip] = useState("all");
  const [email, setEmail] = useState("");
  const invalid = email.length > 0 && !email.includes("@");

  return (
    <div className="dev-stack">
      <div className="dev-row">
        <Seg options={JOBS} value={job} onChange={setJob} label="Sample jobs" idPrefix={`dev-${theme}-jobs`} />
        <div id={`dev-${theme}-jobs-panel`} role="tabpanel" aria-labelledby={`dev-${theme}-jobs-opt-${job}`} className="sm">
          Tab panel for “{JOBS[job]?.label}”
        </div>
      </div>
      <Seg
        mode="radio"
        options={[
          { value: "m", label: "Monthly" },
          { value: "y", label: "Yearly · 2 months free" },
        ]}
        value={billing}
        onChange={setBilling}
        label="Billing period"
        idPrefix={`dev-${theme}-bill`}
      />
      <div className="dev-row">
        {[
          { id: "all", label: "All", count: 60 },
          { id: "ca", label: "CA firms", count: 5 },
          { id: "hr", label: "HR", count: 5 },
        ].map((c) => (
          <Chip key={c.id} pressed={chip === c.id} count={c.count} onClick={() => setChip(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>
      <Field
        id={`dev-${theme}-email`}
        label="Work email"
        type="email"
        placeholder="you@company.in"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        hint="Type without an @ to see the error state."
        error={invalid ? "Enter an email address like you@company.in" : undefined}
      />
      <Field id={`dev-${theme}-search`} label="Search agents" type="search" placeholder="Invoices, WhatsApp, reviews…" />
    </div>
  );
}
