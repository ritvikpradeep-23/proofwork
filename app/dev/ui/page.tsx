import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button, Button2 } from "@/components/ui/Button";
import { Coin } from "@/components/ui/Coin";
import { Glass } from "@/components/ui/Glass";
import { Halo } from "@/components/ui/Halo";
import { Pill } from "@/components/ui/Pill";
import { Seal } from "@/components/ui/Seal";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { NICHE_COLOURS } from "@/lib/niche-colours";
import { DevInteractive } from "./DevInteractive";
import styles from "./dev.module.css";

export const metadata: Metadata = {
  title: "UI components",
  robots: { index: false, follow: false },
};

/** Component gallery. 404 in production builds unless SHOW_DEV_UI=1 was set at build time. */
export default function DevUiPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DEV_UI !== "1") notFound();

  return (
    <main id="main" className={styles.page}>
      <header className={styles.head}>
        <h1 className="serif h-section">
          Proofwork <em>components</em>
        </h1>
        <p className="sm">Each column forces one theme. The toggle switches the page around them.</p>
        <ThemeToggle />
      </header>
      <div className={styles.cols}>
        {(["dark", "light"] as const).map((t) => (
          <section key={t} className={`theme-${t} ${styles.col}`} aria-label={`${t} theme`}>
            <p className="eyebrow">{t} theme</p>

            <h2 className={styles.h2}>Type</h2>
            <p className="serif" style={{ fontSize: 48, lineHeight: 1 }}>
              Ready to start <em>this week.</em>
            </p>
            <p className="lead">Lead text in Manrope, the body face.</p>
            <p className="sm">Small muted text for notes and labels.</p>
            <p className="mono" style={{ fontSize: 12, textTransform: "uppercase", color: "var(--mu)" }}>
              Space Mono label · ~4h/wk
            </p>

            <h2 className={styles.h2}>Button · Button2</h2>
            <div className={styles.row}>
              <Button>Run the proof</Button>
              <Button2>Show all 60 agents</Button2>
              <Button size="sm" href="#top">
                Book a proof
              </Button>
              <Button disabled>Sending…</Button>
            </div>

            <h2 className={styles.h2}>Seg · Chip · Field</h2>
            <DevInteractive theme={t} />

            <h2 className={styles.h2}>Glass · Halo</h2>
            <div className={styles.row} style={{ alignItems: "stretch" }}>
              <Glass className={styles.box}>
                <p className="sm">Glass, still sheen</p>
              </Glass>
              <Halo>
                <Glass gloss className={styles.box}>
                  <p className="sm">Halo + gloss sweep</p>
                </Glass>
              </Halo>
              <Glass className={`lift ${styles.box}`}>
                <p className="sm">Glass + lift (hover me)</p>
              </Glass>
            </div>

            <h2 className={styles.h2}>Coin</h2>
            <div className={styles.row}>
              {Object.entries(NICHE_COLOURS).map(([id, gc]) => (
                <Coin key={id} gc={gc} size={52}>
                  {id.slice(0, 2).toUpperCase()}
                </Coin>
              ))}
            </div>
            <div className={styles.row}>
              <Coin size={104} gc="#E9A6C8">
                RR
              </Coin>
              <Coin size={76} gc="#9BE8C4">
                IR
              </Coin>
              <Coin size={56} fontSize={24}>
                1
              </Coin>
            </div>

            <h2 className={styles.h2}>Pill</h2>
            <div className={styles.pills}>
              <Pill style={{ left: 0, top: 0 }}>38 COD orders confirmed</Pill>
              <Pill dot="#A9C1FF" style={{ left: 0, top: 56, animationDelay: "-2s" }}>
                Weekly report drafted · <b>awaiting you</b>
              </Pill>
              <Pill dot="#F6C98B" style={{ left: 0, top: 112, animationDelay: "-4s" }}>
                3 approvals chased
              </Pill>
            </div>

            <h2 className={styles.h2}>Seal</h2>
            <div className={styles.seals}>
              <Seal ringId={`ring-${t}-l`} size={340} />
              <Seal ringId={`ring-${t}-s`} size={260} />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
