"use client";

import { useRef, useState, type FormEvent } from "react";
import { Field } from "@/components/ui/Field";
import { checkLead, LEAD_JOB_MAX, type LeadFieldErrors } from "@/lib/lead-rules";
import { proofActions, useProofStore } from "@/lib/proof-store";
import styles from "./LeadForm.module.css";

type Status = "idle" | "sending" | "success" | "error";

export function LeadForm({ agentNames }: { agentNames: Record<string, string> }) {
  const job = useProofStore((s) => s.job);
  const pickedRaw = useProofStore((s) => s.picked);
  const picked = pickedRaw.filter((id) => id in agentNames);
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<LeadFieldErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [sentTo, setSentTo] = useState("");
  const honeypot = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (status === "sending") return;
    const found = checkLead(email, job);
    setErrors(found);
    if (found.email || found.job) {
      document.getElementById(found.email ? "lead-email" : "lead-job")?.focus();
      return;
    }
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          jobDescription: job.trim(),
          pickedAgentIds: picked,
          company: honeypot.current?.value ?? "",
        }),
      });
      const data: { ok?: boolean; error?: string; fieldErrors?: LeadFieldErrors } = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setSentTo(email.trim());
        setStatus("success");
        proofActions.setJob("");
        requestAnimationFrame(() => successRef.current?.focus());
        return;
      }
      if (data.fieldErrors && (data.fieldErrors.email || data.fieldErrors.job)) setErrors(data.fieldErrors);
      setMessage(
        res.status === 429
          ? "Too many tries from this connection. Wait a few minutes and send it again."
          : (data.error ?? "Something went wrong on our side. Your details are still here: try again in a moment."),
      );
      setStatus("error");
      requestAnimationFrame(() => errorRef.current?.focus());
    } catch {
      setMessage("Couldn't reach us. Check your connection and try again. Your details are still here.");
      setStatus("error");
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  if (status === "success") {
    return (
      <div className={styles.success} role="status">
        <h3 ref={successRef} tabIndex={-1} className="tb-x">
          Got it. <span className={styles.yellow}>Thank you.</span>
        </h3>
        <p className={styles.successText}>
          We&apos;ll email <b>{sentTo}</b> within two working days to collect the finished job and how long it took your
          team. Sample or redacted files are fine.
        </p>
        <button
          type="button"
          className="btn btn-sm btn-ghost-light tb-btn"
          onClick={() => {
            setStatus("idle");
            setEmail("");
          }}
        >
          Send another job
        </button>
      </div>
    );
  }

  return (
    <form
      className={styles.form}
      onSubmit={onSubmit}
      noValidate
      aria-describedby={message ? "lead-message" : undefined}
    >
      <div className={styles.row}>
        <Field
          className={styles.email}
          id="lead-email"
          name="email"
          label="Work email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@company.in"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          required
        />
        <Field
          className={styles.job}
          id="lead-job"
          name="jobDescription"
          label="Which job should we redo?"
          type="text"
          autoComplete="off"
          placeholder="e.g. last month's client report"
          value={job}
          maxLength={LEAD_JOB_MAX}
          onChange={(e) => proofActions.setJob(e.target.value)}
          error={errors.job}
          required
        />
        <button
          type="submit"
          className={`btn btn-red tb-btn ${styles.submit}`}
          disabled={status === "sending"}
          aria-disabled={status === "sending"}
        >
          {status === "sending" ? (
            <>
              <span className={styles.spinner} aria-hidden="true" /> Sending…
            </>
          ) : (
            "Book my proof"
          )}
        </button>
      </div>

      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div className={styles.hp} aria-hidden="true">
        <label htmlFor="lead-company">Company (leave this empty)</label>
        <input ref={honeypot} id="lead-company" name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {picked.length > 0 && (
        <div className={styles.picked}>
          <p className="label" id="lead-picked-label">
            Agents on your proof list ({picked.length})
          </p>
          <ul className={styles.chips} aria-labelledby="lead-picked-label">
            {picked.map((id) => (
              <li key={id} className={styles.chip}>
                <span>{agentNames[id]}</span>
                <button
                  type="button"
                  aria-label={`Remove ${agentNames[id]}`}
                  onClick={() => proofActions.removePick(id)}
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {status === "error" && message && (
        <p id="lead-message" ref={errorRef} tabIndex={-1} className={styles.error} role="alert">
          {message}
        </p>
      )}

      <p className={styles.note}>We use your email only to reply about this proof.</p>
    </form>
  );
}
