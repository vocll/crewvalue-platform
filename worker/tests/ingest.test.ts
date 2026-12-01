import { afterEach, describe, expect, it } from 'vitest'
import canonicalSampleBatch from '../../shared/contracts/canonical_sample_batch.json'
import { createApp } from '../src/index'
import { createTestD1Database } from './helpers/testD1'

describe('POST /v1/ingest/batch (T39)', () => {
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.()
    }
  })

  async function provisionWorkspace(app: ReturnType<typeof createApp>, db: D1Database, name: string) {
    const res = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      },
      { DB: db, APP_ENV: 'test', CORS_ORIGIN: '' },
    )
    return (await res.json()) as { workspace_id: string; bearer_token: string }
  }

  function makeScopedBatch(workspaceId: string, batchId: string) {
    const batch = structuredClone(canonicalSampleBatch)
    batch.batch_id = batchId
    batch.workspace_id = workspaceId
    batch.runs = batch.runs.map((r) => ({ ...r, workspace_id: workspaceId }))
    batch.activity_events = batch.activity_events.map((e) => ({ ...e, workspace_id: workspaceId }))
    return batch
  }

  it('requires valid token, prevents cross-tenant writes, and blocks raw session keys/secrets', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()

    const ws1 = await provisionWorkspace(app, ctx.db, 'Workspace One')
    const ws2 = await provisionWorkspace(app, ctx.db, 'Workspace Two')
    const env = { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' }

    // Unauthenticated rejected
    const unauth = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(makeScopedBatch(ws1.workspace_id, 'b-1')),
      },
      env,
    )
    expect(unauth.status).toBe(401)

    // Cross-workspace token mismatch rejected (ws2 token writing to ws1)
    const crossTenant = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ws2.bearer_token}`,
        },
        body: JSON.stringify(makeScopedBatch(ws1.workspace_id, 'b-2')),
      },
      env,
    )
    expect(crossTenant.status).toBe(403)

    // Raw session key or Bearer token inside payload rejected before writes
    const dirty = makeScopedBatch(ws1.workspace_id, 'b-dirty') as Record<string, unknown>
    ;(dirty.attempts as Array<Record<string, unknown>>)[0].raw_session_key = 'secret-session'
    const dirtyRes = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ws1.bearer_token}`,
        },
        body: JSON.stringify(dirty),
      },
      env,
    )
    expect(dirtyRes.status).toBe(400)
  })

  it('ingests atomically and maintains batch + usage turn idempotency without double-counting', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()
    const ws = await provisionWorkspace(app, ctx.db, 'Idempotent WS')
    const env = { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' }

    const batch1 = makeScopedBatch(ws.workspace_id, 'batch-idem-001')
    const first = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ws.bearer_token}`,
        },
        body: JSON.stringify(batch1),
      },
      env,
    )
    expect(first.status).toBe(200)
    const body1 = (await first.json()) as { accepted: { usage_turns: number }; rejected: { count: number } }
    expect(body1.accepted.usage_turns).toBe(2)
    expect(body1.rejected.count).toBe(0)

    // Replay same batch_id -> idempotent 200 without duplicate rows
    const replay = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ws.bearer_token}`,
        },
        body: JSON.stringify(batch1),
      },
      env,
    )
    expect(replay.status).toBe(200)

    // New batch updating snapshot_version = 2 reconciles turn row cleanly
    const batch2 = makeScopedBatch(ws.workspace_id, 'batch-idem-002')
    batch2.usage_turns[0] = { ...batch2.usage_turns[0], credits: 0.25, snapshot_version: 2 }
    const second = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ws.bearer_token}`,
        },
        body: JSON.stringify(batch2),
      },
      env,
    )
    expect(second.status).toBe(200)

    const countRow = await ctx.db
      .prepare('SELECT COUNT(*) AS cnt FROM usage_turns')
      .first<{ cnt: number }>()
    expect(countRow?.cnt).toBe(2)

    const updatedTurn = await ctx.db
      .prepare('SELECT credits, snapshot_version FROM usage_turns WHERE attempt_id = ? AND ordinal = 1')
      .bind('att-1')
      .first<{ credits: number; snapshot_version: number }>()
    expect(updatedTurn?.credits).toBe(0.25)
    expect(updatedTurn?.snapshot_version).toBe(2)

    // Older snapshot_version=1 arriving in a later batch must NOT downgrade snapshot_version=2
    const staleBatch = makeScopedBatch(ws.workspace_id, 'batch-stale-003')
    staleBatch.usage_turns[0] = { ...staleBatch.usage_turns[0], credits: 0.05, snapshot_version: 1 }
    const staleRes = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ws.bearer_token}` },
        body: JSON.stringify(staleBatch),
      },
      env,
    )
    expect(staleRes.status).toBe(200)

    const preservedTurn = await ctx.db
      .prepare('SELECT credits, snapshot_version FROM usage_turns WHERE attempt_id = ? AND ordinal = 1')
      .bind('att-1')
      .first<{ credits: number; snapshot_version: number }>()
    expect(preservedTurn?.credits).toBe(0.25)
    expect(preservedTurn?.snapshot_version).toBe(2)

    // Duplicate activity_events across multiple distinct batches do not duplicate rows
    const evtCount = await ctx.db
      .prepare('SELECT COUNT(*) AS cnt FROM activity_events WHERE workspace_id = ?')
      .bind(ws.workspace_id)
      .first<{ cnt: number }>()
    expect(evtCount?.cnt).toBe(batch1.activity_events.length)

    // Another workspace cannot hijack an already-recorded batch_id (409)
    const wsOther = await provisionWorkspace(app, ctx.db, 'Hijack Attempt WS')
    const hijackBatch = makeScopedBatch(wsOther.workspace_id, 'batch-idem-001')
    const hijackRes = await app.request(
      '/v1/ingest/batch',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wsOther.bearer_token}`,
        },
        body: JSON.stringify(hijackBatch),
      },
      env,
    )
    expect(hijackRes.status).toBe(409)
  })
})
