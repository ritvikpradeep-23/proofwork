import { Coin } from "@/components/ui/Coin";
import styles from "./HowItWorks.module.css";

const STEPS = [
  {
    title: "You send one finished job",
    body: "Last month's report, 100 old reviews, a pile of invoices. Sample or redacted data is fine, under NDA if you want.",
  },
  { title: "We rerun it with an agent", body: "Same input, your template. We time it and keep every output." },
  {
    title: "You get a one-page proof",
    body: "Your team's time and output next to the agent's, with the cost of each. You judge the quality.",
  },
  {
    title: "Pilot for 7 days, then decide",
    body: "It works on live jobs with your approval on every action. Keep it monthly only if it earns its place.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className={`wrap ${styles.section}`} aria-labelledby="how-title">
      <div>
        <p className="eyebrow">How it works</p>
        <h2 id="how-title" className="serif h-section" style={{ marginTop: 10 }}>
          From finished job <em>to new hire</em> in a week.
        </h2>
        <p className="lead" style={{ marginTop: 14 }}>
          No sign-up, no setup on your side, no card until the agent has earned it.
        </p>
      </div>
      <div className={styles.steps}>
        <div className="spine" aria-hidden="true" />
        <ol className={styles.list}>
        {STEPS.map((s, i) => (
          <li key={s.title} className={styles.step}>
            <Coin size={56} fontSize={24} gc={i === STEPS.length - 1 ? "#9BE8C4" : undefined} style={{ position: "absolute", left: -72, top: -4 }}>
              {i + 1}
            </Coin>
            <h3 className={styles.title}>{s.title}</h3>
            <p className={`sm ${styles.body}`}>{s.body}</p>
          </li>
        ))}
        </ol>
      </div>
    </section>
  );
}
