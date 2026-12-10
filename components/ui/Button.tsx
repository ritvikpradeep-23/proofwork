import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "./cx";

type Common = {
  /** "sm" = the header size: 44px tall, 15px text. */
  size?: "md" | "sm";
  className?: string;
  children: ReactNode;
};

type AsLink = Common & { href: string } & Omit<ComponentPropsWithoutRef<"a">, "className" | "children" | "href">;
type AsButton = Common & { href?: undefined } & Omit<ComponentPropsWithoutRef<"button">, "className" | "children">;

export type ButtonProps = AsLink | AsButton;

function render(base: string, { size = "md", className, children, ...rest }: ButtonProps) {
  const cls = cx(base, size === "sm" && `${base}-sm`, className);
  if ("href" in rest && typeof rest.href === "string") {
    const { href, ...a } = rest as { href: string } & ComponentPropsWithoutRef<"a">;
    // In-page anchors and external links are plain <a>; site routes use next/link.
    if (href.startsWith("/") && !href.startsWith("//")) {
      return (
        <Link href={href} className={cls} {...a}>
          {children}
        </Link>
      );
    }
    return (
      <a href={href} className={cls} {...a}>
        {children}
      </a>
    );
  }
  const { type = "button", ...b } = rest as ComponentPropsWithoutRef<"button">;
  return (
    <button type={type} className={cls} {...b}>
      {children}
    </button>
  );
}

/** Primary glossy pill (`.btn`). Renders a link when given `href`. */
export function Button(props: ButtonProps) {
  return render("btn", props);
}

/** Secondary graphite pill (`.btn2`). Renders a link when given `href`. */
export function Button2(props: ButtonProps) {
  return render("btn2", props);
}
