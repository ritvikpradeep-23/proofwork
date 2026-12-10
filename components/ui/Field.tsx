import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

type FieldProps = {
  id: string;
  label: string;
  /** Short helper text under the field. */
  hint?: string;
  /** Validation message; marks the field invalid and is announced with it. */
  error?: string;
  /** Hide the label visually (it stays for screen readers). */
  hideLabel?: boolean;
  className?: string;
} & Omit<ComponentPropsWithoutRef<"input">, "id" | "className">;

/** Labelled text input (`.field`) with hint and error wired up via aria-describedby. */
export function Field({ id, label, hint, error, hideLabel, className, ...input }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cx("field-wrap", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "field-label"}>
        {label}
      </label>
      <input
        id={id}
        className="field"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
