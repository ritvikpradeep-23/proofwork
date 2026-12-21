import { RaceCard } from "./RaceCard";
import styles from "./Hero.module.css";

/**
 * The rolling words, with each one's width in em at the headline's font (measured in Archivo at 62% width,
 * plus a little slack). A word wider than the line shrinks to fit it instead of wrapping out of view.
 */
const WORDS = [
  { text: "reports", em: 3.5 },
  { text: "invoices", em: 3.55 },
  { text: "follow-ups", em: 4.75 },
  { text: "COD confirmations", em: 7.95 },
];
const TEXTS = WORDS.map((w) => w.text);
const SENTENCE = `Stop doing ${TEXTS.slice(0, -1).join(", ")} and ${TEXTS.at(-1)} by hand.`;

export function Hero({ agentCount }: { agentCount: number }) {
  return (
    <section id="top" className={`wrap ${styles.hero}`} aria-labelledby="hero-title">
      <div className={styles.copy}>
        <p className={`tb-mk ${styles.exclusive}`}>Exclusive!</p>
        <h1 id="hero-title" className={`tb-x ${styles.title}`}>
          <span className="sr-only">{SENTENCE}</span>
          <span aria-hidden="true">
            Stop doing
            <span className={`tb-words ${styles.words}`}>
              {/* The first word repeats at the end so the roll loops without a jump. */}
              <span>
                {WORDS.concat(WORDS.slice(0, 1)).map((w, i) => (
                  <span key={i} className={styles.word}>
                    <span className={styles.fit} style={{ "--em": w.em } as React.CSSProperties}>
                      {w.text}
                    </span>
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
