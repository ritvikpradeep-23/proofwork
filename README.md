# Proofwork website

The marketing site and agent catalogue for Proofwork, built from the Signature design in `design/`. It has a light and a dark theme, 60 static agent pages, and a lead form that saves to Neon Postgres.

The agents themselves and the customer dashboard are not part of this repo yet. They come next, from `docs/proofwork-v1-plan.md`.

## What's in it

| Route | What it is |
| --- | --- |
| `/` | Home: hero and seal, the bench, the proof race, the agent matcher, catalogue, proof list bar, how it works, pricing, FAQ, lead form |
| `/agents/[id]` | One static page per agent (60), each with its own share image |
| `/privacy`, `/terms` | Draft placeholders, marked as drafts on the page |
| `/api/leads` | `POST` only. Validates, rate-limits, saves the lead, emails the founders |
| `/sitemap.xml`, `/robots.txt` | Generated from the agent list |
| `/dev/ui` | Component gallery in both themes. Returns 404 in production unless `SHOW_DEV_UI=1` at build time |

Stack: Next.js 16 (App Router), TypeScript, React 19, next-themes, zod, Drizzle ORM with Neon. Styling is plain CSS: `app/globals.css` holds the colour tokens and the classes ported from `design/pw.css`, and each section has a CSS Module.

## Run it locally

You need Node 20 or newer (built and tested on Node 22).

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Open http://localhost:3000. With `DATABASE_URL` empty, the form still works: each lead is printed in the terminal instead of saved.

To save leads locally, point `DATABASE_URL` at any Postgres (a Docker container is fine) and create the tables:

```bash
npm run db:migrate
```

## Scripts

| Script | Does |
| --- | --- |
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build. Fails if `data/agents.json` is invalid |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (Next.js rules) |
| `npm run typecheck` | TypeScript, no output files |
| `npm test` | Unit tests (Vitest): formatting, pricing, data, lead validation, rate limit, agent matching |
| `npm run db:generate` | Write a new SQL migration to `drizzle/` after editing `lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run db:studio` | Browse the database in Drizzle Studio |

## Environment variables

All of them are in `.env.example`. Only `.env.example` is committed; `.env` and `.env*.local` are git-ignored.

| Variable | Needed | What for |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes, once you have a domain | Canonical links, sitemap, share image URLs. On Vercel it falls back to the production `*.vercel.app` URL |
| `DATABASE_URL` | Yes in production | Neon connection string. Without it in production the form returns an error rather than losing leads silently |
| `IP_HASH_SALT` | Yes in production | Any long random string. Visitor IPs are stored only as a salted hash for rate limiting |
| `RESEND_API_KEY` | Optional | Turns on the founders' email for each new lead |
| `FOUNDERS_EMAIL` | With Resend | Comma-separated addresses to notify |
| `RESEND_FROM` | Optional | Sender on a domain you verified in Resend. Empty means Resend's test sender, which can only email the Resend account owner |
| `SHOW_DEV_UI` | Optional | `1` at build time keeps `/dev/ui` live in production |

## Where to change things

| To change | Edit |
| --- | --- |
| Agents | `data/agents.json`. The build checks it with zod (unique ids, every niche exists and has a coin colour) and fails with a readable message if something's off |
| Coin colour per niche | `lib/niche-colours.ts` |
| The five bench agents | `BENCH_IDS` in `lib/agents.ts` |
| Prices | `lib/pricing.ts`. Every price on the site reads from it. The proof list counts each full five as the ₹9,999 bundle and the rest at ₹2,499. Yearly is 10 months, shown per month |
| Sample jobs in the proof race | `JOBS` in `components/home/ProofRace.tsx`. These are example numbers, and the page says so |
| FAQ | `FAQS` in `components/home/Faq.tsx`. The same list feeds the FAQ structured data on the home page |
| The agent matcher | `lib/match.ts`. `GROUPS` lists words that mean the same thing (add the words your customers use), `PHRASES` catches multi-word ones like "cash on delivery", and `SUGGESTIONS` holds the three tappable examples per team type. `tests/match.test.ts` checks that typical phrasings find the right agent, so add a case when you add words |
| Colours | Tokens at the top of `app/globals.css`: the first block is dark (the default), the `.light` block is light. Add `class="theme-dark"` or `theme-light` to lock anything to one theme; the seal, coins and floating pills use `theme-dark` |

