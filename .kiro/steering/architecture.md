---
inclusion: always
---

# CREWVALUE Architecture Steering

## Two-Repository Boundary
- **`crewvalue-platform`**: Public hosted dashboard (React + TypeScript + Vite + Tailwind CSS + shadcn/ui + Recharts on Cloudflare Pages), Cloudflare Worker API (Hono + TypeScript), Cloudflare D1 (`migrations/`), shared contracts (`shared/contracts/`), and root `.kiro/` artifacts.
- **`crewvalue-connector`**: Native Kiro Crew app (`app.json`, `agents/`, `skills/`, `ui/` with `@kirocrew/app-sdk`, local Python 3.12+ FastAPI backend with SQLite outbox + allowlisted `pytest`/Playwright acceptance runner + `fixtures/crewvalue-demo-shop/`).

## Trust & Isolation Rules
1. Local connector holds raw Kiro session keys (`<app>-<id>`), local transcripts, and local acceptance logs; cloud D1 stores only `session_hash` and sanitised summaries.
2. Kiro Crew 0.13.1 Gateway integration uses `KIROCREW_PROXY_SECRET` → `POST /api/apps/{name}/token` and passes `?token=<app_token>` to `/api/chat*` and `/api/usage/turns`.
3. Proxied requests from the Kiro Crew host into the connector backend must verify `X-KiroCrew-Proxy-V2` + `X-KiroCrew-Proxy-Nonce` via `kiro_crew.apps.proxy_auth.verify_proxy_request_v2`.
4. Long-running agent turns (`POST /api/chat`) must dispatch asynchronously (`202 Accepted`) to stay well under Kiro Crew's 30s reverse-proxy timeout.
5. Public `/demo` reads from unauthenticated `GET /v1/demo/summary` and never embeds workspace bearer tokens in browser bundles.
