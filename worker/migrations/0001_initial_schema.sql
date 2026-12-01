-- Migration 0001: Initial CREWVALUE D1 schema and indexes (Section 3.2)
-- [IMPLEMENTATION DECISION] Added is_public_demo on workspaces and ingest_batches table
-- for batch-level idempotency and explicit public demo dataset selection.

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  is_public_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  goal TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS work_items (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES runs(id),
  title TEXT NOT NULL,
  definition_of_done TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  work_item_id TEXT NOT NULL REFERENCES work_items(id),
  attempt_no INTEGER NOT NULL,
  session_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  coverage_status TEXT NOT NULL,
  UNIQUE(work_item_id, attempt_no),
  UNIQUE(session_hash)
);

CREATE TABLE IF NOT EXISTS usage_turns (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES attempts(id),
  ordinal INTEGER NOT NULL,
  occurred_at TEXT,
  model TEXT,
  credits REAL,
  cost REAL,
  duration_ms INTEGER,
  tokens_in INTEGER,
  tokens_out INTEGER,
  snapshot_version INTEGER NOT NULL,
  UNIQUE(attempt_id, ordinal)
);

CREATE TABLE IF NOT EXISTS acceptance_runs (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES attempts(id),
  suite_version TEXT NOT NULL,
  status TEXT NOT NULL,
  commit_sha TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS test_results (
  id TEXT PRIMARY KEY,
  acceptance_run_id TEXT NOT NULL REFERENCES acceptance_runs(id),
  test_id TEXT NOT NULL,
  status TEXT NOT NULL,
  duration_ms INTEGER,
  summary TEXT
);

CREATE TABLE IF NOT EXISTS activity_events (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  event_type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload_version INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ingest_batches (
  batch_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  schema_version INTEGER NOT NULL,
  generated_at TEXT NOT NULL,
  received_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_runs_workspace ON runs(workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_work_items_run ON work_items(run_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_work_item ON attempts(work_item_id, attempt_no);
CREATE INDEX IF NOT EXISTS idx_usage_attempt ON usage_turns(attempt_id, ordinal);
CREATE INDEX IF NOT EXISTS idx_acceptance_attempt ON acceptance_runs(attempt_id, started_at);
CREATE INDEX IF NOT EXISTS idx_test_results_acceptance ON test_results(acceptance_run_id);
CREATE INDEX IF NOT EXISTS idx_events_workspace_time ON activity_events(workspace_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_batches_workspace_time ON ingest_batches(workspace_id, received_at);
