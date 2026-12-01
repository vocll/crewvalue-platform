# CREWVALUE — Submission Copy & Kiro-Use Write-Up

> Last updated: 2026-12-01  
> Every feature, endpoint, test result, and measurement below reflects verified, implemented behavior only.

---

## 1. Devpost Written Description (`T82` / `T85`)

### CREWVALUE — The Economics of Verified AI Work

**Tagline:** Stop measuring how much AI works. Start measuring how much verified work AI delivers.

**Category:** Frankenstein  
**Live Application URL:** https://crewvalue-dashboard.pages.dev  
**Cloud API Health Check:** https://crewvalue-api.deadwalkers008.workers.dev/health  
**Main Repository (`crewvalue-platform`):** `[TBD: publish via T80 and paste actual public GitHub URL]`  
**Connector Repository (`crewvalue-connector`):** `[TBD: publish via T80 and paste actual public GitHub URL]`  
**Demo Video:** `[TBD: upload public YouTube video (< 3 min) via T83 and paste actual URL]`

#### The Problem
AI coding agents can generate code, consume credits, and report a task complete while the resulting software still fails its acceptance conditions. When the first attempt fails, retries consume additional resources. Teams tracking only successful outputs or account-wide token totals miss how much expenditure went into failed attempts and rework before a deliverable actually passed verification.

#### Our Solution
CREWVALUE bridges local Kiro Crew execution telemetry with independent software verification and an editorial finance dashboard. It binds each work-item attempt to a dedicated app-owned Kiro session, collects direct-session usage records, evaluates the workspace using an independent allowlisted test runner rather than agent self-report, retains all failed and unaccepted attempts in cohort spend, and syncs strictly sanitised metrics to a public Cloudflare D1-backed dashboard.

#### How It Works
1. A developer defines a workspace, measurement run, and work item with an explicit Definition of Done inside CREWVALUE Connector (Kiro Crew native app).
2. Each work-item attempt allocates a dedicated app-owned Kiro session slot via `POST /api/chat` and keeps its own attempt record in local SQLite.
3. The Kiro Crew agent works inside a controlled workspace (`fixtures/crewvalue-demo-shop`).
4. CREWVALUE fetches available per-turn usage from `/api/usage/turns`, excluding subagent turns and preserving missing usage fields (`cost`, `tokens_in`, `tokens_out`) as `null` (`Unknown`) instead of coercing them to zero.
5. An external allowlisted `pytest` acceptance runner executes deterministic checks and records `suite_version`, `commit_sha`, and per-test outcomes (`acceptance_runs`, `test_results`). Agent self-report never marks a deliverable accepted.
6. Failed attempts stay permanently in work-item and cohort totals; retries allocate fresh sessions (`attempt_no = 2`, etc.) so rework expenditure is directly measurable.
7. An outbox sync service (`app/services/sync_service.py`) strips raw session keys and secrets, computes a deterministic `session_hash`, validates payloads against canonical schema v1, and pushes sanitised batches to Cloudflare Workers + D1 (`POST /v1/ingest/batch`), which powers the logged-out dashboard at https://crewvalue-dashboard.pages.dev/demo.

#### What Makes It Different
- **Verified Delivery Economics (`CPAD`):** Computes `Cost Per Accepted Deliverable = Total Observed Direct-Session Expenditure / Independently Accepted Deliverables`, retaining failed attempts and unaccepted items in total spend while counting only externally verified deliverables in the denominator.
- **Zero Financial Fabrication:** Missing fields stay `null` (`Unknown`), invalid or unavailable usage never renders as `$0.00`, and `0` accepted deliverables yields `N/A` rather than divide-by-zero or fake `$0`.
- **Two-Repo Security & Privacy Boundary:** Raw session keys (`sess_*`), bearer secrets, transcripts, and source files stay strictly inside the local `crewvalue-connector` SQLite runtime; the public `crewvalue-platform` Worker and D1 database persist opaque `session_hash` values and SHA-256 `token_hash` digests only.
- **Verified End-to-End Parity:** Backed by offline and live checks (`46` pytest tests + Ruff in connector backend, `19` Vitest tests across `8` test files + TypeScript check in Worker, SSR & route tests across all `8` dashboard routes, and live production D1/CORS/auth verification).

#### Measurement Scope and Limitations
CREWVALUE reports observed direct-session expenditure for app-owned sessions it can measure. Subagent turns are explicitly excluded, older unstamped sessions outside CREWVALUE are excluded, and missing credits/cost/token fields remain `null` (`Unknown`). CREWVALUE does not claim to measure account-wide AI spend across external tools or guarantee ROI/savings. In public recorded demo mode, the dashboard explicitly labels `Recorded session` alongside its verified Kiro Crew `0.13.1` proof capture timestamp (`2026-11-30T18:15:42Z`).

