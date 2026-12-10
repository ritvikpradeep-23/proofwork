"use client";

/** Scroll to the claim section and put the cursor in the lead form's email field. */
export function goToClaim() {
  const claim = document.getElementById("claim");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  claim?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  document.getElementById("lead-email")?.focus({ preventScroll: true });
  history.replaceState(history.state, "", "#claim");
}
