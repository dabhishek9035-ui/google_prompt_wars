# GatherWise

**An AI-powered celebration & event planner that turns a date, a guest count and a budget into a plan you can actually use — and replans intelligently when things change.**

GatherWise helps you plan weddings, birthdays, anniversaries, college events and community gatherings. Describe your event once and get a structured, editable workspace: a budget that reconciles to the last rupee, a dated task timeline with dependencies, a vendor tracker, personalized ideas — and a planning assistant that knows your numbers.

**The differentiator: constraint-aware replanning.** Change the budget, guest count or event date and GatherWise recalculates every affected value with deterministic application logic, explains the consequences in plain language, and flags what needs attention — instead of regenerating a wall of text. Completed tasks, recorded expenses and manual edits are never erased.

> Everything monetary and every date in GatherWise is computed by tested application code. The AI contributes structure and reasoning — never arithmetic.

## Quick start

Requires **Node.js 20+**. No API key or configuration is needed — the app runs in a clearly-labeled demo mode out of the box.

```bash
git clone <your-repo-url> gatherwise   # or download and extract
cd gatherwise
npm install
npm run dev
```

Then open **http://localhost:3000**. To enable live AI, copy `.env.example` to `.env.local`, add your `GEMINI_API_KEY` (get one free at [Google AI Studio](https://aistudio.google.com/apikey)), and restart the dev server.

All commands (build, lint, typecheck, tests): see **Scripts** below.

---

## Features

- **Landing page** with a clear value proposition and a one-click sample plan (`Aarav's 30th Birthday` — 80 guests, ₹40,000) so you can explore without signing up.
- **Four-step event wizard** — event type, name, date, city, venue setting, guests, budget + currency (INR default, 10 currencies), style, priorities, dietary/accessibility needs, special requirements. Conditional fields (wedding ceremony notes, community volunteer count), inline validation, and draft persistence across refreshes.
- **Planning dashboard**
  - *Overview* — countdown, budget progress, task completion, vendor status, derived next actions, automatic plan-health checks, assumptions, risks & contingencies.
  - *Budget* — editable categories with live recalculation, planned vs recorded spending kept strictly separate, expense entry, over-budget warnings, unallocated-remainder handling with a one-click rebalance, and an allocation chart.
  - *Timeline* — dated tasks with priorities, statuses, dependencies (cycle-checked), overdue detection with catch-up suggestions, add/edit/delete.
  - *Vendors* — generic service categories with screening questions, supplier/contact/quote/status tracking. GatherWise never invents businesses or prices.
  - *Ideas* — theme, decor, food and activity suggestions explained in terms of your constraints, each with a lower-cost alternative.
  - *Assistant* — event-aware chat with quick prompts. Budget reallocations and task suggestions appear as **previews you must confirm** before anything is saved.
- **Persistence & export** — plans save to browser localStorage (versioned, schema-validated, multi-event), with JSON export and a print/save-as-PDF report.
- **Demo mode** — no API key? The app builds clearly-labeled template plans and answers assistant questions from your plan data with built-in rules. Demo content is never presented as live AI output.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router) + React 19, TypeScript strict |
| Styling | Tailwind CSS v4 + hand-rolled shadcn-style UI primitives + Lucide icons |
| AI | Google Gemini API via `@google/genai` (Interactions API with structured output, legacy fallback) |
| Validation | Zod at every trust boundary (forms, API bodies, model output, localStorage) |
| Dates | Deterministic UTC-based date-only math + date-fns formatting |
| Charts | Recharts (donut of planned allocation, dynamically imported) |
| State | React context + reducers in `PlanProvider`, debounced localStorage persistence |
| Testing | Vitest + React Testing Library (113 tests), Playwright (E2E journey against the production build) |

## Architecture & data flow