---

## 2. How Kiro Was Used (`T82`)

Kiro Crew and `.kiro/` artifacts were used across both specification-driven implementation and live native execution:

1. **Steering Rules (`.kiro/steering/`):**
   - `architecture.md`, `coding-standards.md`, and `data-integrity.md` codified the separation between local raw-session telemetry (`crewvalue-connector`) and sanitised public analytics (`crewvalue-platform`), `Decimal` / `1e-12` micro-unit precision rules, fail-closed auth defaults, and missing-data invariants.
2. **Feature Specs (`.kiro/specs/`):**
   - `accounting/`, `ingestion/`, and `dashboard/` specs (`requirements.md`, `design.md`, `tasks.md`) traced accounting formulas, idempotent outbox/ingest contracts, and Deep Forest dashboard UI requirements before implementation.
3. **Agent Hooks (`.kiro/hooks/`):**
   - `contract-alignment.kiro.hook` and `secret-hygiene-check.kiro.hook` watch contract/migration/cloud-code edits to guard schema alignment and secret hygiene across TypeScript Zod contracts and Python Pydantic models.
4. **Native Kiro Crew Connector (`crewvalue-connector`):**
   - Configured in `app.json` (`permissions` scoped to `/api/usage/turns`, `/api/chat`, and proxy endpoints) with custom agent definitions (`agents/crewvalue-worker.json`, `agents/acceptance-reviewer.json`), skill guidance (`skills/task-execution/SKILL.md`), a React/Vite ESM UI bundle (`ui/dist/index.mjs`), and a FastAPI + SQLite backend (`backend/server.py`).
5. **Verified Kiro Crew `0.13.1` Proof Run:**
   - Verified directly against a live Kiro Crew `0.13.1` host (`_proof/proof_artifacts/proof_evidence.json`), recording genuine per-turn direct-session credit consumption across two attempts (`0.1727430734660033` + `0.17393444494195687` credits, total `0.346677518408` credits, `2` attempts, `1` rework failure, `1` verified pass) seeded into D1 (`worker/seeds/0001_recorded_demo.sql`).
6. **Deterministic Guardrails:**
   - Kiro structured the workflow and ran agent tasks, while expenditure math runs deterministically (`Decimal` in Python, `1e-12` integer micro-units in TypeScript) and deliverable acceptance is strictly gated by external `pytest` execution — never an LLM judging its own output.

---

## 3. Best Kiro Crew App Description (`T84`)

**CREWVALUE Connector — Native Kiro Crew App**

CREWVALUE Connector is the native Kiro Crew application powering CREWVALUE's verified-work economics workflow. Developers create a work item with an explicit Definition of Done, launch a dedicated app-owned Kiro session per attempt, inspect per-turn direct-session usage returned by `/api/usage/turns`, run allowlisted external acceptance tests against a workspace, and retain failed-attempt and retry expenditure in local SQLite before syncing sanitised telemetry batches to the cloud dashboard.

Built with `app.json`, scoped Kiro Crew permissions, dedicated worker/reviewer agent configs (`agents/crewvalue-worker.json`, `agents/acceptance-reviewer.json`), a local FastAPI backend, and an ESM React UI (`ui/dist/index.mjs`), CREWVALUE Connector focuses strictly on reliable task-to-session attribution, independent acceptance gating, and honest coverage disclosure.

**Connector Repository URL:** `[TBD: publish crewvalue-connector via T80 and paste actual public GitHub URL]`

---

## 4. Remaining External Actions Before Submit (`T80`, `T83`–`T87`)

- [ ] `T80`: Create public GitHub repos `crewvalue-platform` and `crewvalue-connector`, push `main`, verify MIT `LICENSE` and public visibility in a logged-out browser.
- [ ] `T81`: Review captured live dashboard screenshots from `https://crewvalue-dashboard.pages.dev` (plus local Kiro Crew app screenshot if desired for slide/video).
- [ ] `T83`: Record and publicly upload `< 3 min` 1080p YouTube demo video following [`DEMO_RUNBOOK.md`](DEMO_RUNBOOK.md).
- [ ] `T84`–`T86`: Complete Devpost form (paste GitHub URLs, Pages URL, YouTube URL, Best Kiro Crew App metadata), verify eligibility/category rules, and verify judge access logged-out.
- [ ] `T87`: Run final 60-minute checklist and submit Devpost entry (confirm submitted state, not draft).
