import { afterEach, describe, expect, it } from 'vitest'
import canonicalSampleBatch from '../../shared/contracts/canonical_sample_batch.json'
import type { SummaryResponse } from '../../shared/contracts/types'
import seedSql from '../seeds/0001_recorded_demo.sql?raw'
import { createApp } from '../src/index'
import { createTestD1Database } from './helpers/testD1'

describe('GET /v1/demo/summary (T40)', () => {
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.()
    }
  })

  it('never leaks private workspaces when no public demo dataset is published', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()
    const env = { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' }

    const wsRes = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Private Workspace' }),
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

    const demoRes = await app.request('/v1/demo/summary', {}, env)
    expect(demoRes.status).toBe(200)
    const summary = (await demoRes.json()) as SummaryResponse
    expect(summary.mode).toBe('recorded')
    expect(summary.cohort.workspace_id).toBe('demo-unconfigured')
    expect(summary.metrics.work_items_count).toBe(0)
    expect(summary.metrics.cpad).toBeNull()
  })

  it('returns curated public demo summary with exact CPAD, failed attempts, and no secrets', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()
    const env = { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' }

    const wsRes = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'crewvalue-demo-shop Public' }),
      },
      env,
    )
    const ws = (await wsRes.json()) as { workspace_id: string; bearer_token: string }

    const batch = structuredClone(canonicalSampleBatch)
    batch.workspace_id = ws.workspace_id
    batch.runs = batch.runs.map((r) => ({ ...r, workspace_id: ws.workspace_id }))
    batch.activity_events = batch.activity_events.map((e) => ({ ...e, workspace_id: ws.workspace_id }))
    const ingestRes = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ws.bearer_token}` },
        body: JSON.stringify(batch),
      },
      env,
    )
    expect(ingestRes.status).toBe(200)

    // Explicitly publish this workspace as the curated public demo
    await ctx.db.prepare('UPDATE workspaces SET is_public_demo = 1 WHERE id = ?').bind(ws.workspace_id).run()

    const demoRes = await app.request('/v1/demo/summary', {}, env)
    expect(demoRes.status).toBe(200)
    const summary = (await demoRes.json()) as SummaryResponse
    const rawText = JSON.stringify(summary)
    expect(rawText).not.toContain('token_hash')
    expect(rawText).not.toContain(ws.bearer_token)

    expect(summary.mode).toBe('recorded')
    expect(summary.cohort.workspace_id).toBe(ws.workspace_id)
    expect(summary.metrics.work_items_count).toBe(1)
    expect(summary.metrics.accepted_deliverables_count).toBe(1)
    expect(summary.metrics.attempts_count).toBe(2)
    expect(summary.metrics.failed_attempts_count).toBe(1)
    expect(summary.metrics.coverage_status).toBe('complete')
    expect(summary.metrics.observed_credits).toBeCloseTo(0.1727430734660033 + 0.17393444494195687, 12)
    expect(summary.metrics.cpad).toBe(summary.metrics.observed_credits)
    expect(summary.model_breakdown).toHaveLength(1)
    expect(summary.model_breakdown[0].model).toBe('auto')
  })

  it('serves authenticated GET /v1/workspaces/:id/summary and blocks missing/cross-tenant tokens', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()
    const env = { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' }

    const ws1Res = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Private Auth WS' }),
      },
      env,
    )
    const ws1 = (await ws1Res.json()) as { workspace_id: string; bearer_token: string }

    const ws2Res = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Other WS' }),
      },
      env,
    )
    const ws2 = (await ws2Res.json()) as { workspace_id: string; bearer_token: string }

    const batch = structuredClone(canonicalSampleBatch)
    batch.workspace_id = ws1.workspace_id
    batch.runs = batch.runs.map((r) => ({ ...r, workspace_id: ws1.workspace_id }))
    batch.activity_events = batch.activity_events.map((e) => ({ ...e, workspace_id: ws1.workspace_id }))
    await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ws1.bearer_token}` },
        body: JSON.stringify(batch),
      },
      env,
    )

    // Unauthenticated rejected
    expect((await app.request(`/v1/workspaces/${ws1.workspace_id}/summary`, {}, env)).status).toBe(401)
    // Cross-workspace token rejected
    expect(
      (
        await app.request(
          `/v1/workspaces/${ws1.workspace_id}/summary`,
          { headers: { Authorization: `Bearer ${ws2.bearer_token}` } },
          env,
        )
      ).status,
    ).toBe(401)

    // Valid token returns workspace summary
    const okRes = await app.request(
      `/v1/workspaces/${ws1.workspace_id}/summary`,
      { headers: { Authorization: `Bearer ${ws1.bearer_token}` } },
      env,
    )
    expect(okRes.status).toBe(200)
    const body = (await okRes.json()) as SummaryResponse
    expect(body.mode).toBe('live')
    expect(body.cohort.workspace_id).toBe(ws1.workspace_id)
    expect(body.metrics.accepted_deliverables_count).toBe(1)
  })

  it('serves immutable 0001_recorded_demo.sql seed with Recorded session metadata', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    await ctx.db.exec(seedSql)

    const app = createApp()
    const res = await app.request('/v1/demo/summary', {}, { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' })
    expect(res.status).toBe(200)
    const summary = (await res.json()) as SummaryResponse
    expect(summary.mode).toBe('recorded')
    expect(summary.captured_at).toBe('2026-11-30T18:15:42Z')
    expect(summary.metrics.accepted_deliverables_count).toBe(1)
    expect(summary.metrics.failed_attempts_count).toBe(1)
    expect(summary.metrics.cpad).toBeCloseTo(0.1727430734660033 + 0.17393444494195687, 12)
  })
})
