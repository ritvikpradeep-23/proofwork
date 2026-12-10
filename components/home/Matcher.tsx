"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { goToClaim } from "@/lib/go-to-claim";
import { SUGGESTIONS, matchAgents, type MatchAgent } from "@/lib/match";
import { proofActions } from "@/lib/proof-store";
import styles from "./Matcher.module.css";

type Niche = { id: string; name: string; short: string };
type Found = { agent: MatchAgent; reason?: string; matched?: string[] };
type ApiAnswer = {
  source: "claude" | "words";
  understood: string;
  matches: { id: string; reason?: string; matched?: string[] }[];
};
type Step = "team" | "task" | "result";

const OTHER: Niche = { id: "other", name: "Something else", short: "Other" };
/** Pause before the next question appears, so it reads like a reply. Skipped under reduced motion. */
const THINK_MS = 450;
/** Give up on the server after this long and match on the page instead. */
const API_TIMEOUT_MS = 20_000;

/**
 * "Find your agent": two questions (team type, then what eats their week in their own
 * words), then the agents that match. With `ai` on, the words go to /api/match, where
 * Claude picks the agents; if that fails, or `ai` is off, the word matcher in
 * lib/match.ts runs right here in the browser.
 */
export function Matcher({ agents, niches, ai }: { agents: MatchAgent[]; niches: Niche[]; ai: boolean }) {
  const [step, setStep] = useState<Step>("team");
  const [niche, setNiche] = useState<Niche | null>(null);
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const [understood, setUnderstood] = useState("");
  const [thinking, setThinking] = useState(false);
  const [status, setStatus] = useState("");

  const firstQ = useRef<HTMLParagraphElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  /** Bumped by every new question, "Try other words" and "Start over", so a late answer is ignored. */
  const turn = useRef(0);
  const focusNext = useRef<"input" | "answer" | null>(null);

  const short = new Map(niches.map((n) => [n.id, n.short]));

  // Move focus once the new step has rendered.
  useEffect(() => {
    if (thinking || !focusNext.current) return;
    const target = focusNext.current === "input" ? input.current : answer.current;
    focusNext.current = null;
    target?.focus({ preventScroll: false });
  }, [step, thinking]);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      request.current?.abort();
    },
    [],
  );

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

  function nicheId(): string | null {
    return niche && niche.id !== OTHER.id ? niche.id : null;
  }

  function byWords(q: string): Found[] {
    return matchAgents(agents, q, { niche: nicheId() }).map((r) => ({ agent: r.agent, matched: r.matched }));
  }

  /** Ask the server (Claude). Resolves null if it fails or takes too long. */
  async function byClaude(q: string): Promise<{ found: Found[]; understood: string } | null> {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    const t = window.setTimeout(() => ctrl.abort(), API_TIMEOUT_MS);
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: q, niche: nicheId() }),
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as ApiAnswer;
      const byId = new Map(agents.map((a) => [a.id, a]));
      const found = data.matches.flatMap((m) => {
        const agent = byId.get(m.id);
        return agent ? [{ agent, reason: m.reason, matched: m.matched }] : [];
      });
      return { found, understood: data.understood ?? "" };
    } catch {
      return null;
    } finally {
      window.clearTimeout(t);
      if (request.current === ctrl) request.current = null;
    }
  }

  function show(q: string, found: Found[], said: string) {
    setResults(found);
    setUnderstood(said);
    setThinking(false);
    focusNext.current = "answer";
    setStatus(
      found.length
        ? `${found.length === 1 ? "One agent matches" : `${found.length} agents match`}: ${found.map((r) => r.agent.name).join(", ")}.`
        : "No agent matches that yet. You can ask about a custom agent.",
    );
  }

  function ask(value: string) {
    const q = value.trim();
    if (!q) {
      input.current?.focus();
      return;
    }
    setAsked(q);
    setResults([]);
    setUnderstood("");
    setStep("result");
    if (!ai) {
      after(() => show(q, byWords(q), ""));
      return;
    }
    window.clearTimeout(timer.current);
    setThinking(true);
    const mine = ++turn.current;
    void byClaude(q).then((answer) => {
      if (mine !== turn.current) return;
      if (answer) show(q, answer.found, answer.understood);
      else show(q, byWords(q), "");
    });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(text);
  }

  function retry() {
    turn.current++;
    request.current?.abort();
    setThinking(false);
    setStep("task");
    setResults([]);
    focusNext.current = "input";
    setStatus("Try describing it another way.");
  }

  function restart() {
    window.clearTimeout(timer.current);
    turn.current++;
    request.current?.abort();
    setThinking(false);
    setStep("team");
    setNiche(null);
    setText("");
    setAsked("");
    setResults([]);
    setUnderstood("");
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
      <div className="sec-head">
        <h2 id="match-title" className="tb-x h-sec">
          Find yours
        </h2>
      </div>
      <div className={styles.grid}>
        <div className={styles.copy}>
          <p className={`tb-mk ${styles.aside}`}>Not sure which one?</p>
          <p className={styles.lead}>
            Two questions. Say what eats your week in your own words and we&apos;ll point you to the agents that do that
            job.
          </p>
          <p className={styles.privacy}>
            {ai
              ? "Your answer goes to Claude, Anthropic's AI model, to find the match. We don't keep what you type here."
              : "The matching happens on this page. Nothing is sent to us unless you book a proof."}
          </p>
        </div>

        <div className={styles.panelCol}>
          <div className={styles.panel}>
            <span className="tape" aria-hidden="true" />
            <div className={styles.head}>
              <span className={styles.headLabel}>The matcher desk</span>
              {step !== "team" && (
                <button type="button" className="btn btn-sm btn-line tb-btn" onClick={restart}>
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
                      <button key={n.id} type="button" className="chip chip-white tb-btn" onClick={() => pickTeam(n)}>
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
                    <button type="submit" className="btn btn-sm tb-btn">
                      Match me
                    </button>
                  </form>
                  <div className={styles.suggest}>
                    <span className="label">Or try:</span>
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`chip chip-white tb-btn ${styles.suggestChip}`}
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
                    {understood && results.length ? `${understood} ` : ""}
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
                    {results.map(({ agent: a, matched, reason }) => (
                      <li key={a.id} className={styles.card}>
                        <div className={styles.cardBody}>
                          <p className="kicker">
                            Wanted by {short.get(a.niche)} · ~{a.hrs}h a week back
                          </p>
                          <h3 className={`tb-x ${styles.cardName}`}>{a.name}</h3>
                          <p className={styles.cardJob}>{a.job}</p>
                          {reason ? (
                            <p className={styles.why}>
                              <span className={styles.whyLabel}>Why: </span>
                              {reason}
                            </p>
                          ) : matched?.length ? (
                            <p className={styles.why}>
                              Matched on:{" "}
                              {matched
                                .slice(0, 4)
                                .map((w) => `“${w}”`)
                                .join(", ")}
                            </p>
                          ) : null}
                          <div className={styles.cardActions}>
                            <AddToProofButton id={a.id} name={a.name} />
                            <Link href={`/agents/${a.id}`} prefetch={false} className="btn btn-sm btn-line tb-btn">
                              Details<span className="sr-only"> for {a.name}</span>
                            </Link>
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
                    <button
                      type="button"
                      className="btn btn-sm btn-red tb-btn"
                      onClick={() => proveOnMyWork(results[0]?.agent)}
                    >
                      {results[0] ? `Prove ${results[0].agent.name} on my work` : "Ask about a custom agent"}
                    </button>
                    <button type="button" className="btn btn-sm btn-line tb-btn" onClick={retry}>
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
