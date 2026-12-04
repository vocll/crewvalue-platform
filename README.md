# CREWVALUE Platform

**The Economics of Verified AI Work — Stop measuring how much AI works. Start measuring how much verified work AI delivers.**

> **Live Demo & Companion Repository**
> - **Live Public Dashboard (No Login):** https://crewvalue-dashboard.pages.dev/demo
> - **Live Cloud API Health:** https://crewvalue-api.deadwalkers008.workers.dev/health
> - **Native Kiro Crew App (`crewvalue-connector`):** https://github.com/vocll/crewvalue-connector

`crewvalue-platform` hosts the public/cloud half of CREWVALUE:
- **`worker/`** — TypeScript + Hono API on Cloudflare Workers backed by Cloudflare D1 (`migrations/0001_initial_schema.sql`).
- **`dashboard/`** — Logged-out public React + Tailwind CSS + Recharts dashboard built with the Deep Forest editorial finance design system.
- **`shared/contracts/`** — Canonical schema v1 TypeScript types, sample batch, and immutable proof snapshot (`recorded_demo_snapshot.json`).
- **`.kiro/`** — Architectural steering documents, feature specs (`accounting`, `ingestion`, `dashboard`), and verification hooks.
- **`docs/`** — Demo script and rehearsal runbook ([`DEMO_RUNBOOK.md`](docs/DEMO_RUNBOOK.md)).

## Architecture & Guarantees

```text
CPAD = Total observed direct-session expenditure across cohort (credits)
       / Number of independently accepted deliverables
```

1. **Direct-session attribution only:** Excludes subagent turns and keeps missing metrics as `null` (`Unknown`), never coerced to `0`.
2. **Failed & reworked attempts stay inside cohort spend:** Retrying a failing deliverable adds its prior session expenditure to both the work item and cohort totals.
3. **Independent acceptance gating:** Agent self-report never marks a deliverable accepted. Acceptance requires a persisted passing allowlisted verification run (`id`, `suite_version`, `commit_sha`, `status = passed`).
4. **Zero secret leakage:** Cloud APIs and D1 store opaque `session_hash` and hashed workspace tokens (`token_hash`) only — never raw session keys, transcripts, source files, or bearer secrets.
5. **Honest public demo mode:** Public `/demo` calls `GET /v1/demo/summary` unauthenticated and displays `Recorded session` with capture timestamp unless genuinely live.

## Cloud Worker API (`worker/`)

| Method | Route | Auth | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | Diagnostic health probe (no secrets) |
| `POST` | `/v1/workspaces` | Optional `X-Provision-Secret` | Register workspace; returns random `cvw_` token once and persists SHA-256 `token_hash` |
| `POST` | `/v1/ingest/batch` | `Authorization: Bearer` | Atomic, idempotent ingestion of sanitised schema v1 batches |
| `GET` | `/v1/demo/summary` | Public | Curated `is_public_demo = 1` cohort summary (`recorded` mode) |
| `GET` | `/v1/workspaces/:id/summary` | `Authorization: Bearer` | Authenticated private workspace summary |

### Local Worker Development & Testing

```bash
cd worker
cp .dev.vars.example .dev.vars
npm install
npm run typecheck
npm test
npx wrangler deploy --dry-run
```

## Public Dashboard (`dashboard/`)

Routes under `/demo`:
- `/demo` — Executive KPIs (`CPAD`, total direct spend, accepted deliverables, rework count), coverage notice, and chronological activity timeline
- `/demo/runs` — Measurement runs & goal completion summary
- `/demo/work-items` — Filterable work-item catalog with expenditure & coverage states
- `/demo/work-items/:id` — Ordered attempt sequence, per-turn usage tables, and inspectable Acceptance Evidence Drawer
- `/demo/analytics` — Rework vs delivery stacked bar chart, actual returned `model` breakdown, within-cohort comparison, and formula-safe CSV export
- `/demo/evidence` — Unified acceptance suite/commit/test ledger
- `/demo/coverage` — Direct-session boundaries, excluded subagents, historical caveats, and session counts

### Local Dashboard Development & Verification

```bash
cd dashboard
cp .env.example .env
npm install
npm run build
npm test
npm run dev
```

## Production Deployment Summary (Cloudflare)

1. Provision D1 (`wrangler d1 create crewvalue-production`), update `database_id` in [`worker/wrangler.jsonc`](worker/wrangler.jsonc), and apply [`worker/migrations/0001_initial_schema.sql`](worker/migrations/0001_initial_schema.sql) and optionally [`worker/seeds/0001_recorded_demo.sql`](worker/seeds/0001_recorded_demo.sql).
2. Configure Worker `CORS_ORIGIN` and optional `PROVISION_SECRET` via `wrangler secret put`.
3. Deploy Worker (`cd worker && npm run deploy`).
4. Build Dashboard with `VITE_API_BASE_URL=<worker-url>` and deploy `dashboard/dist` to Cloudflare Pages.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`LICENSE`](LICENSE).
