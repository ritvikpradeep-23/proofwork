import { FX_INR_PER_USD, inr, usd } from "@/lib/format";
import { EXTRA_TASK_PRICE, FX_TEXT, PRICE_SINGLE, PRICE_TEAM, TEAM_SIZE, yearlyPerMonth } from "@/lib/pricing";
import styles from "./Pricing.module.css";

/**
 * "Price check". Monthly / yearly and ₹ / $ switches with no JavaScript: two radio groups,
 * and CSS `:has()` shows the matching figures. Native radios give keyboard support and
 * screen-reader semantics for free. The currency choice also reaches the picked bar.
 */
function Money({ inrValue }: { inrValue: number }) {
  return (
    <>
      <span className="cur-inr">{inr(inrValue)}</span>
      <span className="cur-usd">{usd(inrValue)}</span>
    </>
  );
}

/** Monthly figure, or the yearly plan's per-month figure. */
function Price({ monthly, per = 1 }: { monthly: number; per?: number }) {
  return (
    <>
      <span className={styles.m}>
        <Money inrValue={monthly / per} />
      </span>
      <span className={styles.y}>
        <Money inrValue={yearlyPerMonth(monthly) / per} />
      </span>
    </>
  );
}

type Pack = { name: string; agents: string[] };

export function Pricing({ packs }: { packs: Pack[] }) {
  const saveMonthly = TEAM_SIZE * PRICE_SINGLE - PRICE_TEAM;
  return (
    <section id="price" className={`wrap ${styles.section}`} aria-labelledby="price-title">
      {/* Old links to #pricing still land here. */}
      <span id="pricing" aria-hidden="true" />
      <div className="sec-head">
        <h2 id="price-title" className="tb-x h-sec">
          Price check
        </h2>
        <div className={styles.switches}>
          <fieldset className={styles.seg}>
            <legend className="sr-only">Billing period</legend>
            <input type="radio" id="bill-m" name="billing" value="monthly" defaultChecked className="sr-only" />
            <label htmlFor="bill-m">Monthly</label>
            <input type="radio" id="bill-y" name="billing" value="yearly" className="sr-only" />
            <label htmlFor="bill-y">Yearly</label>
          </fieldset>
          <fieldset className={styles.seg}>
            <legend className="sr-only">Currency</legend>
            <input type="radio" id="cur-inr" name="currency" value="inr" defaultChecked className="sr-only" />
            <label htmlFor="cur-inr">₹ INR</label>
            <input type="radio" id="cur-usd" name="currency" value="usd" className="sr-only" />
            <label htmlFor="cur-usd">$ USD</label>
          </fieldset>
        </div>
      </div>

      <div className={styles.cards}>
        <div className={`tb-clip ${styles.card}`} style={{ "--rot": "-1deg" } as React.CSSProperties}>
          <h3 className={`tb-x ${styles.plan}`}>One agent</h3>
          <p className={`tb-x ${styles.price}`}>
            <Price monthly={PRICE_SINGLE} />
          </p>
          <p className={styles.per}>
            a month · <span className={styles.m}>Billed monthly, cancel any month</span>
            <span className={styles.y}>Billed yearly, 2 months free</span>
          </p>
          <ul className={styles.list}>
            <li>1 agent · 300 tasks</li>
            <li>Approvals on WhatsApp or Slack</li>
            <li>Set up for you</li>
          </ul>
        </div>

        <div
          className={`tb-clip on-dark ${styles.card} ${styles.featured}`}
          style={{ "--rot": "1.2deg" } as React.CSSProperties}
        >
          <p className={`tb-mk ${styles.badge}`}>
            Save{" "}
            <span>
              <Price monthly={saveMonthly} />
            </span>
          </p>
          <h3 className={`tb-x ${styles.plan}`}>Gang of five</h3>
          <p className={`tb-x ${styles.price}`}>
            <Price monthly={PRICE_TEAM} />
          </p>
          <p className={styles.per}>
            a month · <Price monthly={PRICE_TEAM} per={TEAM_SIZE} /> each
          </p>
          <ul className={styles.list}>
            <li>Any 5 agents, swap monthly</li>
            <li>1,500 tasks shared</li>
            <li>Weekly time-saved report</li>
          </ul>
        </div>

        <div className={`tb-clip ${styles.card}`} style={{ "--rot": "-0.6deg" } as React.CSSProperties}>
          <h3 className={`tb-x ${styles.plan}`}>Made to order</h3>
          <p className={`tb-x ${styles.price}`}>Ask us</p>
          <p className={styles.per}>scoped after a proof</p>
          <ul className={styles.list}>
            <li>Built for your workflow</li>
            <li>Higher volume</li>
            <li>NDA and data agreement</li>
          </ul>
        </div>
      </div>

      <ul className={styles.packs} aria-label="Ready-made teams of five">
        {packs.map((p) => (
          <li key={p.name} className={`tb-dots ${styles.pack}`}>
            <h3 className={`tb-x ${styles.packName}`}>
              {p.name} · <Price monthly={PRICE_TEAM} />
            </h3>
            <p className={styles.packList}>{p.agents.join(" · ")}</p>
          </li>
        ))}
      </ul>

      <p className={styles.foot}>
        Proposed launch prices, before GST. {FX_TEXT}. Extra tasks <span className="cur-inr">₹{EXTRA_TASK_PRICE}</span>
        <span className="cur-usd">${(EXTRA_TASK_PRICE / FX_INR_PER_USD).toFixed(2)}</span> each, or the agent pauses.
        Refer a business: you both get a month free.
      </p>
    </section>
  );
}
