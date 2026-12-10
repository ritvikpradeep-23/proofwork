import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cx } from "./cx";

type GlassProps = {
  as?: ElementType;
  /** Run the slow gloss sweep. Keep it for a few hero-level panels (PLAN.md D3). */
  gloss?: boolean;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<"div">, "className" | "children">;

/** Dark graphite (or white, in light theme) glass panel with a sheen. */
export function Glass({ as: Tag = "div", gloss, className, children, ...rest }: GlassProps) {
  return (
    <Tag className={cx("glass", gloss && "gloss", className)} {...rest}>
      {children}
    </Tag>
  );
}
