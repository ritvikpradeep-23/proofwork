import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import styles from "./Header.module.css";

const NAV = [
  { href: "/#bench", label: "Agents" },
  { href: "/#proof", label: "Proof" },
  { href: "/#match", label: "Match" },
  { href: "/#how", label: "How" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function Header() {
  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.inner}`}>
        <Link href="/" className={`serif ${styles.mark}`} aria-label="Proofwork, home">
          Proofwork<span className={styles.dot}>.</span>
        </Link>
        <nav className={`navpill ${styles.nav}`} aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className={styles.actions}>
          <ThemeToggle />
          <Button href="/#claim" size="sm">
            Book a proof
          </Button>
        </div>
      </div>
    </header>
  );
}
