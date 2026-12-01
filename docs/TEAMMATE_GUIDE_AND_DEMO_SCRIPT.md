# CREWVALUE — Complete Beginner Onboarding, Windows/macOS Setup & Demo Guide

> **Start Here If You Have Never Seen Kiro, Kiro Crew, Cloudflare Workers, or This Project Before.**
>
> - **Live Public Dashboard (Open Now — Zero Install):** https://crewvalue-dashboard.pages.dev/demo
> - **Live Cloud API Health Check:** https://crewvalue-api.deadwalkers008.workers.dev/health
> - **Main Platform Repo (`crewvalue-platform`):** https://github.com/vocll/crewvalue-platform
> - **Native Connector Repo (`crewvalue-connector`):** https://github.com/vocll/crewvalue-connector
> - **Related Docs:** [`DEMO_RUNBOOK.md`](DEMO_RUNBOOK.md) · [`SUBMISSION_COPY.md`](SUBMISSION_COPY.md) · [`README.md`](../README.md)

---

## 0. Glossary: What Are All These Tools? (From Zero)

If you have never worked with Kiro, Cloudflare Workers, or `uv`, read this table first so every word in the setup makes sense:

| Term | What It Actually Is | How CREWVALUE Uses It |
|---|---|---|
| **Kiro** | An AI software development IDE and spec-driven agent platform (built around structured `.kiro/` specs, steering rules, hooks, and agents). | Used to plan and build CREWVALUE (`steering/`, `specs/`, `hooks/`) and run AI coding sessions cleanly. |
| **`.kiro/` folder** | A folder at the root of `crewvalue-platform/` storing our design specs, architectural rules (`steering/`), and automation checks (`hooks/`). | Required hackathon artifact showing structured spec-driven engineering with Kiro. |
| **Kiro Crew (`kiro-crew`)** *(sometimes misheard as "crawler" / "crew")* | A desktop agent host/orchestrator (version `0.13.1`) that manages AI coding chat sessions, subagents, per-turn credit telemetry (`/api/usage/turns`), and plugins ("Crew Apps"). | Acts as the runtime host that installs `crewvalue-connector` as a native plugin app via `app.json`. |
| **CREWVALUE Connector (`crewvalue-connector`)** | **Our local plugin app** that plugs into Kiro Crew. Has a React UI (`ui/dist/index.mjs`) and a local Python **FastAPI** backend (`127.0.0.1:9100`) with a local **SQLite** database. | Creates 1 dedicated Kiro session per coding attempt, fetches turn credits, runs real `pytest` checks, and syncs clean metrics to the cloud. |
| **Cloudflare Workers + Hono** | Serverless JavaScript/TypeScript backend running on Cloudflare's edge (`worker/`). Hono is the lightweight API router (similar to Express/FastAPI). | Hosts our public/cloud API (`POST /v1/workspaces`, `POST /v1/ingest/batch`, `GET /v1/demo/summary`). |
| **Cloudflare D1** | Serverless SQLite database attached directly to our Cloudflare Worker (`crewvalue-production`). | Stores sanitised runs, work items, attempts, usage turns, acceptance test results, and hashed tokens in the cloud. |
| **Cloudflare Pages** | Static frontend hosting for our public React dashboard (`dashboard/dist`). | Hosts `https://crewvalue-dashboard.pages.dev` so anyone (including judges) can browse `/demo` without logging in. |
| **Wrangler** | Cloudflare's official CLI tool (`npx wrangler ...`). | Used to run the Worker locally (`npm run dev`), apply D1 SQL migrations, and deploy to Cloudflare. |
| **`uv`** | Fast modern Python package & virtual environment manager (replaces manual `pip` + `venv` setup). | Installs Python dependencies from `uv.lock` cleanly and runs `pytest` / `ruff` / FastAPI (`uv run ...`). |
| **FastAPI + Uvicorn** | Python web API framework + server running locally inside `crewvalue-connector/backend`. | Exposes local endpoints (`/api/workspaces`, `/api/runs`, `/api/attempts`, `/docs` Swagger UI) for the Connector UI. |

---

## 1. Quick Understanding (Plain English, 60 Seconds)

