import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";

type CoinProps = {
  /** Glow and text colour (a niche colour). Defaults to ice blue. */
  gc?: string;
  /** Diameter in px. Text is 42% of it, as in the design. */
  size?: number;
  /** Override the text size in px. */
  fontSize?: number;
  /** Give a label to make the coin meaningful to screen readers; otherwise it is decorative. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

/** Graphite coin with an engraved glow. Always dark, in both themes. */
export function Coin({ gc, size = 52, fontSize, label, className, style, children }: CoinProps) {
  const vars = {
    ...(gc ? { "--gc": gc } : null),
    "--size": `${size}px`,
    ...(fontSize ? { fontSize } : null),
    ...style,
  } as CSSProperties;
  return (
    <span
      className={cx("coin", className)}
      style={vars}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {children}
    </span>
  );
}
