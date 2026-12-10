"use client";

import { useRef, type KeyboardEvent } from "react";
import { cx } from "./cx";

export type SegOption<V extends string | number> = { value: V; label: string };

type SegProps<V extends string | number> = {
  options: readonly SegOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Accessible name for the group, e.g. "Sample jobs". */
  label: string;
  /**
   * "tabs": role=tablist, each button controls `${idPrefix}-panel` (the proof jobs).
   * "radio": role=radiogroup (a single choice that isn't a tab panel).
   */
  mode?: "tabs" | "radio";
  idPrefix: string;
  className?: string;
};

/**
 * Segmented control (`.seg`). Roving tabindex: Tab enters on the selected option,
 * arrow keys / Home / End move and select, as the ARIA tabs and radio patterns expect.
 */
export function Seg<V extends string | number>({
  options,
  value,
  onChange,
  label,
  mode = "tabs",
  idPrefix,
  className,
}: SegProps<V>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  function onKeyDown(e: KeyboardEvent) {
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (current + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (current - 1 + options.length) % options.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const opt = options[next];
    if (!opt) return;
    onChange(opt.value);
    refs.current[next]?.focus();
  }

  const tabs = mode === "tabs";
  return (
    <div role={tabs ? "tablist" : "radiogroup"} aria-label={label} className={cx("seg", className)} onKeyDown={onKeyDown}>
      {options.map((o, i) => {
        const on = i === current;
        return (
          <button
            key={String(o.value)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            id={`${idPrefix}-opt-${i}`}
            role={tabs ? "tab" : "radio"}
            aria-selected={tabs ? on : undefined}
            aria-checked={tabs ? undefined : on}
            aria-controls={tabs ? `${idPrefix}-panel` : undefined}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
