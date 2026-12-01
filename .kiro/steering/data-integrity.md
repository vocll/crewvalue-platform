---
inclusion: always
---

# CREWVALUE Data Integrity & Accounting Invariants

1. **One Attempt, One Session:** Every measured attempt maps 1:1 to a dedicated app-owned Kiro session.
2. **Independent Acceptance Only:** A Kiro agent's completion message never marks a work item accepted. Acceptance requires a persisted `acceptance_runs` record with `suite_version`, `commit_sha`, and individual `test_results`.
3. **Retained Rework Expenditure:** Failed and abandoned attempts remain in `attempts` and their observed expenditure stays in the work-item and cohort totals.
4. **Idempotent Usage Ingestion:** Repeated `/api/usage/turns` refreshes or `/v1/ingest/batch` retries must reconcile/deduplicate by stable keys and never double-count usage.
5. **Missing Remains Unknown:** Null or unavailable `credits`, `cost`, tokens, or `duration_ms` remain `null` / `unknown`, never `0`.
6. **Direct-Session Scope:** Subagent turns are excluded from direct-session metrics; every headline metric must display cohort, unit, timestamp/freshness, and coverage caveats.
7. **CPAD Semantics:** `CPAD = cohort total observed direct-session expenditure / accepted deliverables`. When accepted deliverables = `0`, display `N/A`.
8. **Zero Leakage:** Cloud payloads and D1 tables must never receive raw Kiro session keys, transcripts, source code, secrets, or environment variables.
9. **Honest Demo Labelling:** Any replayed genuine execution must be labelled `Recorded session` with its capture timestamp; never present a recording as live.
