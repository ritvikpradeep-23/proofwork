import type { CSSProperties, Ref } from "react";
import { cx } from "./cx";

type SealProps = {
  href?: string;
  /** Diameter in px, or any CSS length. Defaults to the stage's --seal value. */
  size?: number | string;
  /** Unique per page: the ring text's <textPath> points at it. */
  ringId?: string;
  caption?: string;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLAnchorElement>;
};

/**
 * The Proofwork seal: graphite medallion, specular highlight, rotating sweep and ring text,
 * engraved check and "Proven". Forced dark (`theme-dark`) so its text keeps contrast in light theme.
 */
export function Seal({
  href = "#proof",
  size,
  ringId = "seal-ring",
  caption = "Report Runner · 4h 00m → 9m",
  className,
  style,
  ref,
}: SealProps) {
  const sizeVar = size === undefined ? undefined : typeof size === "number" ? `${size}px` : size;
  return (
    <a
      ref={ref}
      href={href}
      className={cx("seal theme-dark", className)}
      style={{ ...(sizeVar ? ({ "--seal": sizeVar } as CSSProperties) : null), ...style }}
      aria-label="See how a proof works"
    >
      <span className="sweep" aria-hidden="true" />
      <span className="spec" aria-hidden="true" />
      <svg className="ringtxt" viewBox="0 0 440 440" aria-hidden="true">
        <defs>
          <path id={ringId} d="M220,220 m-178,0 a178,178 0 1,1 356,0 a178,178 0 1,1 -356,0" />
        </defs>
        <text className="ringtxt-text">
          <textPath href={`#${ringId}`}>
            PROVEN ON YOUR OWN WORK · BEFORE YOU PAY · PROVEN ON YOUR OWN WORK · BEFORE YOU PAY ·
          </textPath>
        </text>
      </svg>
      <span className="seal-face" aria-hidden="true">
        <svg className="seal-check" viewBox="0 0 120 96">
          <path d="M14 52l30 30L106 14" fill="none" stroke="#141720" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 50l30 30L106 12" fill="none" stroke="rgba(220,230,255,.22)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="serif eng seal-word">Proven</span>
        <span className="mono seal-caption">{caption}</span>
        <span className="seal-cta">See how proofs work →</span>
      </span>
    </a>
  );
}
