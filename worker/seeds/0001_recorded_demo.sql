-- Seed 0001: Public recorded demo dataset derived strictly from Kiro Crew 0.13.1 proof execution (2026-11-30).
-- Idempotent seed containing no bearer secrets (non-login placeholder token_hash, revoked_at untouched).

INSERT OR IGNORE INTO workspaces (id, name, token_hash, is_public_demo, created_at, revoked_at)
VALUES (
  'ws-recorded-demo-01',
  'crewvalue-demo-shop (Recorded Proof Cohort)',
  'public-demo-unusable-hash-0000000000000000000000000000000000',
  1,
  '2026-11-30T18:10:13Z',
  NULL
);

INSERT OR IGNORE INTO runs (id, workspace_id, goal, status, created_at, completed_at)
VALUES (
  'run-recorded-01',
  'ws-recorded-demo-01',
  'Implement and verify product-status filtering in crewvalue-demo-shop',
  'completed',
  '2026-11-30T18:10:13Z',
  '2026-11-30T18:15:42Z'
);

INSERT OR IGNORE INTO work_items (id, run_id, title, definition_of_done, status, created_at, updated_at)
VALUES (
  'wi-task-a',
  'run-recorded-01',
  'Task A: Implement product-status filtering',
  'Filter products cleanly by status (active/draft/archived/all) and pass external pytest acceptance suite.',
  'accepted',
  '2026-11-30T18:10:13Z',
  '2026-11-30T18:15:42Z'
);

INSERT OR IGNORE INTO attempts (id, work_item_id, attempt_no, session_hash, status, started_at, ended_at, coverage_status)
VALUES
  ('att-1', 'wi-task-a', 1, 'ef5eee79e8d0c897fb4386ae00000001', 'failed', '2026-11-30T18:10:13Z', '2026-11-30T18:12:08Z', 'complete'),
  ('att-2', 'wi-task-a', 2, '4408422476b4ef27654f08a800000002', 'completed', '2026-11-30T18:10:56Z', '2026-11-30T18:15:42Z', 'complete');

INSERT OR IGNORE INTO usage_turns (id, attempt_id, ordinal, occurred_at, model, credits, cost, duration_ms, tokens_in, tokens_out, snapshot_version)
VALUES
  ('turn-1-1', 'att-1', 1, '2026-11-30T18:14:27Z', 'auto', 0.1727430734660033, NULL, 245937, NULL, NULL, 1),
  ('turn-2-1', 'att-2', 1, '2026-11-30T18:14:30Z', 'auto', 0.17393444494195687, NULL, 212731, NULL, NULL, 1);

INSERT OR IGNORE INTO acceptance_runs (id, attempt_id, suite_version, status, commit_sha, started_at, completed_at)
VALUES
  ('acc-1', 'att-1', 'demo-shop-task-a-v1', 'failed', 'proof-01-fail', '2026-11-30T18:12:07Z', '2026-11-30T18:12:08Z'),
  ('acc-2', 'att-2', 'demo-shop-task-a-v1', 'passed', 'proof-02-pass', '2026-11-30T18:14:56Z', '2026-11-30T18:15:42Z');

INSERT OR IGNORE INTO test_results (id, acceptance_run_id, test_id, status, duration_ms, summary)
VALUES
  ('tr-1', 'acc-1', 'test_shop.py::test_filter_by_active_status', 'failed', 5, 'AssertionError: assert [''p1'', ''p2'', ''p3''] == [''p1'']'),
  ('tr-2', 'acc-1', 'test_shop.py::test_filter_by_draft_status', 'failed', 5, 'AssertionError: assert [''p1'', ''p2'', ''p3''] == [''p2'']'),
  ('tr-3', 'acc-2', 'test_shop.py::suite_passed', 'passed', 4, '3 passed in 0.00s');

INSERT OR IGNORE INTO activity_events (id, workspace_id, event_type, occurred_at, idempotency_key, payload_version)
VALUES
  ('evt-1', 'ws-recorded-demo-01', 'run_created', '2026-11-30T18:10:13Z', 'rec-evt-1', 1),
  ('evt-2', 'ws-recorded-demo-01', 'attempt_started', '2026-11-30T18:10:14Z', 'rec-evt-2', 1),
  ('evt-3', 'ws-recorded-demo-01', 'acceptance_failed', '2026-11-30T18:12:08Z', 'rec-evt-3', 1),
  ('evt-4', 'ws-recorded-demo-01', 'attempt_started', '2026-11-30T18:10:56Z', 'rec-evt-4', 1),
  ('evt-5', 'ws-recorded-demo-01', 'usage_refreshed', '2026-11-30T18:14:30Z', 'rec-evt-5', 1),
  ('evt-6', 'ws-recorded-demo-01', 'acceptance_passed', '2026-11-30T18:15:42Z', 'rec-evt-6', 1);

INSERT OR IGNORE INTO ingest_batches (batch_id, workspace_id, schema_version, generated_at, received_at)
VALUES ('recorded-proof-20261130', 'ws-recorded-demo-01', 1, '2026-11-30T18:15:42Z', '2026-11-30T18:15:42Z');
