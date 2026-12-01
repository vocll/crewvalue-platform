# Requirements — Sanitised Cloud Ingestion & Sync

## Summary
Synchronise sanitised runs, work items, attempts, usage turns, acceptance runs, test results, and activity events from the local connector SQLite outbox to the Cloudflare Worker + D1 API.

## Functional Requirements
1. **Workspace Registration (`POST /v1/workspaces`)**
   - Generate high-entropy bearer token, store SHA-256 `token_hash` in `workspaces.token_hash`, and return the raw token once only.
   - Support token revocation (`revoked_at`) and constant-time comparison.
2. **Idempotent Batch Ingestion (`POST /v1/ingest/batch`)**
   - Authenticate via workspace bearer token; verify workspace ownership on every record.
   - Reject payloads containing raw session keys, transcripts, source code, secrets, or environment variables.
   - Deduplicate batches (`activity_events.idempotency_key`), attempts (`work_item_id, attempt_no` and `session_hash`), and usage turns (`attempt_id, ordinal`) inside D1 transactions/batched statements.
3. **Summary Reads**
   - `GET /v1/demo/summary`: Public read-only sanitised dataset with explicit `mode` (`recorded` or `live`) and capture/sync timestamp.
   - `GET /v1/workspaces/{id}/summary`: Bearer-authenticated private workspace metrics.
