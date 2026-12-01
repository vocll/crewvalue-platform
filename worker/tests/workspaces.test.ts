import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/index'
import { verifyWorkspaceToken } from '../src/security/tokens'
import { createTestD1Database } from './helpers/testD1'

describe('POST /v1/workspaces (T38)', () => {
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.()
    }
  })

  it('creates workspace, stores only token_hash, and returns bearer_token once', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()

    const resp = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '  crewvalue-demo-shop  ' }),
      },
      { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '' },
    )

    expect(resp.status).toBe(201)
    const body = (await resp.json()) as {
      workspace_id: string
      name: string
      bearer_token: string
      created_at: string
    }
    expect(body.workspace_id).toMatch(/^ws-[a-f0-9]{16}$/)
    expect(body.name).toBe('crewvalue-demo-shop')
    expect(body.bearer_token.startsWith('cvw_')).toBe(true)

    const row = await ctx.db
      .prepare('SELECT id, name, token_hash, is_public_demo FROM workspaces WHERE id = ?')
      .bind(body.workspace_id)
      .first<{ id: string; name: string; token_hash: string; is_public_demo: number }>()
    expect(row).not.toBeNull()
    expect(row!.token_hash).not.toBe(body.bearer_token)
    expect(row!.is_public_demo).toBe(0)

    const auth = await verifyWorkspaceToken(ctx.db, `Bearer ${body.bearer_token}`, body.workspace_id)
    expect(auth?.id).toBe(body.workspace_id)
  })

  it('enforces PROVISION_SECRET when configured and validates payload strictly', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)
    const app = createApp()

    const unauth = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Demo' }),
      },
      { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '', PROVISION_SECRET: 'prov-secret-123' },
    )
    expect(unauth.status).toBe(401)

    const badBody = await app.request(
      '/v1/workspaces',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Provision-Secret': 'prov-secret-123',
        },
        body: JSON.stringify({ name: 'Demo', is_public_demo: true }),
      },
      { DB: ctx.db, APP_ENV: 'test', CORS_ORIGIN: '', PROVISION_SECRET: 'prov-secret-123' },
    )
    expect(badBody.status).toBe(400)
  })
})