## Placeholders to replace before launch

These show on the site in [BRACKETS] on purpose.

| Placeholder | Where |
| --- | --- |
| `[CONTACT EMAIL]` | `lib/site.ts`. Used in the footer, privacy and terms |
| `[COMPANY LEGAL NAME]`, `[REGISTERED ADDRESS]` | `app/privacy/page.tsx`, `app/terms/page.tsx` |
| `[GSTIN]` | `app/terms/page.tsx` |
| `[DATE]` | Both legal pages ("Last updated") |
| `[DATA RETENTION PERIOD]` | `app/privacy/page.tsx` |
| `[CONFIRM REGIONS AND PROCESSORS]` | `app/privacy/page.tsx` (Neon and Vercel regions, Resend) |
| `[DESCRIBE HOW PROOF FILES ARE HANDLED…]` | `app/privacy/page.tsx` |
| `[ADD THE RIGHTS AND GRIEVANCE OFFICER DETAILS…]` | `app/privacy/page.tsx` (DPDP Act, 2023) |
| `[CONFIRM CONFIDENTIALITY / NDA TERMS]`, `[LIMITATION OF LIABILITY CLAUSE]`, `[GOVERNING LAW AND JURISDICTION…]` | `app/terms/page.tsx` |
| The "Draft, replace before launch" banner | `components/legal/LegalPage.tsx`. Remove once a lawyer has reviewed both pages |

Some copy goes live exactly as written unless you change it:

- the ₹2,499 and ₹9,999 prices
- "Free for the first ten teams" and "We reply within two working days"
- the plan features: 300 tasks a month, 1,500 shared tasks, Slack or WhatsApp approvals, weekly time-saved report, priority WhatsApp support, private mode
- "Made in Thrissur, Kerala" in the footer

"Proofwork" is still a working name.

## How the agent matcher works

The "Find your agent" section asks two questions: what kind of team the visitor is, and what takes their team the most time, in their own words. It then shows up to three agents, strongest first, each with the words that matched.

Matching runs in the browser in `lib/match.ts`, with no AI model and no network call. It folds plurals and synonyms together ("bills" and "invoices", "CVs" and "resumes"), ignores filler words, and weights rare words above common ones. Agents built for the chosen team type get a boost, but agents from other types can still show up. If nothing matches, it offers a custom agent and copies the visitor's words into the lead form.

## How the lead form works

1. The form checks the email and job in the browser first (`lib/lead-rules.ts`).
2. `POST /api/leads` rejects cross-site requests, non-JSON bodies and bodies over 10 KB.
3. It counts the IP's recent attempts in the `lead_attempts` table: 5 per 10 minutes, then `429`. IPs are stored as salted SHA-256 hashes and rows older than a day are cleared.
4. zod validates the body again (`lib/lead-schema.ts`). Unknown agent ids are dropped.
5. A filled honeypot field gets a normal-looking `201` and nothing is stored.
6. The lead goes into the `leads` table: `id`, `email`, `job_description`, `picked_agent_ids[]`, `created_at`, `user_agent`.
7. After the response is sent, the founders get an email if Resend is set up. A failed email is logged and never fails the request.

Picks on the proof list live in the visitor's browser (`localStorage` key `pw:picks`) and go to the API with the form.

## Checks run before handover

All of these were run against a production build (`next build` and `next start`):

