import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cx } from "./cx";

type HaloProps = { as?: ElementType } & ComponentPropsWithoutRef<"div">;

/** 1px gradient frame (ice → mint). Put a <Glass> inside. */
export function Halo({ as: Tag = "div", className, ...rest }: HaloProps) {
  return <Tag className={cx("halo", className)} {...rest} />;
}
