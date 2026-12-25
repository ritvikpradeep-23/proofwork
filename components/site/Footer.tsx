import Link from "next/link";
import { CONTACT_EMAIL, MASTHEAD } from "@/lib/site";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={`wrap ${styles.footer}`}>
      <p>{MASTHEAD}. · Printed in Thrissur, Kerala</p>
      <p className={styles.links}>
        <Link href="/privacy">Privacy</Link>
        <span aria-hidden="true">·</span>
        <Link href="/terms">Terms</Link>
        <span aria-hidden="true">·</span>
        <a href={`mailto:${CONTACT_EMAIL}`} className={styles.email}>{CONTACT_EMAIL}</a>
      </p>
    </footer>
  );
}
