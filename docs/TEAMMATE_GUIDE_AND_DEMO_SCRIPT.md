# CREWVALUE — Teammate Onboarding, Cross-Platform Setup & Demo Recording Guide

> **Quick Links**
> - **Public Dashboard:** https://crewvalue-dashboard.pages.dev/demo
> - **Cloud Worker Health:** https://crewvalue-api.deadwalkers008.workers.dev/health
> - **Main Platform Repo:** https://github.com/vocll/crewvalue-platform
> - **Native Connector Repo:** https://github.com/vocll/crewvalue-connector
> - **Related Docs:** [`DEMO_RUNBOOK.md`](DEMO_RUNBOOK.md) · [`SUBMISSION_COPY.md`](SUBMISSION_COPY.md) · [`README.md`](../README.md)

---

## 1. Quick Understanding (Plain English, 60 Seconds)

**One-liner:**  
**CREWVALUE — The Economics of Verified AI Work.** Stop measuring how much AI works; start measuring how much **verified** work AI delivers.

### Why does this exist?
AI coding agents can generate code, consume credits, and report *"Task complete!"* even while the software still fails its acceptance tests. When the developer retries, Attempt #1’s wasted credits often disappear from simple summaries. Teams cannot easily answer: *"How many credits did it actually take—including failed retries—to ship one independently verified feature?"*

### What does CREWVALUE do?
CREWVALUE acts as a **financial ledger + QA auditor for AI coding work**, split into two repositories:

1. **`crewvalue-connector` (Local Kiro Crew Native App):**
   Runs inside Kiro Crew (`React UI` + local `FastAPI / SQLite` backend). For each coding task attempt, it creates **one isolated app-owned Kiro session**, retrieves direct-session turn credits from Kiro Crew, runs an **independent external `pytest` verification suite** (the agent cannot grade its own work), keeps failed-attempt spend in the books, and syncs strictly sanitised metrics to the cloud.
2. **`crewvalue-platform` (Public Cloud API + Web Dashboard):**
   Runs on Cloudflare Workers, D1 (SQLite), and Cloudflare Pages (`https://crewvalue-dashboard.pages.dev`). Anyone can open `/demo` without logging in to inspect **CPAD (Cost Per Accepted Deliverable)**, rework spend vs passing spend, test evidence, and explicit measurement caveats.

### The Core Formula
```text
CPAD = Total observed direct-session expenditure across cohort (failed + passed attempts)
       / Number of independently accepted deliverables
```

In our captured Kiro Crew `0.13.1` proof cohort (`crewvalue-demo-shop`, captured `30 Nov 2026, 23:45:42 IST`):
- **Attempt #1** failed `pytest` (`0.1727` credits spent).
- **Attempt #2** ran in a separate dedicated session and passed `pytest` (`0.1739` credits spent).
- **Total Cohort CPAD = `0.3467 credits`** (`0.1727 + 0.1739` retained — failed spend is never hidden).

---

## 2. Functionality-by-Functionality Walkthrough

### A. CREWVALUE Connector (`6` Tabs inside Kiro Crew)

Defined in `crewvalue-connector/app.json` and `crewvalue-connector/ui/src/App.tsx`:

1. **`1. Workspace` (`WorkspaceScreen`)**  
   Creates a local workspace in SQLite (`POST /api/workspaces`) and optionally pairs with the Cloudflare Worker (`POST /v1/workspaces`) to receive a one-time `cvw_` bearer token.
2. **`2. Task Launcher` (`TaskLauncherScreen`)**  
   Creates a measurement **Run** and **Work Items** (`POST /api/runs`, `POST /api/work-items`) with an explicit **Definition of Done**.
3. **`3. Execution` (`ExecutionScreen`)**  
   Launches an attempt (`POST /api/attempts`). Enforces **1:1 session attribution**: creates one app-owned Kiro Crew slot (`crewvalue-connector-*` via `POST /api/chat`) per attempt so retries receive separate sessions.
4. **`4. Verification` (`VerificationScreen`)**  
   Executes an **allowlisted external test suite** (`task-a-pytest`, `task-b-pytest`, `full-pytest`) via `POST /api/attempts/{attempt_id}/acceptance` inside `fixtures/crewvalue-demo-shop`. Records `suite_version`, git `commit_sha`, and individual test outcomes (`acceptance_runs`, `test_results`). Agent self-report never marks a deliverable `accepted`.
