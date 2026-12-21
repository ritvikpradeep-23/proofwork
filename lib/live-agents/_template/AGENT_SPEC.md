# Agent spec: <Agent name>

Copy this folder to `lib/live-agents/<agent-id>/`. Fill in every section before writing any code. If a section can't be filled in, the agent isn't ready to build.

## 1. The one job

- **Job (one sentence):**
- **Who uses it (role):**
- **Niche:** agency / saas / ecom / ca / hr / re / clinic / edu / legal / hosp / logi / dev / cross
- **Team time by hand (minutes):**
- **Out of scope:** list what it will NOT do, so it stays a single job.

## 2. Inputs

| Input | Format | Required columns / fields | Max size |
| ----- | ------ | ------------------------- | -------- |
|       |        |                           |          |

Name the exact real-world export (for example "Meta Ads Manager > Export > CSV, daily breakdown").

## 3. Facts computed in code

These are numbers and flags the agent computes itself. The language model never computes them.

-
-

## 4. Output

- **Format:** (for example 5-line summary, then table, then "Needs a human", then status line)
- **Always ends with:** `Status: DRAFT - awaiting approval by <owner>.`

## 5. What the language model is allowed to do

- Reword the facts into plain English, and nothing else.
- Every number it writes must match a computed fact, or the wording is thrown away and the template is used.

## 6. Must flag for a human

| Situation | Flag text |
| --------- | --------- |
|           |           |

## 7. Must never

- Invent a number, name, date or ID.
- Claim anything was sent, paid, filed or booked.
-

## 8. Test cases (in `tests/<agent-id>.test.ts`)

| Case      | Input folder | Must be true                 |
| --------- | ------------ | ---------------------------- |
| Normal    |              |                              |
| Edge      |              |                              |
| Bad input |              | Rejects with a clear message |

## 9. Limits

- Max files:
- Max bytes per file:
- Max rows per file:

## 10. Done when

- [ ] All test cases pass
- [ ] Typecheck passes
- [ ] Tried by hand on the website with the sample data
- [ ] Version set in `meta.version`
