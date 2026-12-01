import { Hono } from 'hono'
import { CONTRACT_SCHEMA_VERSION } from '../../../shared/contracts/types'
import { ingestBatchRequestSchema } from '../contracts/schemas'
import { findForbiddenPayloadViolations } from '../security/redaction'
import { verifyWorkspaceToken } from '../security/tokens'
import type { AppVariables, WorkerBindings } from '../types'

export const ingestRouter = new Hono<{
  Bindings: WorkerBindings
  Variables: AppVariables
}>()

ingestRouter.post('/v1/ingest/batch', async (c) => {
  const workspace = await verifyWorkspaceToken(c.env.DB, c.req.header('Authorization'))
  if (!workspace) {
    return c.json(
      {
        error: {
          code: 'unauthorized',
          message: 'Valid workspace bearer token required',
          request_id: c.get('requestId'),
        },
      },
      401,
    )
  }

  let rawBody: unknown
  try {
    rawBody = await c.req.json()
  } catch {
    return c.json(
      {
        error: {
          code: 'invalid_json',
          message: 'Request body must be valid JSON',
          request_id: c.get('requestId'),
        },
      },
      400,
    )
  }

  const secretViolations = findForbiddenPayloadViolations(rawBody)
  if (secretViolations.length > 0) {
    return c.json(
      {
        error: {
          code: 'unsafe_payload',
          message: 'Payload rejected: forbidden raw session key, transcript, or secret content detected',
          request_id: c.get('requestId'),
          details: secretViolations,
        },
      },
      400,
    )
  }

  const parsed = ingestBatchRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    return c.json(
      {
        error: {
          code: 'validation_error',
          message: 'Batch failed strict schema validation',
          request_id: c.get('requestId'),
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      },
      400,
    )
  }

  const batch = parsed.data
  if (batch.workspace_id !== workspace.id) {
    return c.json(
      {
        error: {
          code: 'forbidden_workspace',
          message: 'Authenticated token does not own target workspace_id',
          request_id: c.get('requestId'),
        },
      },
      403,
    )
  }

  const crossTenantRun = batch.runs.some((r) => r.workspace_id !== workspace.id)
  const crossTenantEvent = batch.activity_events.some((e) => e.workspace_id !== workspace.id)
  if (crossTenantRun || crossTenantEvent) {
    return c.json(
      {
        error: {
          code: 'forbidden_cross_tenant_record',
          message: 'All batch records must belong to the authenticated workspace',
          request_id: c.get('requestId'),
        },
      },
      403,
    )
  }

  // Batch-level idempotency check
  const existingBatch = await c.env.DB.prepare(
    'SELECT batch_id, workspace_id FROM ingest_batches WHERE batch_id = ? LIMIT 1',
  )
    .bind(batch.batch_id)
    .first<{ batch_id: string; workspace_id: string }>()

  if (existingBatch) {
    if (existingBatch.workspace_id !== workspace.id) {
      return c.json(
        {
          error: {
            code: 'batch_id_conflict',
            message: 'Batch identifier already claimed by another workspace',
            request_id: c.get('requestId'),
          },
        },
        409,
      )
    }
    return c.json({
      schema_version: CONTRACT_SCHEMA_VERSION,
      batch_id: batch.batch_id,
      accepted: {
        runs: batch.runs.length,
        work_items: batch.work_items.length,
        attempts: batch.attempts.length,
        usage_turns: batch.usage_turns.length,
        acceptance_runs: batch.acceptance_runs.length,
        test_results: batch.test_results.length,
        activity_events: batch.activity_events.length,
      },
      rejected: { count: 0, reasons: [] },
    })
  }

  // Verify parent references stay within authenticated workspace (batch or existing D1 rows).
  const batchRunIds = new Set(batch.runs.map((r) => r.id))
  for (const wi of batch.work_items) {
    if (!batchRunIds.has(wi.run_id)) {
      const ownerRow = await c.env.DB.prepare(
        'SELECT id FROM runs WHERE id = ? AND workspace_id = ? LIMIT 1',
      )
        .bind(wi.run_id, workspace.id)
        .first<{ id: string }>()
      if (!ownerRow) {
        return c.json(
          {
            error: {
              code: 'invalid_parent_reference',
              message: `Work item references unknown or unauthorized run_id '${wi.run_id}'`,
              request_id: c.get('requestId'),
            },
          },
          400,
        )
      }
    }
  }

  const batchWiIds = new Set(batch.work_items.map((w) => w.id))
  for (const att of batch.attempts) {
    if (!batchWiIds.has(att.work_item_id)) {
      const ownerRow = await c.env.DB.prepare(
        'SELECT wi.id FROM work_items wi JOIN runs r ON r.id = wi.run_id WHERE wi.id = ? AND r.workspace_id = ? LIMIT 1',
      )
        .bind(att.work_item_id, workspace.id)
        .first<{ id: string }>()
      if (!ownerRow) {
        return c.json(
          {
            error: {
              code: 'invalid_parent_reference',
              message: `Attempt references unknown or unauthorized work_item_id '${att.work_item_id}'`,
              request_id: c.get('requestId'),
            },
          },
          400,
        )
      }
    }
  }

  const batchAttemptIds = new Set(batch.attempts.map((a) => a.id))
  const ensureAttemptOwned = async (attemptId: string): Promise<boolean> => {
    if (batchAttemptIds.has(attemptId)) return true
    const ownerRow = await c.env.DB.prepare(
      'SELECT a.id FROM attempts a JOIN work_items wi ON wi.id = a.work_item_id JOIN runs r ON r.id = wi.run_id WHERE a.id = ? AND r.workspace_id = ? LIMIT 1',
    )
      .bind(attemptId, workspace.id)
      .first<{ id: string }>()
    return Boolean(ownerRow)
  }

  for (const turn of batch.usage_turns) {
    if (!(await ensureAttemptOwned(turn.attempt_id))) {
      return c.json(
        {
          error: {
            code: 'invalid_parent_reference',
            message: `Usage turn references unknown or unauthorized attempt_id '${turn.attempt_id}'`,
            request_id: c.get('requestId'),
          },
        },
        400,
      )
    }
  }

  for (const acc of batch.acceptance_runs) {
    if (!(await ensureAttemptOwned(acc.attempt_id))) {
      return c.json(
        {
          error: {
            code: 'invalid_parent_reference',
            message: `Acceptance run references unknown or unauthorized attempt_id '${acc.attempt_id}'`,
            request_id: c.get('requestId'),
          },
        },
        400,
      )
    }
  }

  const batchAccIds = new Set(batch.acceptance_runs.map((a) => a.id))
  for (const tr of batch.test_results) {
    if (!batchAccIds.has(tr.acceptance_run_id)) {
      const ownerRow = await c.env.DB.prepare(
        'SELECT ar.id FROM acceptance_runs ar JOIN attempts a ON a.id = ar.attempt_id JOIN work_items wi ON wi.id = a.work_item_id JOIN runs r ON r.id = wi.run_id WHERE ar.id = ? AND r.workspace_id = ? LIMIT 1',
      )
        .bind(tr.acceptance_run_id, workspace.id)
        .first<{ id: string }>()
      if (!ownerRow) {
        return c.json(
          {
            error: {
              code: 'invalid_parent_reference',
              message: `Test result references unknown or unauthorized acceptance_run_id '${tr.acceptance_run_id}'`,
              request_id: c.get('requestId'),
            },
          },
          400,
        )
      }
    }
  }

  const statements: D1PreparedStatement[] = []
  const db = c.env.DB

  for (const run of batch.runs) {
    statements.push(
      db
        .prepare(
          `INSERT INTO runs (id, workspace_id, goal, status, created_at, completed_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             goal = excluded.goal,
             status = excluded.status,
             completed_at = COALESCE(excluded.completed_at, runs.completed_at)`,
        )
        .bind(run.id, workspace.id, run.goal, run.status, run.created_at, run.completed_at),
    )
  }

  for (const wi of batch.work_items) {
    statements.push(
      db
        .prepare(
          `INSERT INTO work_items (id, run_id, title, definition_of_done, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             title = excluded.title,
             definition_of_done = excluded.definition_of_done,
             status = excluded.status,
             updated_at = excluded.updated_at`,
        )
        .bind(wi.id, wi.run_id, wi.title, wi.definition_of_done, wi.status, wi.created_at, wi.updated_at),
    )
  }

  for (const att of batch.attempts) {
    statements.push(
      db
        .prepare(
          `INSERT INTO attempts (id, work_item_id, attempt_no, session_hash, status, started_at, ended_at, coverage_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             status = excluded.status,
             ended_at = COALESCE(excluded.ended_at, attempts.ended_at),
             coverage_status = excluded.coverage_status`,
        )
        .bind(
          att.id,
          att.work_item_id,
          att.attempt_no,
          att.session_hash,
          att.status,
          att.started_at,
          att.ended_at,
          att.coverage_status,
        ),
    )
  }

  for (const turn of batch.usage_turns) {
    statements.push(
      db
        .prepare(
          `INSERT INTO usage_turns (
             id, attempt_id, ordinal, occurred_at, model, credits, cost,
             duration_ms, tokens_in, tokens_out, snapshot_version
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(attempt_id, ordinal) DO UPDATE SET
             occurred_at = excluded.occurred_at,
             model = excluded.model,
             credits = excluded.credits,
             cost = excluded.cost,
             duration_ms = excluded.duration_ms,
             tokens_in = excluded.tokens_in,
             tokens_out = excluded.tokens_out,
             snapshot_version = excluded.snapshot_version
           WHERE excluded.snapshot_version >= usage_turns.snapshot_version`,
        )
        .bind(
          turn.id,
          turn.attempt_id,
          turn.ordinal,
          turn.occurred_at,
          turn.model,
          turn.credits,
          turn.cost,
          turn.duration_ms,
          turn.tokens_in,
          turn.tokens_out,
          turn.snapshot_version,
        ),
    )
  }

  for (const acc of batch.acceptance_runs) {
    statements.push(
      db
        .prepare(
          `INSERT INTO acceptance_runs (id, attempt_id, suite_version, status, commit_sha, started_at, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             status = excluded.status,
             commit_sha = COALESCE(excluded.commit_sha, acceptance_runs.commit_sha),
             completed_at = COALESCE(excluded.completed_at, acceptance_runs.completed_at)`,
        )
        .bind(
          acc.id,
          acc.attempt_id,
          acc.suite_version,
          acc.status,
          acc.commit_sha,
          acc.started_at,
          acc.completed_at,
        ),
    )
  }

  for (const tr of batch.test_results) {
    statements.push(
      db
        .prepare(
          `INSERT INTO test_results (id, acceptance_run_id, test_id, status, duration_ms, summary)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             status = excluded.status,
             duration_ms = excluded.duration_ms,
             summary = excluded.summary`,
        )
        .bind(tr.id, tr.acceptance_run_id, tr.test_id, tr.status, tr.duration_ms, tr.summary),
    )
  }

  for (const evt of batch.activity_events) {
    statements.push(
      db
        .prepare(
          `INSERT INTO activity_events (id, workspace_id, event_type, occurred_at, idempotency_key, payload_version)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(idempotency_key) DO NOTHING`,
        )
        .bind(
          evt.id,
          workspace.id,
          evt.event_type,
          evt.occurred_at,
          evt.idempotency_key,
          evt.payload_version,
        ),
    )
  }

  const receivedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  statements.push(
    db
      .prepare(
        `INSERT INTO ingest_batches (batch_id, workspace_id, schema_version, generated_at, received_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(batch.batch_id, workspace.id, batch.schema_version, batch.generated_at, receivedAt),
  )

  await db.batch(statements)

  return c.json({
    schema_version: CONTRACT_SCHEMA_VERSION,
    batch_id: batch.batch_id,
    accepted: {
      runs: batch.runs.length,
      work_items: batch.work_items.length,
      attempts: batch.attempts.length,
      usage_turns: batch.usage_turns.length,
      acceptance_runs: batch.acceptance_runs.length,
      test_results: batch.test_results.length,
      activity_events: batch.activity_events.length,
    },
    rejected: { count: 0, reasons: [] },
  })
})
