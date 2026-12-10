# Build prompt — Proofwork website (Signature design, light + dark)

> Works in **Claude Code** (paste it) or **Codex** (save as `AGENTS.md`, then say "follow AGENTS.md, start with step 1").
> Unzip `proofwork-build-kit.zip` into the repo root first, so `design/`, `data/` and `docs/` exist.

**Before you paste:** this builds the **marketing website and agent catalogue** from the Signature design, with light and dark themes. It does **not** build the agents themselves or the customer dashboard. Those come next, from `docs/proofwork-v1-plan.md`. The design files are a reference to match closely, not code to copy: they're written in a canvas format with `{{holes}}` and `<sc-for>` loops that Next.js won't run.

---

```
You are building the production website for Proofwork, a startup that sells small
AI agents to Indian startups and agencies. Each agent does one job and proves
itself on the customer's own finished work before they pay.

## Inputs (read all of these first)
- design/Signature.dc.html — the approved page design: layout, copy, sections,
  interactions. Treat {{holes}}, <sc-for>, <sc-if> and the Component class as a
  spec for behaviour, not code to run.
- design/pw.css — the visual system: colours, glass panels, the seal, coins, buttons,
  light theme overrides (.pw.light). Port its tokens and look exactly.
- data/agents.json — 12 niches and 60 agents (id, niche, name, job, in, out, proof, hrs).
- docs/proofwork-v1-plan.md — business context, pricing, positioning.

## Stack
- Next.js (App Router) + TypeScript, deployed on Vercel.
- Styling: CSS variables in app/globals.css ported from pw.css, plus CSS Modules or
  Tailwind using those variables. Keep the exact colours, radii, shadows and the
  glossy/glass effects.
- Theme: next-themes. Default to the visitor's system setting, with a sun/moon toggle
  in the header that remembers the choice. Dark = .pw tokens; light = .pw.light tokens.
  No flash of the wrong theme on load.
- Fonts via next/font/google: Instrument Serif (headings, italic emphasis),
  Manrope (body), Space Mono (labels).
- Data: load data/agents.json at build time, validated with zod.
- Lead form: POST /api/leads → Neon Postgres via Drizzle (table: leads: id, email,
  job_description, picked_agent_ids[], created_at, user_agent). If RESEND_API_KEY is
  set, also email the founders. Validate with zod, add a honeypot field and a simple
  per-IP rate limit.

## Page: / (match the design section by section)
1. Sticky header: "Proofwork." wordmark, glass pill nav (Agents, Proof, How, Pricing,
   FAQ), theme toggle, "Book a proof" button.
2. Hero: eyebrow, serif headline "Hire the agent after it proves itself." (italic
   "after"), lead text, pill input + "Prove it" (prefills the lead form's job field and
   scrolls to it), small reassurance line.
   The Seal: glossy graphite medallion (see .seal, .spec, .sweep, rotating ring text,
   engraved check + "Proven"), tilts toward the pointer (max ±11°), three floating glass
   pills around it, click scrolls to #proof. The seal and coins stay dark in BOTH themes.
3. The bench: 5 featured agents (report-runner, cod-confirmer, approval-chaser,
   invoice-reader, lead-qualifier) as coin cards on a glowing line. Clicking one selects
   it in the catalogue and scrolls there.
4. The proof: job tabs (3 sample jobs), team vs agent race (bars + clocks, ~3 s),
   hourly-cost slider (₹200–2,000), hours back/month, time value, ₹2,499 agent cost,
   verdict line, "PROVEN" stamp when the race ends. Label everything as example numbers.
5. Catalogue: search, industry chips with counts, grid of coin cards (initials, niche
   colour from the GC map in the design), "Details" and "Add to proof" per card, sticky
   detail panel (works with, delivers, prove it on, est. hours, price), "Show all 60"
   when unfiltered. Sync niche + search to the URL query (?niche=ca&q=invoice).
6. Proof list bar: sticky pill showing picked count, hours back/week and monthly price
   (5 agents = ₹9,999 bundle, others ₹2,499 each). Persist picks in localStorage and
   send them with the lead form.
7. How it works: 4 steps on the glowing vertical spine with numbered coins.
8. Pricing: monthly / yearly toggle (yearly = 10× monthly, shown per month), three
   cards (Single ₹2,499, Team of five ₹9,999 with halo, Custom).
9. FAQ accordion (6 questions from the design), keyboard accessible.
10. Claim section + lead form; success and error states.
11. Footer: wordmark, Privacy, Terms, contact placeholder.

## Other routes
- /agents/[id] — one page per agent (generateStaticParams over all 60): coin, job,
  works with, delivers, prove it on, est. hours, price, "Add to proof list", CTA.
  Proper <title>, description and Open Graph image (use @vercel/og with the coin look).
- /privacy and /terms — simple placeholder pages in the same style, clearly marked
  as drafts to replace.
- sitemap.xml and robots.txt.

## Rules
1. No invented proof: no fake customer logos, testimonials, user counts or results.
   Sample numbers stay labelled "example". Integration names are plain text, no logos.
2. Keep placeholders visible as [BRACKETS] where facts are missing (contact email,
   company name), and list them in README.md.
3. Accessibility: real buttons and links, labels on inputs, visible focus rings,
   aria-labels on icon buttons, text contrast ≥ 4.5:1 in both themes, targets ≥ 44px.
4. Motion: every animation (sweep, ring text, float, tilt, rise) is off under
   prefers-reduced-motion.
5. Responsive: works from 360 px phones to wide desktops; the seal scales down, the
   catalogue's detail panel becomes a bottom sheet on mobile.
6. Performance: Lighthouse ≥ 90 on mobile for Performance, Accessibility, Best
   Practices and SEO. No client JS for sections that don't need it.
7. Secrets only in .env (DATABASE_URL, RESEND_API_KEY, FOUNDERS_EMAIL); commit
   .env.example only.

## Steps (stop after each and summarise what you did)
1. Read the inputs. Write PLAN.md: component list, file tree, how each design section
   maps to components, the theme approach, and any design detail you can't reproduce.
   Wait for my OK.
2. Project setup, fonts, globals.css tokens (dark + light), theme provider + toggle.
3. Shared components: Glass, Halo, Button, Button2, Chip, Seg, Field, Coin, Seal, Pill.
   Make a /dev/ui page showing all of them in both themes.
4. Home page sections 1–4 and 7–11.
5. Catalogue, proof list bar and /agents/[id] pages.
6. /api/leads with Drizzle + Neon, form states, optional Resend email.
7. Polish: mobile pass, reduced motion, Lighthouse, a11y check, README with setup,
   env vars and the placeholder list.
8. Deploy steps for Vercel (I'll run them); tell me exactly what to click.
```

---

**Before you start:**
- "Proofwork" is still a working name. Check the domain and trademark before you buy anything with it on.
- The ₹2,499 / ₹9,999 prices and the "free for the first ten teams" line are proposals from the plan. Confirm them, or Claude Code will put them live as written.
- Neon and Resend have free tiers, but you'll need accounts. If you'd rather start without a database, tell Claude Code at step 6 to save leads to a Google Sheet or just email them.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
