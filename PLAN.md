# Proofwork website: build plan

Step 1 of 8. Nothing is built yet. This file says what I'll build, how each part of `design/Signature.dc.html` maps to code, and where I'll depart from the design (and why). The open questions at the end need your answer before or during the build.

Inputs read: `design/Signature.dc.html`, `design/pw.css`, `data/agents.json`, `docs/proofwork-v1-plan.md`. The 60 agents and 12 niches in `agents.json` are identical to the copy inside the design file (I checked), 5 agents per niche, no duplicate ids.

## 1. Stack and versions

| Piece | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), TypeScript strict, React 19 |
| Styling | `app/globals.css` (tokens + the ported pw.css classes) and CSS Modules per section. No Tailwind: pw.css is already a class system, so Tailwind would just be a second vocabulary for the same thing. |
| Theme | `next-themes`, `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange` |
| Fonts | `next/font/google`: Instrument Serif (400, normal + italic), Manrope (400–800), Space Mono (400). Self-hosted by Next, so no request to Google at runtime. |
| Data | `data/agents.json` imported in `lib/agents.ts`, parsed with zod at build time. Build fails if the data is wrong. |
| Leads | `POST /api/leads` → Drizzle ORM → Neon Postgres (`@neondatabase/serverless`). Optional Resend email. |
| OG images | `next/og` `ImageResponse` (the same engine as `@vercel/og`, built into Next) |
| Node | 22 (what this machine has; Vercel default is fine) |

## 2. File tree

```
app/
  layout.tsx              fonts, <ThemeProvider>, metadata defaults, skip link
  globals.css             tokens (dark + light) + ported pw.css classes
  page.tsx                home: server component that stitches the sections
  agents/[id]/
    page.tsx              one page per agent (generateStaticParams, 60 pages)
    opengraph-image.tsx   coin-style OG image per agent
  opengraph-image.tsx     home OG image (the seal)
  privacy/page.tsx        draft placeholder
  terms/page.tsx          draft placeholder
  dev/ui/page.tsx         component gallery, both themes side by side (noindex)
  api/leads/route.ts      POST handler
  sitemap.ts
  robots.ts
  not-found.tsx
components/
  ui/   Glass.tsx Halo.tsx Button.tsx Button2.tsx Chip.tsx Seg.tsx Field.tsx
        Coin.tsx Seal.tsx Pill.tsx ThemeToggle.tsx Eyebrow.tsx
  site/ Header.tsx Footer.tsx
  home/ Hero.tsx HeroJobForm.tsx (client) SealStage.tsx (client: tilt)
        Bench.tsx BenchCard.tsx (client: select + scroll)
        ProofRace.tsx (client)
        Catalogue.tsx (client) AgentCard.tsx AgentDetail.tsx DetailSheet.tsx
        ProofBar.tsx (client)
        HowItWorks.tsx Pricing.tsx PricingToggle.tsx (client)
        Faq.tsx Claim.tsx LeadForm.tsx (client)
  agent/ AddToProofButton.tsx (client)
lib/
  agents.ts      zod schemas, typed AGENTS / NICHES, getAgent(), BENCH ids, GC colour map
  format.ts      inr(), clock(), initials()
  pricing.ts     prices in one place: 2499, 9999, yearly = ×10, proof-list total
  proof-store.ts tiny client store (useSyncExternalStore): picked ids (localStorage),
                 selected agent, prefilled job text
  db/schema.ts   Drizzle `leads` table
  db/client.ts   Neon + Drizzle client
  rate-limit.ts  per-IP limiter
  validation.ts  zod schema for the lead body, shared by form and API
drizzle.config.ts
drizzle/        generated migration SQL
public/         favicon (the coin), apple-touch-icon
design/ data/ docs/   from the build kit, unchanged
.env.example  README.md  PLAN.md
```

## 3. Theme approach

pw.css does theming in two ways: tokens on `.pw` / `.pw.light`, and about 15 extra `.pw.light .glass {…}`-style rules that swap backgrounds, borders and shadows. I'll turn **all** of the light overrides into tokens, so every component reads only variables:

```css
:root, .theme-dark {
  --bg:#08090C; --ink:#EEF0F4; … --ice:#A9C1FF; --mint:#9BE8C4;
  --glass-bg:linear-gradient(180deg,#171A21,#0F1116);
  --glass-bd:rgba(220,228,255,.10);
  --glass-shadow:inset 0 1px 0 rgba(235,240,255,.10), …;
  --btn-bg:…; --btn-fg:#0A0D18; --chip-on-bg:…; --field-bg:#0B0D11; …
}
.light, .theme-light { --bg:#F4F5F8; … --glass-bg:linear-gradient(180deg,#FFF,#F6F7FB); … }
```

Every value is copied from pw.css as written. Why tokens rather than the descendant rules:

1. **The seal and coins stay dark in both themes.** The seal's inner text uses `var(--ice)`, which turns `#3552D1` in light mode: dark blue on a near-black medallion, unreadable. Putting `class="theme-dark"` on the seal stage resets every token inside it to dark, whatever the page theme. Same for the floating pills, coins and the PROVEN stamp.
2. **`/dev/ui` can show both themes at once** by wrapping one copy of the gallery in `.theme-dark` and another in `.theme-light`.

No flash: next-themes puts a blocking script in `<head>` that sets the class before first paint. The toggle renders **both** the sun and moon icons and CSS hides one (`.light .icon-sun{display:none}`), so the server HTML is correct for both themes and there's no hydration mismatch or icon pop. Its `aria-label` is set after mount ("Switch to light/dark theme"); before mount it reads "Toggle theme".

The choice is saved by next-themes in `localStorage` (`theme`). First visit follows the OS setting.

## 4. Design section → components

`(S)` = server component, no client JS. `(C)` = client island.