**One-liner:**  
**CREWVALUE — The Economics of Verified AI Work.** Stop measuring how much AI works; start measuring how much **verified** work AI delivers.

### Why does this exist?
AI coding agents can generate code, burn credits, and claim *"Task complete!"* while the code still fails its acceptance tests. When the developer retries, Attempt #1’s wasted credits often get forgotten or lost in generic usage charts. Teams cannot easily tell: *"How many credits did it actually take—including failed retries—to ship one verified feature?"*

### What does CREWVALUE do?
Think of CREWVALUE as a **financial ledger + QA auditor for AI coding work**:

```text
  [ Developer inside Kiro Crew Desktop ]
        │
        ▼  Creates Work Item + Definition of Done
  [ CREWVALUE Connector (Local Python + SQLite) ]
        ├──► 1. Opens ONE dedicated Kiro session per attempt (POST /api/chat)
        ├──► 2. Collects direct-session turn credits (/api/usage/turns, subagents excluded)
        ├──► 3. Runs external allowlisted pytest suite on crewvalue-demo-shop
        │       (LLM self-report CANNOT mark a task accepted!)
        ├──► 4. Keeps failed Attempt #1 cost in totals; Attempt #2 gets a fresh session
        └──► 5. Strips raw session keys & secrets -> HTTPS POST /v1/ingest/batch
                                                        │
                                                        ▼
  [ CREWVALUE Platform (Cloudflare Worker + D1 + Pages) ]
        └──► Public logged-out Dashboard: https://crewvalue-dashboard.pages.dev/demo
             Shows CPAD, Rework vs Passing Spend, Acceptance Evidence & Caveats
```

### The Core Formula
```text
CPAD = Total observed direct-session expenditure across cohort (failed + passed attempts)
       / Number of independently accepted deliverables
```