5. **`5. Usage` (`UsageScreen`)**  
   Collects per-turn direct-session telemetry from `/api/usage/turns` (`POST /api/attempts/{attempt_id}/usage`). Excludes subagent turns and keeps missing fields (`cost`, `tokens_in`, `tokens_out`) as `null` (`Unknown`), never coerced to `0`.
6. **`6. Cloud Sync` (`SyncScreen`)**  
   Reads queued batches from local `sync_outbox` (`GET /api/sync/status`), delivers sanitised JSON batches over HTTPS (`POST /v1/ingest/batch`) with bounded exponential backoff (`5s`–`300s`, capped at `8` retries), and supports manual retries (`POST /api/sync/retry`).

### B. Public Cloud Dashboard (`7` Routes at `https://crewvalue-dashboard.pages.dev`)

1. **`/demo` (Overview):** Hero **CPAD** KPI card (`0.3467 credits`), Observed Direct Expenditure, Accepted Deliverables (`1 / 1`), Failed Attempts / Rework (`1`), Coverage Notice banner, `Recorded session disclosure`, Deliverable Attribution Summary table, and chronological Activity Timeline.
2. **`/demo/runs` (Projects / Runs):** Measurement runs with completion timestamps (IST), work-item counts, and total credits.
3. **`/demo/work-items` (Work Items):** Filterable deliverable catalog (`Accepted`, `Rejected`, `Pending`) with attempt counts and accepted commit SHAs.
4. **`/demo/work-items/wi-task-a` (Work Item Detail):** Ordered attempt cards showing Attempt #1 (`failed`, `0.1727 credits`) and Attempt #2 (`completed`, `0.1739 credits`), turn usage tables, and **Inspect Proof** button opening the **Acceptance Evidence Drawer** with individual `pytest` assertions.
5. **`/demo/analytics` (Analytics):** Stacked Recharts bar chart splitting **Failed / Rework Attempts** vs **Completed / Passing Attempts**, **Direct-Session Model Breakdown**, **Within-Cohort Task Comparison**, and **Export Sanitised CSV** (formula-injection safe).
6. **`/demo/evidence` (Acceptance Evidence):** Filterable audit ledger across all verification runs and commit SHAs.
7. **`/demo/coverage` (Coverage & Caveats):** Explicit disclosures of telemetry boundaries (direct-session-only, subagents excluded, historical unstamped sessions excluded, missing metrics preserved as `Unknown`) and security guarantees.

---

## 3. Technical Brief

### Two-Repository Trust & Privacy Boundary
- **Local Trust Zone (`crewvalue-connector`):** Keeps raw Kiro session keys (`sess_*`), bearer tokens, workspace paths, raw logs, and local SQLite (`backend/data/crewvalue_connector.db`) strictly on the developer machine. `/api/*` routes enforce **fail-closed HMAC authentication** (`X-KiroCrew-Proxy-V2`) unless `CREWVALUE_ALLOW_LOCAL_DEV=true` is explicitly set for standalone local dev.
- **Public Cloud Zone (`crewvalue-platform`):** Receives **no raw session keys, secrets, transcripts, or source files**. Before queuing to `sync_outbox`, Python hashes `session_key -> session_hash` (SHA-256), validates `IngestBatchRequest` (Pydantic), and runs `find_forbidden_cloud_fields()`. The Cloudflare Worker validates a second Zod + redaction layer (`worker/src/security/redaction.ts`), stores only SHA-256 `token_hash` digests in D1, and enforces strict tenant isolation.

### Accounting Precision & Integrity
- **Python Backend (`app/services/accounting.py`):** Exact fixed-precision `Decimal` arithmetic (`ROUND_HALF_UP` at display only).
- **Cloudflare Worker (`src/services/summaryBuilder.ts`):** Sums `credits` in $10^{-12}$ integer micro-units before serialising `SummaryResponse` (`schema_version = 1`).
- **Idempotency:** Batches carry deterministic content-addressed `batch_id` / `idempotency_key`; repeated batch deliveries or monotonic `snapshot_version` refreshes never double-count turns (`UNIQUE(attempt_id, ordinal)`).
- **Non-Zero-Fill Policy:** Missing usage forces `coverage_status` to `partial` or `unavailable` (`null` -> `Unknown`), and `0` accepted deliverables yields `CPAD = N/A`.