```
Browser                          Server
───────                          ──────
Wizard (Zod-validated brief)
        │  POST /api/plan
        ├──────────────────────▶  rate-limit + size cap + Zod validation
        │                         │
        │                         ▼
        │                 GEMINI_API_KEY set? ── no ──▶ template planner
        │                         │                     (labeled "template")
        │                         ▼
        │                 Gemini structured output
        │                 (JSON schema, system contract)
        │                         │
        │                         ▼
        │                 Zod planDraftSchema  ── invalid ──▶ template fallback
        │                         │
        │                         ▼
        │                 assemblePlan(): normalize weights → integer
        │                 allocations (largest remainder) → due dates from
        │                 dueDaysBefore → dependency resolution
        │                         │
        ◀────────────────────────┘
Client re-derives nothing blindly: all amounts/dates were computed
deterministically. Plan saves to localStorage; edits flow through
PlanProvider; constraint changes run replanFor{Budget,Guests,Date} and
produce change notes shown in the UI.

Assistant:  POST /api/chat  ◀── compact ChatPlanContext + recent messages
            (AI reply or rule-based demo reply; optional structured
             proposal rendered as a preview card, applied only on click)
```

**Where is the backend?** It's the Next.js server itself — there is no separate Express service or database process to run. Server-side code lives in route handlers (`app/api/plan/route.ts`, `app/api/chat/route.ts`, Node.js runtime) and everything under `lib/ai/` that they import. The server is what rate-limits requests, validates payloads with Zod, reads `GEMINI_API_KEY` from environment variables, calls Gemini, and validates its output — none of that exists in the browser bundle. When you run `npm run dev` (or deploy to Vercel), you start this server. Plans are stored in the browser's localStorage by design (no account, no database for the MVP); if real cloud persistence is added later, that's when a database service would join the architecture.

Key source layout:

```
app/                    pages + API routes (api/plan, api/chat)
components/
  ui/                   accessible primitives (Button, Field, Modal, Tabs…)
  providers/            PlanProvider — all plan mutations + persistence
  dashboard|budget|timeline|vendors|ideas|assistant|wizard|landing/
lib/
  types.ts              canonical domain model (money = integer minor units)
  budget.ts             weight normalization, largest-remainder allocation,
                        summaries, per-guest metrics
  timeline.ts           due-date computation, overdue/dependency validation
  replanning.ts         constraint-aware replanning + change notes
  planner/template.ts   deterministic per-event-type planning templates
  planner/assemble.ts   draft → consistent EventPlan (AI or template)
  planner/health.ts     plan-health checks & next actions
  ai/                   Gemini client, prompts + JSON schemas, demo assistant
  validation.ts         all Zod schemas
  storage.ts            versioned, validated localStorage persistence
  currencies.ts         currency metadata + deterministic formatting
tests/                  Vitest unit + component suites
tests/e2e/              Playwright journey
docs/RESEARCH.md        research notes & verified references
```

## Run locally

Prerequisites: **Node.js 20+** and npm.

```bash
npm install
npm run dev          # http://localhost:3000
```

The app works immediately with **no configuration** in demo mode. To enable live AI:

```bash
cp .env.example .env.local
# put your key in .env.local
```