- Lighthouse, mobile preset: home 99 Performance, 100 Accessibility, 100 Best Practices, 100 SEO; agent page 98 / 100 / 100 / 100. Privacy and terms score 66 on SEO only because they're deliberately `noindex` while they're drafts.
- axe-core on home (with the proof race finished and the matcher showing results), an agent page, privacy, terms and the 404, in both themes at 1440px and 390px: 0 violations.
- Text contrast measured against the rendered background (axe can't read text on gradients): everything at 4.5:1 or above (3:1 for large text) in both themes.
- No horizontal scrolling at 360px on any page, in either theme.
- An end-to-end browser script clicked through every interactive part. It covered the bench, proof race, filters with URL sync, show all, the proof list and its persistence, and the pricing toggle. It also covered the FAQ, the hero-to-form handoff, form validation, success and error states, and the mobile bottom sheet. A second script walks the agent matcher: team pick, typed and suggested answers, no match, add to proof, details, start over, and the handoff to the lead form.
- The lead API against a real Postgres 16: valid, invalid, honeypot, bad JSON, wrong content type, cross-origin, `GET`, and the rate limit.
- With `prefers-reduced-motion`, every animation is off (sweep, ring text, float, gloss, rise, tilt) and the proof race shows its result at once.

`npm audit` reports nothing for production dependencies. It flags a moderate issue in esbuild through `drizzle-kit`, which only affects the dev tool's local server.

## Deploy to Vercel

You'll click through three dashboards: Neon (database), Vercel (hosting), and optionally Resend (email). Dashboard labels change now and then, so if a button name doesn't match exactly, look for the closest one.

### 1. Put the code on GitHub

Create an empty private repository on GitHub, then from this folder:

```bash
git add -A
```

```bash
git commit -m "Proofwork website"
```

```bash
git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
```

```bash
git push -u origin main
```

### 2. Create the database (Neon)

1. Sign in at https://console.neon.tech and click **New project**.
2. Name it `proofwork`. For region, pick the one closest to India (Asia Pacific, Singapore, unless a Mumbai region is offered). Create it.
3. On the project dashboard, click **Connect**. Keep the pooled connection selected and copy the connection string. It starts with `postgresql://` and ends with `?sslmode=require`. This is your `DATABASE_URL`.
4. Create the tables. The simplest way: open **SQL Editor** in the Neon sidebar, paste the contents of `drizzle/0000_init.sql`, and click **Run**. (Or from your computer: `DATABASE_URL="…" npm run db:migrate`.)
5. Check that **Tables** now lists `leads` and `lead_attempts`.

### 3. Create the Vercel project

1. Sign in at https://vercel.com and click **Add New… → Project**.
2. Under **Import Git Repository**, pick the repo from step 1 (connect GitHub if asked) and click **Import**.
3. Framework Preset should say **Next.js**. Leave the build and output settings alone.
4. Open **Environment Variables** and add:
   - `DATABASE_URL`: the Neon string from step 2
   - `IP_HASH_SALT`: a long random string (run `openssl rand -hex 32`, or mash the keyboard for 40+ characters)
   - `NEXT_PUBLIC_SITE_URL`: leave it out for now; add it once you have a domain
5. Click **Deploy**. The first build takes a minute or two and builds all 60 agent pages.
6. Open the `*.vercel.app` link, send yourself a test lead from the form, and check that it appears in Neon under **Tables → leads**.

Optional but worth it: in the Vercel project, go to **Settings → Functions** and set the function region to the one nearest your Neon database (Singapore, `sin1`, if Neon is in Singapore). The lead form round trip gets faster.

### 4. Email notifications (optional, Resend)

1. Sign up at https://resend.com, then **API Keys → Create API Key** (sending access is enough). Copy it.
2. In Vercel: **Settings → Environment Variables**, add `RESEND_API_KEY` and `FOUNDERS_EMAIL` (comma-separated addresses).
3. Until you verify a domain, Resend's test sender can only email the address you signed up with. To email anyone: in Resend, **Domains → Add Domain**, add the DNS records it shows, wait for **Verified**, then set `RESEND_FROM` to something like `Proofwork <leads@yourdomain.in>`.
4. Redeploy so the new variables apply: **Deployments**, the three-dot menu on the latest one, **Redeploy**.

### 5. Your domain (when you have one)

1. Vercel project → **Settings → Domains → Add**, type the domain, and follow the DNS instructions it shows.
2. Add `NEXT_PUBLIC_SITE_URL=https://yourdomain.in` under **Environment Variables** (no trailing slash), then redeploy. Canonical links, the sitemap and share images will use it.
3. Optional: submit `https://yourdomain.in/sitemap.xml` in Google Search Console.

### After launch

- Replace the placeholders listed above and remove the draft banner on the legal pages.
- Each push to `main` deploys to production. Other branches get preview URLs.
- Leads live in Neon. Browse them in the Neon **Tables** view, or run `npm run db:studio` with `DATABASE_URL` set.

## Font licences

Instrument Serif, Manrope and Space Mono are under the SIL Open Font License 1.1. The site loads them through `next/font`. The TTF copies in `assets/fonts/` are only used to draw the share images, and their licence files sit next to them.