### Tech Stack Summary
| Layer | Stack | Location / Port |
|---|---|---|
| Native Kiro Crew UI | React 18, TypeScript, Vite (`ui/dist/index.mjs`), `@kirocrew/app-sdk` | Host plugin in Kiro Crew |
| Connector Backend | Python 3.12+ / 3.14, FastAPI, Uvicorn, Pydantic v2, `httpx`, SQLite | `127.0.0.1:9100` |
| Cloud API | TypeScript, Hono, Zod on Cloudflare Workers + D1 (`SQLite`) | `https://crewvalue-api.deadwalkers008.workers.dev` |
| Public Dashboard | React 18, Tailwind CSS, Recharts, React Router v6 on Cloudflare Pages | `https://crewvalue-dashboard.pages.dev` |

---

## 4. Quick Setup & Verification Guide

> **Folder Layout Rule:** Clone **both** repositories side-by-side inside the same parent directory (`crewvalue/`) so cross-repo contract and E2E tests resolve `../crewvalue-platform/worker`.

### A. Windows Setup Guide (PowerShell)

**Prerequisites:** Git, Node.js 20+ LTS, Python 3.12+, and `uv` (`powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`).

#### 1. Clone Both Repositories
```powershell
mkdir crewvalue
cd crewvalue
git clone https://github.com/vocll/crewvalue-platform.git
git clone https://github.com/vocll/crewvalue-connector.git
```

#### 2. Platform Worker & Dashboard (`crewvalue-platform`)
```powershell
# Worker typecheck + Vitest D1/security tests
cd crewvalue-platform\worker
copy .dev.vars.example .dev.vars
npm ci
npm run typecheck
npm test

# Dashboard build + SSR route tests
cd ..\dashboard
copy .env.example .env
# Optional: set VITE_API_BASE_URL=https://crewvalue-api.deadwalkers008.workers.dev in .env
npm ci
npm run build
npm test
npm run dev
# Opens http://localhost:5173/demo
```

#### 3. Connector Backend & UI (`crewvalue-connector`)
```powershell
cd ..\..\crewvalue-connector\backend
copy .env.example .env
uv sync
uv run ruff check app tests scripts server.py
uv run pytest -v
```

> **Windows Launch Note:** In `backend/server.py`, the bare-python fallback re-exec points to `.venv/bin/python`. On Windows PowerShell, always start `server.py` through `uv` or `.venv\Scripts\python.exe` so `fastapi` and `uvicorn` load directly:
```powershell
$env:CREWVALUE_ALLOW_LOCAL_DEV = "true"
uv run python server.py
# Or: .venv\Scripts\python.exe server.py
# Verify in a 2nd terminal: Invoke-RestMethod http://127.0.0.1:9100/health
```

Build Connector UI and check fixture baseline tests:
```powershell
cd ..\ui
npm ci
npm run typecheck
npm run build

cd ..\fixtures\crewvalue-demo-shop
..\..\backend\.venv\Scripts\pytest.exe tests\test_baseline.py -v
```

---

### B. macOS Setup & Pre-Demo Script (`zsh`)

Run this pre-demo smoke script before recording to verify production Cloudflare endpoints, all 8 dashboard routes, and local automated tests:

```zsh
#!/bin/zsh
set -euo pipefail

# Run from parent folder containing crewvalue-platform/ and crewvalue-connector/
ROOT="$(pwd)"

echo "1. Verifying live Cloudflare Worker & public Demo API..."
curl -fsS "https://crewvalue-api.deadwalkers008.workers.dev/health" && echo ""
curl -fsS "https://crewvalue-api.deadwalkers008.workers.dev/v1/demo/summary" | python3 -c "
import json, sys
d = json.load(sys.stdin)
assert d['mode'] == 'recorded'
assert d['cohort']['workspace_id'] == 'ws-recorded-demo-01'
print('Demo summary OK:', d['cohort']['workspace_name'], 'CPAD=', d['metrics']['cpad'])
"

echo "2. Verifying live Cloudflare Pages routes return HTTP 200..."
for r in "" "/demo" "/demo/runs" "/demo/work-items" "/demo/work-items/wi-task-a" "/demo/analytics" "/demo/evidence" "/demo/coverage"; do
  code=$(curl -sS -o /dev/null -w "%{http_code}" "https://crewvalue-dashboard.pages.dev${r}")
  echo "  ${r:-/} -> HTTP $code"
  [[ "$code" == "200" ]]
done

echo "3. Running Worker, Dashboard, and Connector tests..."
(cd "$ROOT/crewvalue-platform/worker" && npm run typecheck && npm test)
(cd "$ROOT/crewvalue-platform/dashboard" && npm run build && npm test)
(cd "$ROOT/crewvalue-connector/backend" && uv run --offline ruff check app tests scripts server.py && uv run --offline pytest -q)

echo "READY TO RECORD!"
```

