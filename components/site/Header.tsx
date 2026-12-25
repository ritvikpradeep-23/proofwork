import Link from "next/link";
import { MASTHEAD } from "@/lib/site";
import styles from "./Header.module.css";

const NAV = [
  { href: "/#match", label: "Find yours" },
  { href: "/#deals", label: "Package deals" },
  { href: "/#wanted", label: "Help wanted" },
  { href: "/#price", label: "Price check" },
  { href: "/#asked", label: "You asked" },
];

const TICKER = [
  "Exclusive: 60 agents",
  "Free proof inside",
  "No proof, no pay",
  "From ₹2,499 a month",
  "Approval on every action",
  "Made in Kerala",
  "Cancel any month",
  "Five for ₹9,999",
];

/** Red masthead and the black news ticker under it. No client JS: the ticker is a CSS marquee. */
export function Header() {
  return (
    <header>
      <div className={styles.bar}>
        <div className={`wrap ${styles.inner}`}>
          <Link href="/" className={`tb-x ${styles.mark}`} aria-label={`${MASTHEAD}, home`}>
            {MASTHEAD}.
          </Link>
          <p className={styles.tag}>
            The Sunday busywork buster
            <br />
            <span>60 AI agents · free proof inside · Thrissur</span>
          </p>
          <nav className={styles.nav} aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={styles.link}>
                {n.label}
              </Link>
            ))}
            <Link href="/#claim" className={`tb-btn ${styles.cta}`}>
              Get a free proof
            </Link>
          </nav>
        </div>
      </div>
      <div className={styles.ticker}>
        {/* Read once by screen readers; the second copy only makes the loop seamless. */}
        <p className="sr-only">{TICKER.join(". ")}.</p>
        <div className={`tb-strip ${styles.strip}`} aria-hidden="true">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className={styles.item}>
              ★ {t}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}