| # | Design section | Components | Behaviour and notes |
| --- | --- | --- | --- |
| 1 | Sticky header | `Header` (S), `ThemeToggle` (C) | Wordmark, glass nav pill, toggle, "Book a proof" → `#claim`. Below 720 px the nav pill scrolls sideways instead of wrapping onto a second row. |
| 2 | Hero | `Hero` (S), `HeroJobForm` (C), `SealStage` (C), `Seal` (S), `Pill` (S) | Text with staggered `.rise`. "Prove it" is a real submit: it puts the typed text into the lead form's job field (via the store), scrolls to `#claim` and focuses the email field. Without JS it still links to `#claim`. Seal: graphite gradient, `.spec`, `.sweep`, SVG ring text, engraved check and "Proven", tilt toward the pointer capped at ±11° (pointer devices only, no tilt on touch), click → `#proof`. Three pills float around it, labelled "Sample workspace" as in the design. |
| 3 | The bench | `Bench` (S), `BenchCard` (C) | 5 coin cards on the glowing line. Click → selects that agent in the catalogue (store), scrolls to `#agents`. Plain `href="#agents"` fallback. |
| 4 | The proof | `ProofRace` (C) | Tabs (`role="tablist"`, arrow keys), race of team vs agent bars and clocks over ~2.9 s via `requestAnimationFrame` (the design's 0.014 per 40 ms), hourly-cost slider ₹200–2,000 step 50, hours back/month, time value, ₹2,499, verdict line, PROVEN stamp at the end. A visible "Example numbers" label on the panel header, not only in the verdict. Results announced in an `aria-live` region when the race ends. |
| 5 | Catalogue | `Catalogue` (C), `AgentCard`, `AgentDetail`, `DetailSheet` | Search, 13 chips with counts, coin card grid with GC niche colours, Details / Add to proof, sticky detail panel ≥ 1024 px, bottom sheet below that (`<dialog>`, focus trapped, Esc and swipe-down close). "Show all 60" when unfiltered. `?niche=ca&q=invoice` synced with `history.replaceState` (debounced 250 ms, no scroll jump, no server round trip). Unknown niche values fall back to "all". The initial 9 cards are server-rendered so the grid isn't empty before JS. Each card name links to `/agents/[id]`. |
| 6 | Proof list bar | `ProofBar` (C) | Sticky pill: count, hours back/week, monthly price. Price rule from the design: every full 5 = ₹9,999, the rest ₹2,499 each. Picks saved in `localStorage` (`pw:picks`), read after mount, shared with `/agents/[id]` pages. "Clear" and "Prove these on my work" → `#claim`. Live region announces count changes. |
| 7 | How it works | `HowItWorks` (S) | 4 steps on the glowing spine, numbered coins, step 4 in mint. An `<ol>`. |
| 8 | Pricing | `Pricing` (S), `PricingToggle` (C) | Monthly / Yearly toggle (radio group semantics). Yearly shows 10× monthly ÷ 12 per month (₹2,083 and ₹8,333), plus the yearly total under it ("₹24,990 billed yearly"). Team of five gets the halo and BEST VALUE badge. Footnote kept: "Proposed launch prices, before GST…". |
| 9 | FAQ | `Faq` (S) | Native `<details name="faq">` exclusive accordion: keyboard accessible with zero JS, first item open as in the design. The +/− glyph is CSS. |
| 10 | Claim + lead form | `Claim` (S), `LeadForm` (C) | Email, job, hidden honeypot, picked agents listed as removable chips. States: idle, sending (button disabled, spinner), success (replaces the form, says what happens next), error (inline, keeps what was typed, focus moves to the message). Field errors from zod shown next to each field. |
| 11 | Footer | `Footer` (S) | Wordmark, Privacy, Terms, `[CONTACT EMAIL]`, "Made in Thrissur, Kerala" as in the design. |

Client JS budget: header toggle, hero form, seal tilt, bench clicks, proof race, catalogue, proof bar, pricing toggle, lead form. Everything else ships as HTML.

### Other routes

- `/agents/[id]`: 60 static pages. Big coin, niche, job, works with, delivers, prove it on, est. hours, ₹2,499/month, "Add to proof list" (same store), "Book a proof" → `/#claim`, plus "More in this industry" (the other 4 agents in the niche) for internal links. `generateMetadata` gives each a title ("Invoice Reader: an AI agent for CA firms · Proofwork"), description from `job`, canonical URL. OG image: dark graphite coin with the initials in the niche colour, name, job, "Proven on your own work before you pay". Unknown id → 404 (`dynamicParams = false`).
- `/privacy`, `/terms`: same header/footer, a large "DRAFT — replace before launch" banner, headings for what a real policy needs (data collected via the form, where it's stored, retention, contact), with `[BRACKETED]` gaps. Not legal text.
- `sitemap.xml`: `/`, 60 agent pages, privacy, terms. `robots.txt`: allow all, disallow `/dev/` and `/api/`, link the sitemap.
- `/dev/ui`: `noindex`, and returns 404 in production unless `SHOW_DEV_UI=1`.

## 5. Shared components (step 3)

| Component | Source in pw.css | Notes |
| --- | --- | --- |
| `Glass` | `.glass` + `::after` gloss | `as` prop, `gloss` prop (see deviation D3) |
| `Halo` | `.halo` | 1 px gradient frame around a Glass |
| `Button` | `.btn` | renders `<button>` or `<a>`/`<Link>` |
| `Button2` | `.btn2` | same |
| `Chip` | `.chip`, `.chip.on` | `aria-pressed` |
| `Seg` | `.seg` | tablist mode (proof jobs) or radio mode (pricing) |
| `Field` | `.field` | always with a visible `<label>`, error slot, `aria-describedby` |
| `Coin` | `.coin` + `::before` | size, niche colour, content; decorative coins are `aria-hidden` |
| `Seal` | `.seal .spec .sweep .ringtxt .eng` | size via CSS variable so it scales |
| `Pill` | `.pill .dot` | floating glass label |

## 6. Departures from the design (please confirm)

I've kept these as small as I could. Each one fixes a rule in the brief.

| # | Design does | I'll do | Why |
| --- | --- | --- | --- |
| D1 | Nav links ~36 px tall, chips and seg buttons 40 px, card buttons 42 px | All raised to 44 px min height (same padding look) | Rule 3: targets ≥ 44 px |
| D2 | Seal inner link text, PROVEN stamp and pills use theme tokens | Pinned to dark tokens (`.theme-dark`) | In light mode they'd be dark blue/green on near-black, under 3:1 |
| D3 | Every `.glass` runs the 14 s gloss sweep forever, so 60+ cards animating `background-position` | Gloss on the hero-level panels only (proof panel, detail panel, featured price card, claim); catalogue and bench cards get the same sheen as a still highlight | `background-position` animations repaint every frame; 60 of them on a phone is the likeliest thing to sink Lighthouse Performance below 90 |
| D4 | Below 900 px the seal is `transform: scale(.72)` inside a 640 px-tall box (leaves dead space) | Seal size is a CSS variable: 440 px desktop → 300 px tablet → ~260 px at 360 px wide; stage height follows it; pills move closer and shrink | Rule 5: no wasted space, no overflow at 360 px |
| D5 | Bench: 5 columns, stacks to 5 full-width cards on mobile | Horizontal scroll-snap row on mobile, line hidden | 5 stacked tall cards push the proof section a long way down |
| D6 | Proof tabs have `role="tablist"` but the buttons aren't tabs | Proper tabs: `role="tab"`, `aria-selected`, arrow keys | Rule 3 |
| D7 | FAQ uses buttons with no `aria-expanded` | Native `<details>`/`<summary>` | Rule 3, zero JS |
| D8 | Hero headline 92 px fixed, h2 56 px fixed | `clamp()` from ~48 px at 360 px up to the design sizes at ≥ 1240 px | Rule 5 |
| D9 | Race always animates | Under reduced motion it shows the finished result straight away (no bars sliding) | Rule 4; the numbers still appear |
| D10 | "Example" appears only in the verdict line | Also in the panel header ("Report Runner · example") as the design has, plus an "Example numbers" note under the stat row | Rule 1 |

Things I can reproduce exactly and will: every colour, gradient, radius and shadow in pw.css; the gloss, sweep, ring-text rotation, float, rise and pop keyframes; `color-mix()` glow on coins (supported in all current browsers); `backdrop-filter` on the nav pill; `mix-blend-mode: screen` on the sweep.

Things I can't reproduce 1:1: nothing blocking. The engraved "Proven" on the seal is dark-on-dark by design (an embossed look, about 1.3:1). It's inside a link whose `aria-label` carries the meaning, and it's decorative text at 64 px, so I'll keep it as designed and mark the text `aria-hidden`. Tell me if you'd rather it pass 4.5:1 too.

## 7. Lead API (step 6)

- `leads` table: `id uuid pk default gen_random_uuid()`, `email text not null`, `job_description text not null`, `picked_agent_ids text[] not null default '{}'`, `created_at timestamptz default now()`, `user_agent text`.
- Body validated with zod: email (≤ 254), job (3–1,000 chars), `pickedAgentIds` filtered to known ids (max 60), `company` honeypot must be empty. A filled honeypot gets a fake 200 and nothing is stored.
- Rate limit: 5 submissions per IP per 10 minutes. See question Q4.
- If `RESEND_API_KEY` and `FOUNDERS_EMAIL` are set, send a plain email to the founders with the lead. Email failure doesn't fail the request (the lead is already saved); it's logged.
- Responses: 201 ok, 400 with field errors, 429 too many, 500 generic. No stack traces to the client.
- Without `DATABASE_URL` (local dev) the route logs the lead to the console and returns 201, so the site runs before Neon is set up. In production a missing `DATABASE_URL` is a 500 and a loud log line.

## 8. Placeholders that will stay visible as [BRACKETS]

`[CONTACT EMAIL]` (footer, privacy, terms), `[COMPANY LEGAL NAME]`, `[REGISTERED ADDRESS]`, `[GSTIN]` (terms), `[SITE URL]` (used for canonical and OG URLs until `NEXT_PUBLIC_SITE_URL` is set), `[DATA RETENTION PERIOD]` (privacy). README will list each and where it appears.

## 9. Testing as I go

- `tsc --noEmit` and ESLint clean each step, `next build` succeeds (proves the zod data check and the 60 static pages).
- Small unit tests (Vitest) for `inr`, `clock`, `initials`, proof-list pricing, yearly pricing, lead validation.
- Playwright run in this container at 360 / 768 / 1440 px in both themes for screenshots, plus axe-core for a11y.
- Lighthouse (mobile preset) against `next start` here in step 7, with the scores reported to you as measured.

## 10. Open questions

**Q1. Floating pills and seal caption.** The hero pills ("38 COD orders confirmed", "3 approvals chased") and the seal line "Report Runner · 4h 00m → 9m" read like real results. The design labels the stage "Sample workspace". I'll keep that label and make it a bit more visible (12 px → 13 px, `--mu` colour). Enough, or should the seal caption say "example" too?

**Q2. Copy that promises product features.** Pricing lists "300 tasks a month", "Approvals in Slack or WhatsApp", "Weekly time-saved report", "Priority WhatsApp support", "Private mode when it launches"; the claim section says "Free for the first ten teams. We reply within two working days." These go live as written unless you change them. (The build-prompt notes say to confirm ₹2,499 / ₹9,999 and the free-for-ten line.)

**Q3. Agents that aren't built yet.** The plan says 3 agents get built first and 57 are "coming soon". The design shows all 60 the same way. Keep them identical, or add a small "Live" badge on Report Runner, Approval Chaser and COD Confirmer? (The plan's open question "Show the 57 publicly?" is still unticked.)

**Q4. Rate limiting.** An in-memory limiter on Vercel only counts per server instance, so it's best-effort. Options: (a) in-memory only, simple, good enough to stop casual spam alongside the honeypot; (b) a second small table `lead_attempts(ip_hash, created_at)` in the same Neon database, which works across instances (IP stored as a salted hash, not raw); (c) Upstash Redis, one more account. I'd go with (b).

**Q5. Analytics.** None planned. Vercel Web Analytics is one line and cookie-free if you want it; otherwise I'll leave it out.

**Q6. Domain.** Is there a domain yet? It only changes `NEXT_PUBLIC_SITE_URL`; until then canonical and OG URLs use the `*.vercel.app` URL.

Reply "OK" (with any answers) and I'll start step 2. If you just say OK, I'll take: Q1 keep label as described, Q2 as written, Q3 no badge, Q4 option (b), Q5 none, Q6 vercel.app for now.

## 11. Tabloid restyle (after launch prep)

The owner asked to switch the whole site to the Tabloid board ("E · PROOF. (Sunday tabloid)", `project/Tabloid.dc.html` in the design canvas). The Signature build is at commit `7fca259`.

### Section map

| Tabloid board | Component |
| --- | --- |
| Red masthead and black ticker | `components/site/Header.tsx` (CSS marquee, read once by screen readers) |
| Hero: "Exclusive!", rolling words, "Caught on camera" card | `components/home/Hero.tsx` (server) + `RaceCard.tsx` (client; bars, ring and stamp are CSS transitions) |
| Help wanted | `components/home/Catalogue.tsx` (search, chips, taped clippings, "Turn over") |
| Sticky picked bar | `components/home/ProofBar.tsx` |
| Price check, both switches, packs | `components/home/Pricing.tsx` (radios + `:has()`, no JS) |
| You asked | `components/home/Faq.tsx` (`<details name>`) |
| Claim block | `components/home/Claim.tsx` + `LeadForm.tsx` |
| Footer | `components/site/Footer.tsx` |

Not on the board but kept, restyled to match: the agent matcher ("Find yours", between the hero and Help wanted), `/agents/[id]`, the legal pages, the 404, the share images and `/dev/ui`.

### Departures from the Tabloid board

| # | Board does | Site does | Why |
| --- | --- | --- | --- |
| T1 | Masthead "Proof." | "Proofwork." (`MASTHEAD` in `lib/site.ts`) | The brand name isn't settled; one line to change |
| T2 | Red `#FF3B1F` behind small white text and for small red text | `#D0250C` there; bright red kept for big type, fills, outlines | 4.5:1 contrast rule |
| T3 | Chips 38 px, job buttons 36 px, card buttons 40 px, toggles 42 px | All at least 44 px | Target-size rule |
| T4 | No dark theme | No dark theme; next-themes and the toggle removed | The board has none, and a made-up dark tabloid would be a new design |
| T5 | Bench, seal, How it works, hero job box, catalogue detail panel | Removed | Not on the board. Agent names in Help wanted and the matcher's Details now open the agent page |
| T6 | "Partners get 20%" footer link | Left out | No partner page or programme exists |
| T7 | Price card text in the design's red on a red card | Same layout on `#D0250C` | T2 |
| T8 | Rolling words read aloud as a list | Visual words `aria-hidden`; a plain sentence for screen readers | Accessibility |
| T9 | Root `overflow: hidden` | `overflow-x: clip` | `hidden` would break the sticky picked bar |