Get a Gemini API key at [Google AI Studio](https://aistudio.google.com/apikey). `GEMINI_API_KEY` is read **server-side only** — it is never included in client bundles.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (also runs lint + typecheck via Next) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest suite (113 tests) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | Playwright journey (uses system Chrome via `channel: "chrome"`; on machines without Chrome, run `npx playwright install chromium` and drop the channel option) |
| `npm run check` | lint + typecheck + test + build |

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | no | Enables AI plan generation & assistant. Without it: labeled demo mode. Server-side only. |
| `GEMINI_MODEL` | no | Model ID (default `gemini-3.8-flash`; must be available to your key). |
| `GEMINI_TIMEOUT_MS` | no | Generation timeout, 5,000–120,000 ms (default 60,000). |

Never commit `.env.local`. Only `.env.example` (placeholders) is in the repo.

## How the core engines work

**Budget arithmetic (`lib/budget.ts`)** — the model (or template) proposes allocation *weights*; the app normalizes them to integer percentages summing to exactly 100 (largest-remainder method), then allocates the total budget in integer minor units so category amounts reconcile with the budget to the smallest currency unit. Planned amounts, recorded expenses and remaining balances are separate values; warnings fire when either planned or recorded totals exceed the budget.

**Timeline (`lib/timeline.ts`, `lib/dates.ts`)** — tasks carry relative `dueDaysBefore` offsets; calendar dates are computed with timezone-safe UTC date-only arithmetic (no DST/UTC-shift bugs). Past-due unfinished tasks are flagged overdue — never silently rescheduled — and dependency graphs are validated for unknown references and cycles.

**Constraint-aware replanning (`lib/replanning.ts`)** — budget changes rescale allocations and flag categories where recorded spending now exceeds plan; guest-count changes recompute per-guest metrics and flag guest-sensitive categories for review (amounts are *not* blindly auto-scaled — not every cost is linear); date changes recompute every deadline and call out newly overdue work and compressed runways. Every change produces a "What changed" explanation in the UI.

**AI layer (`lib/ai/`)** — prompts pin the contract (weights and day offsets, never arithmetic; no invented vendors; structured JSON). Model output is Zod-validated and semantically assembled; any failure (missing key, rate limit, timeout, malformed output) degrades to the labeled template path.

## Testing

- **113 Vitest tests** cover: allocation reconciliation and rounding dust, invalid-weight rejection, planned-vs-actual separation, date math across month/year/leap boundaries, overdue logic, dependency cycles, replanning for budget/guest/date changes, schema validation of briefs/drafts/storage, localStorage corruption tolerance, API routes (demo mode, invalid input, oversize, rate limits, AI-failure fallback), prompt construction, plan health, template/assembly invariants, and component behavior (budget recalculation, task completion, wizard validation, assistant proposal preview → apply).
- **Playwright E2E** (`tests/e2e/planning-journey.spec.ts`) walks landing → wizard → generated workspace → budget edit → task completion → assistant proposal → reload persistence, against the **production build** in demo mode.

Latest local run: `113 passed (113)` (Vitest), `2 passed (2)` (Playwright), lint clean, typecheck clean, `next build` succeeded.

## Security & privacy notes

- The Gemini key lives only in server environment variables; API routes validate every request with Zod, cap body size, and apply in-memory rate limits (plan: 6/min, chat: 20/min per IP).
- Security headers via `next.config.ts`: CSP (allow-list; `script-src` needs `'unsafe-inline'` for Next's bootstrap — a nonce-based CSP via middleware is the next hardening step), `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, restrictive `Permissions-Policy`.
- No `dangerouslySetInnerHTML` anywhere; assistant text renders through a small React-node formatter.
- localStorage holds plan data only — never API keys or secrets. Reads are schema-validated; corrupt entries are dropped, not crashed on.
- Model output is treated as untrusted: schema-validated, semantically checked, and stripped of dependency references it can't justify.
- Rate limiting is per-server-instance (in-memory) — a deliberate MVP guard, not a full DDoS defense; put a platform-level limiter in front for real traffic.
- Event details you enter stay in your browser; when AI features are enabled, the brief/plan snapshot needed for generation is sent to the configured AI provider. This is disclosed in the UI.

## Known limitations & future work

- Persistence is per-browser (localStorage); multi-device sync would add Supabase/Auth + Row Level Security.
- Vendor data is user-entered; no live vendor marketplace, availability, or booking integrations (by design — no fabricated availability is shown).
- The in-memory rate limiter is per-instance; serverless deployments reset it.
- CSP uses `'unsafe-inline'` for scripts (Next.js bootstrap); nonce-based CSP via middleware is planned.
- Chat context is capped (40 tasks, last 8 messages) — very large plans summarize rather than send everything.
- Demo-mode assistant answers common intents deterministically; open-ended reasoning needs `GEMINI_API_KEY`.

## Deployment

Deploys to Vercel (or any Node host) as a standard Next.js app:

1. Push this repo to GitHub (it's build-verified and <10 MB with no media assets).
2. Import into Vercel; add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in project env vars.
3. Deploy — no other configuration needed. Without a key, the deployment runs in labeled demo mode.

## License

MIT — see [LICENSE](LICENSE).