Optional standalone local Connector backend launch on macOS:
```zsh
cd crewvalue-connector/backend
CREWVALUE_ALLOW_LOCAL_DEV=true CREWVALUE_CLOUD_URL="https://crewvalue-api.deadwalkers008.workers.dev" uv run --offline python server.py
# Health: curl http://127.0.0.1:9100/health | Docs: http://127.0.0.1:9100/docs
```

---

## 5. Demo Video Recording Guide & Script (`Target: 2:50`, Strict Limit `< 3:00`)

### Recording Settings
- **Resolution:** `1920 × 1080` (16:9), **30 FPS**, **MP4 (H.264)** via OBS Studio or macOS screen recorder.
- **Browser Setup:** Open an **Incognito (logged-out) browser window** at `1920 × 1080` so judges verify zero-auth public access on `https://crewvalue-dashboard.pages.dev/demo`.
- **Honesty Rule:** Explicitly point out the **`Recorded session`** badge and `30 Nov 2026, 23:45:42 IST` capture timestamp rather than claiming recorded data is a live session.

### Shot-by-Shot Timing & Narration Script

| Timestamp | Route / Visual Cue | Spoken Script |
|---|---|---|
| **0:00–0:12** | `/demo` Overview (highlight **CPAD `0.3467 credits`**, **Accepted Deliverables `1 / 1`**, **Failed Attempts `1`**) | *"An AI coding agent can write code, consume credits, and claim a task is complete—while still failing its tests. When you retry, those wasted credits often vanish from simple summaries. CREWVALUE fixes that. It stops measuring how much AI works, and starts measuring how much **verified** work AI delivers."* |
| **0:12–0:38** | Quick glance at `crewvalue-connector` repo (`app.json`, `agents/`, `backend/`), then return to `/demo` pointing at **`Recorded session`** badge + timestamp | *"CREWVALUE connects a native Kiro Crew application—CREWVALUE Connector—to a public Cloudflare Workers and D1 dashboard. Notice this public view is clearly labelled **Recorded session**, captured from a genuine Kiro Crew execution at `23:45 IST` on `30 November`. Every attempt binds to one isolated Kiro session, is checked by external `pytest` suites, and syncs without exposing raw session keys or source code."* |
| **0:38–1:35** | Click **Task A: Implement product-status filtering** (`/demo/work-items/wi-task-a`). Hover Attempt #1 -> click **Inspect Proof** (`proof-01-fail`), close -> hover Attempt #2 (`44084224...`) -> click **Inspect Proof** (`proof-02-pass`), close. Point at top **`0.3467 credits`** card. | *"Let's inspect Task A inside the demo shop cohort. On **Attempt #1**, CREWVALUE created a dedicated Kiro session and recorded `0.1727` direct-session credits over 245 seconds. When our external allowlisted `pytest` runner verified the code—not the agent grading itself—both status filtering tests failed (`proof-01-fail`), so the deliverable stayed unaccepted. On **Attempt #2**, CREWVALUE allocated a fresh session (`0.1739` credits), the fix ran, and `pytest` passed all three checks (`proof-02-pass`). Look at total work-item spend: **`0.3467 credits`**—Attempt #1's failure stays permanently in total cost."* |
| **1:35–2:10** | Click **Analytics** (`/demo/analytics`) showing stacked Rework vs Passing bar chart, `auto` model table, and **Export Sanitised CSV**. Click **Acceptance Evidence** (`/demo/evidence`). | *"On **Analytics**, engineering leaders see failed rework vs passing spend stacked side by side, actual model distribution, and formula-safe CSV export. And **Acceptance Evidence** connects every credit directly to commit SHAs and external test assertions."* |
| **2:10–2:38** | Click **Coverage & Caveats** (`/demo/coverage`). Highlight `Telemetry Scope & Boundaries` & `Security & Verification Guarantees`. | *"On **Coverage & Caveats**, CREWVALUE enforces direct-session-only attribution, excludes subagent turns, blocks self-reported acceptance, strips raw session keys before Cloudflare D1 sync, and keeps missing metrics as **Unknown**—never silently filled with zero."* |
| **2:38–2:50** | Click **Overview** (`/demo`) back to hero CPAD card and hold cleanly. | *"By uniting isolated Kiro Crew sessions, deterministic accounting, and independent test evidence, CREWVALUE turns AI coding activity into auditable delivery economics—measuring the cost of verified software, not the appearance of progress."* |
