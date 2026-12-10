import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/site";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`wrap ${styles.inner}`}>
        <span className={`serif ${styles.mark}`}>
          Proofwork<span className={styles.dot}>.</span>
        </span>
        <p className={`mono ${styles.meta}`}>
          <span>Made in Thrissur, Kerala</span>
          <span aria-hidden="true">·</span>
          <Link href="/privacy">Privacy</Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms">Terms</Link>
          <span aria-hidden="true">·</span>
          <span>{CONTACT_EMAIL}</span>
        </p>
      </div>
    </footer>
  );
}