In our recorded Kiro Crew `0.13.1` proof cohort (`crewvalue-demo-shop`, captured `30 Nov 2026, 23:45:42 IST`):
- **Attempt #1** failed `pytest` (`0.1727` credits spent, `245.937 s`).
- **Attempt #2** got a separate fresh session and passed `pytest` (`0.1739` credits spent, `212.731 s`).
- **Total Cohort CPAD = `0.3467 credits`** (`0.1727 + 0.1739` — Attempt #1's failure stays inside total spend).

---

## 2. Functionality-by-Functionality Walkthrough

### A. CREWVALUE Connector (`6` Tabs inside Kiro Crew)

Defined in `crewvalue-connector/app.json` and `crewvalue-connector/ui/src/App.tsx`:

1. **`1. Workspace` (`WorkspaceScreen`)**  
   Creates a local workspace in SQLite (`POST /api/workspaces`) and optionally pairs it with the Cloudflare Worker (`POST /v1/workspaces`) to receive a one-time `cvw_` bearer token.
2. **`2. Task Launcher` (`TaskLauncherScreen`)**  
   Creates a measurement **Run** and **Work Items** (`POST /api/runs`, `POST /api/work-items`) with an explicit **Definition of Done**.
3. **`3. Execution` (`ExecutionScreen`)**  
   Launches an attempt (`POST /api/attempts`). Enforces **1:1 session attribution**: creates one app-owned Kiro Crew slot (`crewvalue-connector-*` via `POST /api/chat`) per attempt so retries never reuse the old session.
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

### Three Ways to Run CREWVALUE
1. **View Live Cloud Demo (Zero Install):** Open https://crewvalue-dashboard.pages.dev/demo in any browser.
2. **Run Full Local Stack Without Kiro Crew (Standalone Dev Mode):** Run Worker (`localhost:8787`), Dashboard (`localhost:5173`), and Connector FastAPI (`localhost:9100` with `CREWVALUE_ALLOW_LOCAL_DEV=true`). You can test every API endpoint via `http://127.0.0.1:9100/docs`, run `pytest` acceptance checks, and run all automated test suites. *(Note: Launching a real AI chat session via `POST /api/attempts` requires an active Kiro Crew host on `127.0.0.1:5476`.)*
3. **Run Inside Kiro Crew Desktop (`app.json` Native Mode):** Kiro Crew discovers `crewvalue-connector/app.json`, starts `backend/server.py` automatically with `KIROCREW_PROXY_SECRET` and `KIROCREW_GATEWAY_ORIGIN`, verifies HMAC headers, and embeds `ui/dist/index.mjs` at `/apps/crewvalue-connector`.

---

## 4. Complete Setup Guide From Scratch (Windows + macOS)

### Where to Place Both Repositories (Folder Layout Map)

You **must** place both repositories side-by-side inside the same parent directory (`crewvalue/` on Windows, or `kiroween-impl/` on macOS). Do **not** nest one repo inside the other, and do **not** put them in separate unrelated folders—cross-repo contract and E2E integration tests in `crewvalue-connector/backend/tests/` resolve `../../crewvalue-platform/worker` relative to the parent directory.

```text
crewvalue/                                  <-- Shared parent folder (e.g. C:\dev\crewvalue or ~/kiroween-impl)
├── crewvalue-platform/                     <-- Repo 1: Cloud API + Dashboard + .kiro specs
│   ├── .kiro/                              <-- Specs, steering rules, hooks
│   ├── shared/contracts/                   <-- Canonical TypeScript types + recorded snapshot JSON
│   ├── worker/                             <-- Terminal 1: Cloudflare Worker API (Port 8787)
│   └── dashboard/                          <-- Terminal 2: Public React Dashboard (Port 5173)
│
└── crewvalue-connector/                    <-- Repo 2: Kiro Crew Native App
    ├── app.json                            <-- Native app manifest for Kiro Crew Desktop
    ├── ui/                                 <-- Connector React plugin -> builds ui/dist/index.mjs
    ├── backend/                            <-- Terminal 3: Python FastAPI + SQLite (Port 9100)
    └── fixtures/crewvalue-demo-shop/       <-- Target demo Python repo checked by pytest
```

**Order & What Runs From Where:**

| Step / Terminal | Repo & Exact Folder | Command Purpose | Local URL / Output |
|---|---|---|---|
| **Install First** | `crewvalue-platform/worker/` | Installs `esbuild` + Wrangler needed by Worker AND Connector tests | `node_modules/` + local D1 |
| **Terminal 1** | `crewvalue-platform/worker/` | Runs Cloud API + local D1 SQLite emulator | `http://127.0.0.1:8787` |
| **Terminal 2** | `crewvalue-platform/dashboard/` | Runs Public Web Dashboard (`VITE_API_BASE_URL` -> Worker) | `http://localhost:5173/demo` |
| **Build UI Once** | `crewvalue-connector/ui/` | Compiles host plugin bundle for Kiro Crew | `ui/dist/index.mjs` |
| **Terminal 3** | `crewvalue-connector/backend/` | Runs Connector FastAPI + SQLite (`CREWVALUE_ALLOW_LOCAL_DEV=true`) | `http://127.0.0.1:9100/docs` |

---

### Part A — Windows From-Scratch Setup (PowerShell)

#### Step 1: Install Required Tools (One-Time Setup)
Open **PowerShell** and check/install the 4 prerequisites:

1. **Git:** Download from https://git-scm.com/download/win (or run `winget install --id Git.Git -e`).
2. **Node.js 20+ LTS (includes `npm`):** Download from https://nodejs.org (or run `winget install OpenJS.NodeJS.LTS`).
3. **Python 3.12+:** Download from https://www.python.org/downloads/windows/ (**check "Add Python to PATH"** during install, or run `winget install Python.Python.3.12`).
4. **`uv` (Python environment manager):**
   ```powershell
   powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
   ```
5. **Close and reopen PowerShell**, then verify all 4 tools respond:
   ```powershell
   git --version
   node -v
   npm -v
   python --version
   uv --version
   ```

#### Step 2: Clone Both Repositories Side-by-Side
> **Critical:** Clone both repos into the **same parent folder** (`crewvalue\`) so cross-repo contract tests find `..\crewvalue-platform\worker`.

```powershell
mkdir C:\dev\crewvalue
cd C:\dev\crewvalue
git clone https://github.com/vocll/crewvalue-platform.git
git clone https://github.com/vocll/crewvalue-connector.git
```

#### Step 3: Set Up, Seed & Test the Cloud Platform Locally (`crewvalue-platform`)

**3a. Worker API (`worker/`)**
```powershell
cd C:\dev\crewvalue\crewvalue-platform\worker
copy .dev.vars.example .dev.vars
npm ci
npm run typecheck
npm test

# Create local D1 SQLite emulator DB and load the recorded proof dataset:
npx wrangler d1 migrations apply crewvalue-production --local
npx wrangler d1 execute crewvalue-production --local --file=seeds/0001_recorded_demo.sql
```

**3b. Public Dashboard (`dashboard/`)**
```powershell
cd C:\dev\crewvalue\crewvalue-platform\dashboard
copy .env.example .env
npm ci
npm run build
npm test
```
> By default `.env` points `VITE_API_BASE_URL=http://127.0.0.1:8787` (local Worker). To point your local dev dashboard at the **live production Worker**, edit `.env` to:
> `VITE_API_BASE_URL=https://crewvalue-api.deadwalkers008.workers.dev`

#### Step 4: Set Up & Test the Connector (`crewvalue-connector`)

**4a. Python Backend (`backend/`)**
> **Run `crewvalue-platform\worker` (`npm ci`) BEFORE running backend tests**, because cross-repo E2E tests compile the Worker via `esbuild`.
```powershell
cd C:\dev\crewvalue\crewvalue-connector\backend
copy .env.example .env
uv sync
uv run ruff check app tests scripts server.py
uv run pytest -v
```
> **Windows `esbuild` note:** `test_outbox_worker_contract.py` and `test_cloud_sync_e2e.py` invoke `crewvalue-platform\worker\node_modules\.bin\esbuild`. If Windows raises `[WinError 193]` on the POSIX `.bin\esbuild` shim, run the local unit/API/invariant suite with:
> `uv run pytest -v -k "not outbox_worker_contract and not cloud_sync_e2e"`

**4b. Connector UI Bundle (`ui/`) & Demo Fixture (`fixtures/crewvalue-demo-shop/`)**
```powershell
cd C:\dev\crewvalue\crewvalue-connector\ui
# ui\.npmrc already sets legacy-peer-deps=true for host-provided @kirocrew/app-sdk
npm ci
npm run typecheck
npm run build

cd C:\dev\crewvalue\crewvalue-connector\fixtures\crewvalue-demo-shop
..\..\backend\.venv\Scripts\pytest.exe tests\test_baseline.py -v
```

#### Step 5: Run All Services Locally on Windows (3 PowerShell Windows)

- **Terminal 1 — Local Worker API (`http://127.0.0.1:8787`):**
  ```powershell
  cd C:\dev\crewvalue\crewvalue-platform\worker
  npm run dev
  ```
- **Terminal 2 — Local Dashboard UI (`http://localhost:5173/demo`):**
  ```powershell
  cd C:\dev\crewvalue\crewvalue-platform\dashboard
  npm run dev
  ```
- **Terminal 3 — Local Connector FastAPI (`http://127.0.0.1:9100`):**
  > **Windows Note:** `server.py`'s fallback auto-venv path uses POSIX `.venv/bin/python`, so always launch via `uv run python server.py` or `.venv\Scripts\python.exe server.py`.
  ```powershell
  cd C:\dev\crewvalue\crewvalue-connector\backend
  $env:CREWVALUE_ALLOW_LOCAL_DEV = "true"
  uv run python server.py
  ```
  Then open **http://127.0.0.1:9100/docs** in your browser to inspect/try every local Connector endpoint, or test with:
  ```powershell
  Invoke-RestMethod http://127.0.0.1:9100/health
  Invoke-RestMethod http://127.0.0.1:8787/v1/demo/summary
  ```

#### Step 6: Loading Inside Kiro Crew Desktop (If Running Kiro Crew `0.13.1+`)
If you install Kiro Crew Desktop:
1. Build the UI bundle first (`cd crewvalue-connector\ui && npm ci && npm run build` so `ui\dist\index.mjs` exists) and sync Python deps (`cd crewvalue-connector\backend && uv sync`).
2. Add/point Kiro Crew to the `C:\dev\crewvalue\crewvalue-connector` app directory (containing `app.json`).
3. Kiro Crew reads `app.json`, launches `backend/server.py`, injects `KIROCREW_GATEWAY_ORIGIN` (`http://127.0.0.1:5476`) + `KIROCREW_PROXY_SECRET`, and opens the **CREWVALUE** sidebar item (`/apps/crewvalue-connector`) displaying the 6-tab Connector UI.

---

### Part B — macOS Full Setup, Run & Pre-Demo Script (`zsh`)

#### 1. Clone Both Repos Side-by-Side (Skip if Already Present)
```zsh
mkdir -p ~/dev/crewvalue && cd ~/dev/crewvalue
git clone https://github.com/vocll/crewvalue-platform.git
git clone https://github.com/vocll/crewvalue-connector.git
```

#### 2. Install, Seed & Run Locally on macOS (3 Terminals)

- **Terminal 1 — Local Worker API (`http://127.0.0.1:8787`):**
  ```zsh
  cd ~/dev/crewvalue/crewvalue-platform/worker
  cp -n .dev.vars.example .dev.vars
  npm ci
  npx wrangler d1 migrations apply crewvalue-production --local
  npx wrangler d1 execute crewvalue-production --local --file=seeds/0001_recorded_demo.sql
  npm run dev
  ```
- **Terminal 2 — Local Dashboard UI (`http://localhost:5173/demo`):**
  ```zsh
  cd ~/dev/crewvalue/crewvalue-platform/dashboard
  cp -n .env.example .env
  npm ci
  npm run dev
  ```
- **Terminal 3 — Local Connector FastAPI (`http://127.0.0.1:9100/docs`):**
  ```zsh
  cd ~/dev/crewvalue/crewvalue-connector/backend
  cp -n .env.example .env
  uv sync
  CREWVALUE_ALLOW_LOCAL_DEV=true CREWVALUE_CLOUD_URL="https://crewvalue-api.deadwalkers008.workers.dev" uv run python server.py
  ```
  *(Note: When offline on your machine without reinstalling, add `--offline` to `uv run --offline ...`.)*

#### 3. One-Shot Pre-Demo Verification Script (`zsh`)
Run this before recording to verify production Cloudflare endpoints, all 8 dashboard routes, and local automated tests:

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

---

## 6. 1st-Prize Demo Production Playbook (Before Hitting Record)

Hackathon judges watch dozens of videos back-to-back. Follow this exact checklist to make the `< 3:00` video feel sharp, trustworthy, and unmistakably real:

### Pre-Stage Your Screen (Zero Live Typing, Zero Waiting)
1. **Turn On Do Not Disturb** (macOS Focus / Windows Focus Assist) so zero messages pop up.
2. **Pre-open cleanly sized windows (`1920 × 1080`):**
   - **Window 1 — Incognito Chrome at `110%` zoom (Bookmarks bar hidden: `Cmd+Shift+B` / `Ctrl+Shift+B`):** Open `https://crewvalue-dashboard.pages.dev/demo`. Incognito visually proves **zero login required** for judges.
   - **Window 2 — GitHub or VS Code tab:** Pre-opened to `vocll/crewvalue-connector` (`app.json`) + `vocll/crewvalue-platform/.kiro/` so at `0:12–0:38` you can flash real repo artifacts in 5 seconds instead of scrolling walls of code.
   - **Window 3 (Optional proof flash):** Terminal already showing the green test output (`46 passed` / `19 passed`) — glance for 2–3 seconds max if used, then return immediately to the dashboard UI.
3. **OBS Studio Audio & Pacing Rules:**
   - Do a **10-second mic check** first and play it back (clear voice, zero fan/keyboard rumble).
   - Keep **80%+ of screen time inside the live UI** (`/demo`, `/demo/work-items/wi-task-a`, `/demo/analytics`, `/demo/coverage`).
   - Hover slowly over exact numbers (`0.3467 credits`, `0.1727`, `proof-01-fail`, `proof-02-pass`, stacked red/green bars, `Unknown` disclosure) while speaking them.
   - Aim to wrap talking at **`2:45–2:52`** (leaving buffer under the hard **`3:00`** limit).

### The 3 Winning Takeaways Judges Should Remember
1. **Real Problem & Counter-Intuitive Hook (`0:00`):** Token dashboards measure *activity*; CREWVALUE measures *verified software delivery* (`CPAD`).
2. **Anti-Gaming Engineering (`0:55`):** An AI agent can **never** grade its own work — only external allowlisted `pytest` suites write `accepted`, and Attempt #1's failure cost (`0.1727`) stays permanently inside total `CPAD` (`0.3467`).
3. **Zero-BS Integrity (`2:15`):** Raw session keys never touch the cloud (`session_hash` + `token_hash` only), missing metrics stay `Unknown` (never `$0`), and the public demo explicitly marks **`Recorded session`**.

---

## 7. 1-Minute Hands-On Connector API Check (Windows & macOS)

If your teammate runs the standalone Connector backend (Terminal 3 on port `9100` with `CREWVALUE_ALLOW_LOCAL_DEV=true`) and wants to try creating a local workspace & run before opening `/docs`:

**Windows PowerShell:**
```powershell
# 1. Create a local workspace in SQLite
$ws = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:9100/api/workspaces" `
  -ContentType "application/json" `
  -Body '{"name":"demo-shop-local","register_cloud":false}'
$ws

# 2. Create a measurement run inside that workspace
$run = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:9100/api/runs" `
  -ContentType "application/json" `
  -Body ("{`"workspace_id`":`"$($ws.id)`",`"goal`":`"Verify Task A filtering`"}")
$run
```

**macOS / Bash (`curl`):**
```zsh
curl -sS -X POST http://127.0.0.1:9100/api/workspaces \
  -H "Content-Type: application/json" \
  -d '{"name":"demo-shop-local","register_cloud":false}'
```

Or simply open **http://127.0.0.1:9100/docs** in Chrome/Edge to browse and click **Try it out** on every endpoint interactively.

> **Important:** `POST /api/attempts` dispatches a live session to Kiro Crew Desktop on `http://127.0.0.1:5476`. If Kiro Crew Desktop is not running locally, `POST /api/attempts` cannot open a live AI chat slot — use `uv run pytest -v` (specifically `tests/test_task_a_and_b_acceptance.py` and `tests/test_e2e_failure_retry_accounting.py`) to run the complete offline end-to-end attempt/retry/acceptance simulation against real `fixtures/crewvalue-demo-shop`.

---

## 8. Quick Troubleshooting FAQ

| Symptom | Cause | Fix |
|---|---|---|
| Orange banner on `localhost:5173/demo`: *"Displaying offline Recorded Baseline Snapshot"* | Local Worker (`:8787`) isn't running, or `dashboard/.env` doesn't match Worker URL. | Start Terminal 1 (`worker/ npm run dev`), or set `VITE_API_BASE_URL=https://crewvalue-api.deadwalkers008.workers.dev` in `dashboard/.env` and restart Vite. |
| `401 unauthorized` calling `http://127.0.0.1:9100/api/...` | Security feature: backend fails closed without Kiro Crew HMAC proxy headers. | Export `CREWVALUE_ALLOW_LOCAL_DEV=true` before starting `server.py` locally. |
| `npm ci` fails in `crewvalue-connector/ui` looking for `@kirocrew/app-sdk` | Host SDK is provided by Kiro Crew at runtime, not public npm registry. | Ensure `crewvalue-connector/ui/.npmrc` (`legacy-peer-deps=true`) is present or run `npm install --legacy-peer-deps`. |
| Connector `pytest` complains Worker / `esbuild` missing | Repos are not side-by-side or `crewvalue-platform/worker` deps weren't installed first. | Place both repos under the same parent folder (`crewvalue/`) and run `npm ci` inside `crewvalue-platform/worker` first. |
| Windows `server.py` fails looking for `.venv/bin/python` | `server.py` fallback targets POSIX `.venv/bin/python`. | Always launch via `uv run python server.py` or `.venv\Scripts\python.exe server.py` on Windows. |
