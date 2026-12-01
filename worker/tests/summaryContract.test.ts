import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { getRecordedFallbackSummary } from '../../dashboard/src/api/recordedFallback'
import canonicalSampleBatch from '../../shared/contracts/canonical_sample_batch.json'
import { CONTRACT_SCHEMA_VERSION } from '../../shared/contracts/types'
import {
  acceptanceRunRecordSchema,
  activityEventRecordSchema,
  attemptRecordSchema,
  coverageStatusSchema,
  runRecordSchema,
  testResultRecordSchema,
  usageTurnRecordSchema,
  workItemRecordSchema,
} from '../src/contracts/schemas'
import { createApp } from '../src/index'
import { createTestD1Database } from './helpers/testD1'

const summaryResponseSchema = z
  .object({
    schema_version: z.literal(CONTRACT_SCHEMA_VERSION),
    mode: z.enum(['recorded', 'live']),
    captured_at: z.string().min(20),
    synced_at: z.string().min(20).nullable(),
    cohort: z
      .object({
        workspace_id: z.string().min(1),
        workspace_name: z.string().min(1),
        label: z.string().min(1),
      })
      .strict(),
    metrics: z
      .object({
        observed_credits: z.number().finite().nonnegative().nullable(),
        unit: z.literal('credits'),
        cpad: z.number().finite().nonnegative().nullable(),
        coverage_status: coverageStatusSchema,
        coverage_reason: z.string().min(1),
        runs_count: z.number().int().nonnegative(),
        work_items_count: z.number().int().nonnegative(),
        accepted_deliverables_count: z.number().int().nonnegative(),
        attempts_count: z.number().int().nonnegative(),
        failed_attempts_count: z.number().int().nonnegative(),
        measured_sessions_count: z.number().int().nonnegative(),
        incomplete_sessions_count: z.number().int().nonnegative(),
        unavailable_sessions_count: z.number().int().nonnegative(),
      })
      .strict(),
    coverage_disclosures: z
      .object({
        direct_session_only: z.literal(true),
        subagent_turns_excluded: z.literal(true),
        older_unstamped_history_caveat: z.string().min(1),
        missing_values_policy: z.string().min(1),
      })
      .strict(),
    runs: z.array(
      runRecordSchema.extend({
        work_item_count: z.number().int().nonnegative(),
        attempt_count: z.number().int().nonnegative(),
        accepted_deliverables_count: z.number().int().nonnegative(),
        observed_credits: z.number().finite().nonnegative().nullable(),
      }),
    ),
    work_items: z.array(
      workItemRecordSchema.extend({
        observed_credits: z.number().finite().nonnegative().nullable(),
        coverage_status: coverageStatusSchema,
        coverage_reason: z.string().min(1),
        attempt_count: z.number().int().nonnegative(),
        failed_attempt_count: z.number().int().nonnegative(),
        accepted_commit_sha: z.string().nullable(),
        attempts: z.array(
          attemptRecordSchema.extend({
            observed_credits: z.number().finite().nonnegative().nullable(),
            usage_turns: z.array(usageTurnRecordSchema),
            acceptance_runs: z.array(
              acceptanceRunRecordSchema.extend({
                test_results: z.array(testResultRecordSchema),
              }),
            ),
          }),
        ),
      }),
    ),
    activity_events: z.array(activityEventRecordSchema),
    model_breakdown: z.array(
      z
        .object({
          model: z.string().min(1),
          turn_count: z.number().int().nonnegative(),
          observed_credits: z.number().finite().nonnegative().nullable(),
          duration_ms: z.number().int().nonnegative().nullable(),
        })
        .strict(),
    ),
  })
  .strict()

describe('Dashboard <-> Worker GET /v1/demo/summary contract (T53)', () => {
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.()
    }
  })

  it('validates both empty and published GET /v1/demo/summary payloads against Dashboard SummaryResponse', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()
    const env = { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' }

    const emptyRes = await app.request('/v1/demo/summary', {}, env)
    expect(emptyRes.status).toBe(200)
    expect(summaryResponseSchema.safeParse(await emptyRes.json()).success).toBe(true)

    const wsRes = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Public Demo Parity' }),
      },
      env,
    )
    const ws = (await wsRes.json()) as { workspace_id: string; bearer_token: string }

    const batch = structuredClone(canonicalSampleBatch)
    batch.workspace_id = ws.workspace_id
    batch.runs = batch.runs.map((r) => ({ ...r, workspace_id: ws.workspace_id }))
    batch.activity_events = batch.activity_events.map((e) => ({ ...e, workspace_id: ws.workspace_id }))

    await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ws.bearer_token}` },
        body: JSON.stringify(batch),
      },
      env,
    )
    await ctx.db.prepare('UPDATE workspaces SET is_public_demo = 1 WHERE id = ?').bind(ws.workspace_id).run()

    const liveRes = await app.request('/v1/demo/summary', {}, env)
    expect(liveRes.status).toBe(200)
    const liveBody = await liveRes.json()
    const parsedLive = summaryResponseSchema.safeParse(liveBody)
    expect(parsedLive.success).toBe(true)
  })

  it('validates Dashboard offline recorded fallback matches identical SummaryResponse contract', () => {
    const fallback = getRecordedFallbackSummary()
    const parsed = summaryResponseSchema.safeParse(fallback)
    expect(parsed.success).toBe(true)
  })
})
