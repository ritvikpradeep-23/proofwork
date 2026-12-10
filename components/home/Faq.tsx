import styles from "./Faq.module.css";

const FAQS = [
  {
    q: "What exactly is an agent?",
    a: "Software that does one repeated job, like building a weekly report or confirming COD orders. It reads from your tools, drafts the work with an AI model, and waits for your approval before anything goes out.",
  },
  {
    q: "Is the proof really free?",
    a: "Yes. Send one finished job and how long it took. We rerun it and send the proof report. No card, no contract.",
  },
  {
    q: "Will it replace my staff?",
    a: "No. It takes the repetitive part of a job so your people get hours back. A person still approves everything.",
  },
  {
    q: "What if it gets something wrong?",
    a: "Everything starts as a draft you approve, edit or reject, and every action is logged.",
  },
  {
    q: "Where does my data go?",
    a: "Agents run on our cloud servers with a hosted AI model. We keep only what the job needs and delete it on request. A private mode that runs on your own computer is planned.",
  },
  { q: "Can I cancel?", a: "Any month. Yearly plans are paid upfront with two months free." },
];

/** Native exclusive accordion (`<details name>`): keyboard accessible, no JavaScript. */
export function Faq() {
  return (
    <section id="faq" className={`wrap ${styles.section}`} aria-labelledby="faq-title">
      <div>
        <p className="eyebrow">Questions</p>
        <h2 id="faq-title" className="serif h-section" style={{ marginTop: 10 }}>
          Before you <em>ask.</em>
        </h2>
      </div>
      <div className={styles.list}>
        {FAQS.map((f, i) => (
          <details key={f.q} name="faq" open={i === 0} className={styles.item}>
            <summary className={`row ${styles.q}`}>
              <span>{f.q}</span>
              <span className={`serif ${styles.icon}`} aria-hidden="true" />
            </summary>
            <p className={`sm ${styles.a}`}>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export { FAQS };
