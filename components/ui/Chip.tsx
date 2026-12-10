import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "./cx";

type ChipProps = {
  pressed?: boolean;
  count?: number;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<"button">, "children">;

/** Filter chip. A toggle button: `aria-pressed` carries the on state. */
export function Chip({ pressed = false, count, className, children, ...rest }: ChipProps) {
  return (
    <button type="button" aria-pressed={pressed} className={cx("chip", className)} {...rest}>
      {children}
      {count !== undefined && <span className="chip-count">{count}</span>}
    </button>
  );
}
