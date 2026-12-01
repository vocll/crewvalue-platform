import { afterEach, describe, expect, it } from 'vitest'
import {
  constantTimeEqual,
  extractBearerToken,
  generateBearerToken,
  hashBearerToken,
  revokeWorkspaceToken,
  rotateWorkspaceToken,
  verifyWorkspaceToken,
} from '../src/security/tokens'
import { createTestD1Database } from './helpers/testD1'

describe('Workspace token security (T37)', () => {
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.()
    }
  })

  it('generates high-entropy tokens, hashes via SHA-256, and verifies in constant time', async () => {
    const t1 = generateBearerToken()
    const t2 = generateBearerToken()
    expect(t1).not.toBe(t2)
    expect(t1.startsWith('cvw_')).toBe(true)
    expect(t1.length).toBeGreaterThanOrEqual(68)

    const h1 = await hashBearerToken(t1)
    const h2 = await hashBearerToken(t2)
    expect(h1).toHaveLength(64)
    expect(constantTimeEqual(h1, h1)).toBe(true)
    expect(constantTimeEqual(h1, h2)).toBe(false)
    expect(constantTimeEqual(h1, h1.slice(0, 10))).toBe(false)
    expect(constantTimeEqual('', '')).toBe(false)

    expect(extractBearerToken(`Bearer ${t1}`)).toBe(t1)
    expect(extractBearerToken('Basic abc')).toBeNull()
    expect(extractBearerToken('Bearer short')).toBeNull()
  })

  it('supports token verification, rotation, and permanent revocation in D1', async () => {
    const ctx = createTestD1Database()
    cleanups.push(ctx.cleanup)

    const token = generateBearerToken()
    const hash = await hashBearerToken(token)
    await ctx.db
      .prepare(
        'INSERT INTO workspaces (id, name, token_hash, is_public_demo, created_at) VALUES (?, ?, ?, 0, ?)',
      )
      .bind('ws-sec-1', 'Security Test WS', hash, '2026-12-01T00:00:00Z')
      .run()

    // Valid token authenticates
    const verified = await verifyWorkspaceToken(ctx.db, `Bearer ${token}`, 'ws-sec-1')
    expect(verified?.id).toBe('ws-sec-1')

    // Wrong workspace ID fails
    expect(await verifyWorkspaceToken(ctx.db, `Bearer ${token}`, 'ws-other')).toBeNull()

    // Rotate invalidates old token and activates new token
    const rotated = await rotateWorkspaceToken(ctx.db, 'ws-sec-1')
    expect(rotated).not.toBeNull()
    expect(await verifyWorkspaceToken(ctx.db, `Bearer ${token}`, 'ws-sec-1')).toBeNull()
    expect(
      (await verifyWorkspaceToken(ctx.db, `Bearer ${rotated!.bearerToken}`, 'ws-sec-1'))?.id,
    ).toBe('ws-sec-1')

    // Revoke invalidates token permanently and prevents rotation
    expect(await revokeWorkspaceToken(ctx.db, 'ws-sec-1')).toBe(true)
    expect(
      await verifyWorkspaceToken(ctx.db, `Bearer ${rotated!.bearerToken}`, 'ws-sec-1'),
    ).toBeNull()
    expect(await rotateWorkspaceToken(ctx.db, 'ws-sec-1')).toBeNull()
  })
})
