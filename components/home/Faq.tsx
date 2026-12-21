import styles from "./Faq.module.css";

const FAQS = [
  {
    q: "Will it replace my staff?",
    a: "No. It takes the repetitive part of a job so your people get hours back. A person approves everything it does.",
  },
  { q: "Is the proof really free?", a: "Yes. Send one finished job; we send the proof report. No card, no contract." },
  {
    q: "What if it gets something wrong?",
    a: "Everything starts as a draft you approve, edit or reject, and every action is logged.",
  },
  {
    q: "Where does my data go?",
    a: "We take only what the job needs and use it for that job alone. It is stored [DATA REGION]. We ask before using it for anything else, delete it when you ask, and sign an NDA if you like.",
  },
  { q: "Can I cancel?", a: "Any month. Yearly plans are paid upfront with two months free." },
];

/** "You asked": native exclusive accordion (`<details name>`), keyboard accessible, no JavaScript. */
export function Faq() {
  return (
    <section id="asked" className={`wrap ${styles.section}`} aria-labelledby="asked-title">
      {/* Old links to #faq still land here. */}
      <span id="faq" aria-hidden="true" />
      <div className={styles.inner}>
        <h2 id="asked-title" className={`tb-x ${styles.title}`}>
          You asked
        </h2>
        {FAQS.map((f, i) => (
          <details key={f.q} name="faq" open={i === 0} className={styles.item}>
            <summary className={styles.q}>
              <span>{f.q}</span>
              <span className={styles.plus} aria-hidden="true">
                +
              </span>
            </summary>
            <p className={styles.a}>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export { FAQS };
