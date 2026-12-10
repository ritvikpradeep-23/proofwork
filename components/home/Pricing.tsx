import { Button, Button2 } from "@/components/ui/Button";
import { inr } from "@/lib/format";
import { EXTRA_TASK_PRICE, PRICE_SINGLE, PRICE_TEAM, TEAM_SIZE, yearlyPerMonth, yearlyTotal } from "@/lib/pricing";
import styles from "./Pricing.module.css";

/**
 * Monthly / yearly switch with no JavaScript: two radio buttons, and CSS `:has()` shows the
 * matching prices. Native radios give keyboard support and screen-reader semantics for free.
 */
function Price({ monthly }: { monthly: number }) {
  return (
    <>
      <span className={styles.m}>{inr(monthly)}</span>
      <span className={styles.y}>{inr(yearlyPerMonth(monthly))}</span>
    </>
  );
}

function Bill({ monthly }: { monthly: number }) {
  return (
    <>
      <span className={styles.m}>Billed monthly, cancel anytime</span>
      <span className={styles.y}>{inr(yearlyTotal(monthly))} billed yearly</span>
    </>
  );
}

export function Pricing() {
  return (
    <section id="pricing" className={`wrap ${styles.section}`} aria-labelledby="pricing-title">
      <div className={styles.head}>
        <div>
          <p className="eyebrow">Pricing</p>
          <h2 id="pricing-title" className="serif h-section" style={{ marginTop: 10 }}>
            Less than an intern. <em>Never sleeps.</em>
          </h2>
        </div>
        <fieldset className={`seg ${styles.toggle}`}>
          <legend className="sr-only">Billing period</legend>
          <input type="radio" id="bill-m" name="billing" value="monthly" defaultChecked className="sr-only" />
          <label htmlFor="bill-m">Monthly</label>
          <input type="radio" id="bill-y" name="billing" value="yearly" className="sr-only" />
          <label htmlFor="bill-y">Yearly · 2 months free</label>
        </fieldset>
      </div>

      <div className={styles.cards}>
        <div className={`glass lift ${styles.card}`}>
          <h3 className={`mono ${styles.plan}`}>SINGLE AGENT</h3>
          <p className={`serif ${styles.price}`}>
            <Price monthly={PRICE_SINGLE} />
            <span className={styles.per}> /mo</span>
          </p>
          <p className="sm">
            <Bill monthly={PRICE_SINGLE} />
          </p>
          <ul className={styles.list}>
            <li>1 agent of your choice</li>
            <li>300 tasks a month</li>
            <li>Approvals in Slack or WhatsApp</li>
            <li>Set up for you</li>
          </ul>
          <Button2 href="#claim" className={styles.cta}>
            Start with a proof
          </Button2>
        </div>

        <div className={`halo ${styles.featured}`}>
          <div className={`glass gloss ${styles.card}`}>
            <div className={styles.planRow}>
              <h3 className={`mono ${styles.plan}`} style={{ color: "var(--ice)" }}>
                TEAM OF FIVE
              </h3>
              <span className={`mono ${styles.badge}`}>BEST VALUE</span>
            </div>
            <p className={`serif ${styles.price}`} style={{ color: "var(--hi)" }}>
              <Price monthly={PRICE_TEAM} />
              <span className={styles.per}> /mo</span>
            </p>
            <p className="sm">
              <Bill monthly={PRICE_TEAM} />
              {" · "}
              <span className={styles.m}>{inr(PRICE_TEAM / TEAM_SIZE)}</span>
              <span className={styles.y}>{inr(yearlyPerMonth(PRICE_TEAM) / TEAM_SIZE)}</span> per agent
            </p>
            <ul className={styles.list}>
              <li>Any 5 agents, swap monthly</li>
              <li>1,500 tasks shared</li>
              <li>Weekly time-saved report</li>
              <li>Priority WhatsApp support</li>
            </ul>
            <Button href="#claim" className={styles.cta}>
              Start with a proof
            </Button>
          </div>
        </div>

        <div className={`glass lift ${styles.card}`}>
          <h3 className={`mono ${styles.plan}`}>CUSTOM</h3>
          <p className={`serif ${styles.price}`}>Let&apos;s talk</p>
          <p className="sm">Scoped after a proof</p>
          <ul className={styles.list}>
            <li>An agent for your exact workflow</li>
            <li>Higher task volume</li>
            <li>Private mode when it launches</li>
            <li>NDA and data agreement</li>
          </ul>
          <Button2 href="#claim" className={styles.cta}>
            Talk to the founders
          </Button2>
        </div>
      </div>
      <p className="sm" style={{ marginTop: 18 }}>
        Proposed launch prices, before GST. Past your cap, extra tasks are ₹{EXTRA_TASK_PRICE} each, or the agent pauses.
      </p>
    </section>
  );
}
