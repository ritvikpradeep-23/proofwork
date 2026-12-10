"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { Coin } from "@/components/ui/Coin";
import { initials } from "@/lib/format";
import { goToClaim } from "@/lib/go-to-claim";
import { SUGGESTIONS, matchAgents, type MatchAgent, type MatchResult } from "@/lib/match";
import { nicheColour } from "@/lib/niche-colours";
import { proofActions } from "@/lib/proof-store";
import styles from "./Matcher.module.css";

type Niche = { id: string; name: string; short: string };
type Step = "team" | "task" | "result";

const OTHER: Niche = { id: "other", name: "Something else", short: "Other" };
/** Pause before the next question appears, so it reads like a reply. Skipped under reduced motion. */
const THINK_MS = 450;

/**
 * "Find your agent": two questions (team type, then what eats their week in their own
 * words), then the agents that match. Matching runs in the browser (lib/match.ts);
 * nothing leaves the page until the visitor sends the lead form.
 */
export function Matcher({ agents, niches }: { agents: MatchAgent[]; niches: Niche[] }) {
  const [step, setStep] = useState<Step>("team");
  const [niche, setNiche] = useState<Niche | null>(null);
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [results, setResults] = useState<MatchResult[]>([]);
  const [thinking, setThinking] = useState(false);
  const [status, setStatus] = useState("");

  const firstQ = useRef<HTMLParagraphElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const focusNext = useRef<"input" | "answer" | null>(null);

  const short = new Map(niches.map((n) => [n.id, n.short]));

  // Move focus once the new step has rendered.
  useEffect(() => {
    if (thinking || !focusNext.current) return;
    const target = focusNext.current === "input" ? input.current : answer.current;
    focusNext.current = null;
    target?.focus({ preventScroll: false });
  }, [step, thinking]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function after(fn: () => void) {
    window.clearTimeout(timer.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fn();
      return;
    }
    setThinking(true);
    timer.current = window.setTimeout(() => {
      setThinking(false);
      fn();
    }, THINK_MS);
  }

  function pickTeam(n: Niche) {
    setNiche(n);
    setStep("task");
    focusNext.current = "input";
    after(() => setStatus(`${n.name}. Next question: what takes your team the most time?`));
  }

  function ask(value: string) {
    const q = value.trim();
    if (!q) {
      input.current?.focus();
      return;
    }
    const found = matchAgents(agents, q, { niche: niche && niche.id !== OTHER.id ? niche.id : null });
    setAsked(q);
    setResults(found);
    setStep("result");
    focusNext.current = "answer";
    after(() =>
      setStatus(
        found.length
          ? `${found.length === 1 ? "One agent matches" : `${found.length} agents match`}: ${found.map((r) => r.agent.name).join(", ")}.`
          : "No agent matches that yet. You can ask about a custom agent.",
      ),
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(text);
  }

  function retry() {
    setStep("task");
    setResults([]);
    focusNext.current = "input";
    setStatus("Try describing it another way.");
  }

  function restart() {
    window.clearTimeout(timer.current);
    setThinking(false);
    setStep("team");
    setNiche(null);
    setText("");
    setAsked("");
    setResults([]);
    setStatus("Started over.");
    focusNext.current = null;
    requestAnimationFrame(() => firstQ.current?.focus());
  }

  function proveOnMyWork(top: MatchAgent | undefined) {
    proofActions.setJob(asked);
    if (top) proofActions.addPick(top.id);
    goToClaim();
  }

  const suggestions = SUGGESTIONS[niche?.id ?? OTHER.id] ?? SUGGESTIONS.other!;
  const showTask = step !== "team" && !(thinking && step === "task");
  const showResult = step === "result" && !thinking;

  return (
    <section id="match" className={`wrap ${styles.section}`} aria-labelledby="match-title">
      <div className={styles.grid}>
        <div className={styles.copy}>
          <p className="eyebrow">Find your agent</p>
          <h2 id="match-title" className="serif h-section">
            Not sure which one? <em>Just tell us.</em>
          </h2>
          <p className="lead">
            Two questions. Say what eats your week in your own words and we&apos;ll point you to the agents that do
            that job.
          </p>
          <p className="sm">The matching happens on this page. Nothing is sent to us unless you book a proof.</p>
        </div>

        <div className={`halo ${styles.halo}`}>
          <div className={`glass ${styles.panel}`}>
            <div className={styles.head}>
              <span className={`mono ${styles.headLabel}`}>
                <span className={styles.live} aria-hidden="true" /> Matcher
              </span>
              {step !== "team" && (
                <button type="button" className={`btn2 btn-sm ${styles.restart}`} onClick={restart}>
                  Start over
                </button>
              )}
            </div>

            <ol className={styles.log} aria-label="Conversation">
              <li className={styles.bot}>
                <p ref={firstQ} tabIndex={-1} className={styles.bubble}>
                  Hi. What kind of team are you?
                </p>
              </li>

              {step === "team" && (
                <li className={styles.choices}>
                  <div role="group" aria-label="Team type" className={styles.chips}>
                    {[...niches, OTHER].map((n) => (
                      <button key={n.id} type="button" className="chip" onClick={() => pickTeam(n)}>
                        {n.name}
                      </button>
                    ))}
                  </div>
                </li>
              )}

              {niche && (
                <li className={styles.me}>
                  <p className={styles.bubble}>
                    <span className="sr-only">You: </span>
                    {niche.name}
                  </p>
                </li>
              )}

              {thinking && step === "task" && <Typing />}

              {showTask && (
                <li className={styles.bot}>
                  <p className={styles.bubble}>
                    What takes your team the most time each week? Say it the way you&apos;d tell a colleague.
                  </p>
                </li>
              )}

              {showTask && step === "task" && (
                <li className={styles.choices}>
                  <form className={styles.form} onSubmit={onSubmit}>
                    <label htmlFor="match-text" className="sr-only">
                      What takes your team the most time?
                    </label>
                    <input
                      ref={input}
                      id="match-text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={`e.g. ${suggestions[0]?.toLowerCase()}`}
                      autoComplete="off"
                      maxLength={300}
                      className={styles.input}
                    />
                    <button type="submit" className="btn btn-sm">
                      Match me
                    </button>
                  </form>
                  <div className={styles.suggest}>
                    <span className="sm">Or try:</span>
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`chip ${styles.suggestChip}`}
                        onClick={() => {
                          setText(s);
                          ask(s);
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </li>
              )}

              {step === "result" && (
                <li className={styles.me}>
                  <p className={styles.bubble}>
                    <span className="sr-only">You: </span>
                    {asked}
                  </p>
                </li>
              )}

              {thinking && step === "result" && <Typing />}

              {showResult && (
                <li className={styles.bot}>
                  <p ref={answer} tabIndex={-1} className={styles.bubble}>
                    {results.length
                      ? results.length === 1
                        ? "This one does exactly that:"
                        : `These ${results.length} fit best, strongest first:`
                      : `None of our ${agents.length} agents does that yet. We also build custom agents, so tell us about it.`}
                  </p>
                </li>
              )}

              {showResult && results.length > 0 && (
                <li className={styles.choices}>
                  <ul className={styles.results}>
                    {results.map(({ agent: a, matched }) => (
                      <li key={a.id} className={styles.card}>
                        <Coin gc={nicheColour(a.niche)} size={48}>
                          {initials(a.name)}
                        </Coin>
                        <div className={styles.cardBody}>
                          <h3 className={styles.cardName}>{a.name}</h3>
                          <p className={`mono ${styles.cardMeta}`}>
                            {short.get(a.niche)} · ~{a.hrs} h back / week
                          </p>
                          <p className={styles.cardJob}>{a.job}</p>
                          <p className={styles.why}>
                            Matched on: {matched.slice(0, 4).map((w) => `“${w}”`).join(", ")}
                          </p>
                          <div className={styles.cardActions}>
                            <AddToProofButton id={a.id} name={a.name} />
                            <a href="#agents" className="btn2 btn-sm" onClick={() => proofActions.select(a.id, true)}>
                              Details<span className="sr-only"> for {a.name}</span>
                            </a>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </li>
              )}

              {showResult && (
                <li className={styles.choices}>
                  <div className={styles.next}>
                    <button type="button" className="btn btn-sm" onClick={() => proveOnMyWork(results[0]?.agent)}>
                      {results[0] ? `Prove ${results[0].agent.name} on my work` : "Ask about a custom agent"}
                    </button>
                    <button type="button" className="btn2 btn-sm" onClick={retry}>
                      Try other words
                    </button>
                  </div>
                </li>
              )}
            </ol>
            <p className="sr-only" role="status" aria-live="polite">
              {status}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Typing() {
  return (
    <li className={styles.bot} aria-hidden="true">
      <p className={`${styles.bubble} ${styles.typing}`}>
        <span />
        <span />
        <span />
      </p>
    </li>
  );
}
