"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";

/** The stateful half of the gallery: chips and the field respond to input. */
export function DevInteractive() {
  const [chip, setChip] = useState("all");
  const [email, setEmail] = useState("");
  const invalid = email.length > 0 && !email.includes("@");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 420 }}>
      <div role="group" aria-label="Demo filter" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {[
          { id: "all", label: "All", count: 60 },
          { id: "ca", label: "CA firms", count: 5 },
          { id: "hr", label: "HR", count: 5 },
        ].map((c) => (
          <Chip key={c.id} className="tb-btn" pressed={chip === c.id} count={c.count} onClick={() => setChip(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>
      <Field
        id="dev-email"
        label="Work email"
        type="email"
        placeholder="you@company.in"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        hint="Type without an @ to see the error state."
        error={invalid ? "Enter an email address like you@company.in" : undefined}
      />
    </div>
  );
}
