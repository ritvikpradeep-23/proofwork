"use client";

/**
 * "Your rules": the form for an agent's settings, drawn from the agent's own settings spec.
 * Saved in this browser only (localStorage) until accounts exist. The agent validates every
 * value again on the server, and guardrails are never settings, so nothing here can switch
 * them off.
 */
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import type { SettingField } from "@/lib/live-agents/types";
import styles from "./ReportRunnerTool.module.css";

export type Settings = Record<string, unknown>;

const storageKey = (agentId: string) => `pw:settings:${agentId}`;
const CHANGED = "pw:settings-changed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function readSaved(agentId: string): string | null {
  try {
    return localStorage.getItem(storageKey(agentId));
  } catch {
    return null; // storage blocked: the defaults stand
  }
}

/**
 * Settings for one agent, starting from the defaults and remembered in this browser. Read
 * through useSyncExternalStore, so the server render (defaults) and the browser agree, and
 * other tabs pick up a change.
 */
export function useSavedSettings(agentId: string, defaults: Settings) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readSaved(agentId),
    () => null,
  );
  const settings = useMemo<Settings>(() => {
    if (!raw) return defaults;
    try {
      const saved = JSON.parse(raw) as unknown;
      return saved && typeof saved === "object" && !Array.isArray(saved) ? { ...defaults, ...saved } : defaults;
    } catch {
      return defaults; // corrupt: the defaults stand
    }
  }, [raw, defaults]);
  const [unsaved, setUnsaved] = useState<Settings | null>(null);
  const save = (next: Settings) => {
    try {
      localStorage.setItem(storageKey(agentId), JSON.stringify(next));
      setUnsaved(null);
      window.dispatchEvent(new Event(CHANGED));
    } catch {
      setUnsaved(next); // storage blocked: keep the change for this visit only
    }
  };
  return [unsaved ?? settings, save] as const;
}

export function SettingsPanel({
  fields,
  value,
  onChange,
  defaults,
  note,
}: {
  fields: SettingField[];
  value: Settings;
  onChange: (s: Settings) => void;
  defaults: Settings;
  note?: string;
}) {
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  const hint = (f: SettingField) =>
    f.help ? (
      <span id={id(`${f.key}-help`)} className="field-hint">
        {f.help}
      </span>
    ) : null;
  const describedBy = (f: SettingField) => (f.help ? id(`${f.key}-help`) : undefined);

  return (
    <details className={`${styles.more} ${styles.rules}`}>
      <summary>Your rules (change how this agent works)</summary>
      <p className={styles.rulesNote}>
        Saved in this browser only. {note ?? ""} Safety rules (drafts only, nothing made up) always stay on.
      </p>
      <div className={styles.row}>
        {fields.map((f) => {
          const v = value[f.key];
          if (f.kind === "number")
            return (
              <div className="field-wrap" key={f.key}>
                <label className="field-label" htmlFor={id(f.key)}>
                  {f.label}
                </label>
                <input
                  id={id(f.key)}
                  className="field"
                  type="number"
                  inputMode="numeric"
                  min={f.min}
                  max={f.max}
                  step={f.step ?? 1}
                  value={typeof v === "number" && Number.isFinite(v) ? v : ""}
                  aria-describedby={describedBy(f)}
                  onChange={(e) => set(f.key, e.target.value === "" ? null : Number(e.target.value))}
                  onBlur={(e) => {
                    const n = Number(e.target.value);
                    set(
                      f.key,
                      e.target.value === "" || !Number.isFinite(n)
                        ? defaults[f.key]
                        : Math.min(f.max, Math.max(f.min, Math.round(n))),
                    );
                  }}
                />
                {hint(f)}
              </div>
            );
          if (f.kind === "text")
            return (
              <div className={`field-wrap ${styles.wide}`} key={f.key}>
                <label className="field-label" htmlFor={id(f.key)}>
                  {f.label}
                </label>
                <input
                  id={id(f.key)}
                  className="field"
                  value={typeof v === "string" ? v : ""}
                  maxLength={f.maxLength}
                  aria-describedby={describedBy(f)}
                  onChange={(e) => set(f.key, e.target.value)}
                />
                {hint(f)}
              </div>
            );
          if (f.kind === "choice")
            return (
              <div className="field-wrap" key={f.key}>
                <label className="field-label" htmlFor={id(f.key)}>
                  {f.label}
                </label>
                <select
                  id={id(f.key)}
                  className="field"
                  value={String(v ?? "")}
                  aria-describedby={describedBy(f)}
                  onChange={(e) => set(f.key, e.target.value)}
                >
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {hint(f)}
              </div>
            );
          if (f.kind === "toggle")
            return (
              <div className={`field-wrap ${styles.wide}`} key={f.key}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={Boolean(v)}
                    aria-describedby={describedBy(f)}
                    onChange={(e) => set(f.key, e.target.checked)}
                  />
                  {f.label}
                </label>
                {hint(f)}
              </div>
            );
          const arr = Array.isArray(v) ? (v as string[]) : [];
          return (
            <fieldset key={f.key} className={`${styles.wide} ${styles.multi}`} aria-describedby={describedBy(f)}>
              <legend className="field-label">{f.label}</legend>
              {f.options.map((o) => (
                <label key={o.value} className={styles.check}>
                  <input
                    type="checkbox"
                    checked={arr.includes(o.value)}
                    onChange={(e) =>
                      set(
                        f.key,
                        // Keep the template's own order, whatever order boxes are ticked in.
                        f.options
                          .map((x) => x.value)
                          .filter((x) => (x === o.value ? e.target.checked : arr.includes(x))),
                      )
                    }
                  />
                  {o.label}
                </label>
              ))}
              {hint(f)}
            </fieldset>
          );
        })}
      </div>
      <button
        type="button"
        className="btn btn-line btn-sm tb-btn"
        onClick={() =>
          // Reset the rules shown here, except names the person typed; leave every other setting alone.
          onChange({
            ...value,
            ...Object.fromEntries(fields.filter((f) => f.kind !== "text").map((f) => [f.key, defaults[f.key]])),
          })
        }
      >
        Reset to the defaults
      </button>
    </details>
  );
}
