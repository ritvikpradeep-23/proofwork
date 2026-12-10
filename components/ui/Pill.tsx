import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";

type PillProps = {
  /** Colour of the status dot. */
  dot?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

/** Floating dark glass label with a status dot. Always dark, in both themes. */
export function Pill({ dot = "#9BE8C4", className, style, children }: PillProps) {
  return (
    <div className={cx("pill", className)} style={style}>
      <span className="dot" style={{ background: dot }} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
