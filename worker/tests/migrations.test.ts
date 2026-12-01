import { describe, expect, it } from 'vitest'
import migrationSql from '../migrations/0001_initial_schema.sql?raw'

describe('D1 migration 0001_initial_schema.sql', () => {
  it('defines all canonical Section 3.2 tables and indexes without raw session keys', () => {
    const requiredTables = [
      'workspaces',
      'runs',
      'work_items',
      'attempts',
      'usage_turns',
      'acceptance_runs',
      'test_results',
      'activity_events',
      'ingest_batches',
    ]
    for (const table of requiredTables) {
      expect(migrationSql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`)
    }

    const requiredIndexes = [
      'idx_runs_workspace',
      'idx_work_items_run',
      'idx_attempts_work_item',
      'idx_usage_attempt',
      'idx_acceptance_attempt',
      'idx_test_results_acceptance',
      'idx_events_workspace_time',
    ]
    for (const index of requiredIndexes) {
      expect(migrationSql).toContain(`CREATE INDEX IF NOT EXISTS ${index}`)
    }

    expect(migrationSql).not.toContain('raw_session_key')
  })
})
