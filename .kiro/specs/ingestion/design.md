# Design — Sanitised Cloud Ingestion & Sync

## Envelope (`schema_version = 1`)
- `batch_id`, `generated_at`, `workspace_id`, `runs`, `work_items`, `attempts`, `usage_turns`, `acceptance_runs`, `test_results`, `activity_events`.
- Shared contract definitions reside in `shared/contracts/` (TypeScript + Zod) and `crewvalue-connector/backend/app/schemas/` (Pydantic v2).

## Security & Outbox Guarantees
- Local SQLite outbox persists every batch before sending, sends over HTTPS, marks `sent` only on HTTP 2xx, and retries transient failures with bounded exponential backoff.
- Cloud ingestion rejects sensitive patterns (e.g., `sess_`, `sk-`, `AKIA`, `Bearer `, raw transcripts/source blobs) with structured `422` errors.
