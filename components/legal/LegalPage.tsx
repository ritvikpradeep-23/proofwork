import type { ReactNode } from "react";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import styles from "./LegalPage.module.css";

/** Shell for the draft Privacy and Terms pages. The banner stays until real text replaces the draft. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="page">
      <div className="sky" aria-hidden="true" />
      <Header />
      <main id="main" className={`wrap ${styles.main}`}>
        <div className={styles.banner} role="note">
          <strong>Draft, replace before launch.</strong> This page is a placeholder written by the website build, not legal
          advice. Have it reviewed and fill in every [BRACKETED] gap.
        </div>
        <h1 className="serif h-section">{title}</h1>
        <div className={styles.body}>{children}</div>
      </main>
      <Footer />
    </div>
  );
}
