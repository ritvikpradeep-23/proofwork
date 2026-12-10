import { RaceCard } from "./RaceCard";
import styles from "./Hero.module.css";

const WORDS = ["reports", "invoices", "follow-ups", "COD calls"];

export function Hero({ agentCount }: { agentCount: number }) {
  return (
    <section id="top" className={`wrap ${styles.hero}`} aria-labelledby="hero-title">
      <div className={styles.copy}>
        <p className={`tb-mk ${styles.exclusive}`}>Exclusive!</p>
        <h1 id="hero-title" className={`tb-x ${styles.title}`}>
          <span className="sr-only">Stop doing reports, invoices, follow-ups and COD calls by hand.</span>
          <span aria-hidden="true">
            Stop doing
            <span className={`tb-words ${styles.words}`}>
              {/* The first word repeats at the end so the roll loops without a jump. */}
              <span>
                {[...WORDS, WORDS[0]].map((w, i) => (
                  <span key={i} className={styles.word}>
                    {w}
                  </span>
                ))}
              </span>
            </span>
            by hand.
          </span>
        </h1>
        <p className={styles.lead}>
          AI agents that each do one boring job. Before you pay a single rupee, we redo a job your team already
          finished. <mark>If it doesn&apos;t win, you walk.</mark>
        </p>
        <div className={styles.ctas}>
          <a href="#claim" className="btn tb-btn">
            Get my free proof
          </a>
          <a href="#wanted" className="btn btn-line tb-btn">
            See all {agentCount} agents
          </a>
        </div>
      </div>

      <div className={styles.cardCol}>
        <div className={`tb-dots ${styles.backdrop}`} aria-hidden="true" />
        <RaceCard />
      </div>
    </section>
  );
}
