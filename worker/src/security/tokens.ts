import type { Context, MiddlewareHandler } from 'hono'
import type { AppVariables, WorkerBindings } from '../types'

const TOKEN_PREFIX = 'cvw_'
const TOKEN_RANDOM_BYTES = 32

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Generate a high-entropy random bearer token (returned once only to workspace owner). */
export function generateBearerToken(): string {
  const randomBytes = new Uint8Array(TOKEN_RANDOM_BYTES)
  crypto.getRandomValues(randomBytes)
  return `${TOKEN_PREFIX}${toHex(randomBytes)}`
}

/** Hash a plaintext bearer token using SHA-256 before storing in D1. */
export async function hashBearerToken(token: string): Promise<string> {
  const encoded = new TextEncoder().encode(token)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return toHex(new Uint8Array(digest))
}

/** Constant-time equality comparison for equal- or unequal-length hex/string secrets. */
export function constantTimeEqual(a: string, b: string): boolean {
  const bytesA = new TextEncoder().encode(a)
  const bytesB = new TextEncoder().encode(b)
  const maxLen = Math.max(bytesA.length, bytesB.length)
  let diff = bytesA.length ^ bytesB.length
  for (let i = 0; i < maxLen; i += 1) {
    const byteA = i < bytesA.length ? bytesA[i] : 0
    const byteB = i < bytesB.length ? bytesB[i] : 0
    diff |= byteA ^ byteB
  }
  return diff === 0 && bytesA.length > 0
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null
  const match = /^Bearer\s+([^\s]+)$/i.exec(authHeader.trim())
  if (!match) return null
  const token = match[1]
  if (token.length < 16 || token.length > 256) return null
  return token
}

export interface WorkspaceAuthRow {
  id: string
  name: string
  token_hash: string
  is_public_demo: number
  created_at: string
  revoked_at: string | null
}

/** Authenticate an Authorization Bearer token against non-revoked D1 workspaces. */
export async function verifyWorkspaceToken(
  db: D1Database,
  authHeader: string | undefined,
  expectedWorkspaceId?: string,
): Promise<WorkspaceAuthRow | null> {
  const token = extractBearerToken(authHeader)
  if (!token) return null

  const candidateHash = await hashBearerToken(token)

  let row: WorkspaceAuthRow | null = null
  if (expectedWorkspaceId) {
    row = await db
      .prepare(
        'SELECT id, name, token_hash, is_public_demo, created_at, revoked_at FROM workspaces WHERE id = ? LIMIT 1',
      )
      .bind(expectedWorkspaceId)
      .first<WorkspaceAuthRow>()
  } else {
    row = await db
      .prepare(
        'SELECT id, name, token_hash, is_public_demo, created_at, revoked_at FROM workspaces WHERE token_hash = ? AND revoked_at IS NULL LIMIT 1',
      )
      .bind(candidateHash)
      .first<WorkspaceAuthRow>()
  }

  if (!row || row.revoked_at !== null) {
    return null
  }
  if (!constantTimeEqual(candidateHash, row.token_hash)) {
    return null
  }
  return row
}

/** Revoke a workspace bearer token permanently (sets revoked_at timestamp). */
export async function revokeWorkspaceToken(db: D1Database, workspaceId: string): Promise<boolean> {
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  const res = await db
    .prepare('UPDATE workspaces SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL')
    .bind(now, workspaceId)
    .run()
  return (res.meta?.changes ?? 0) > 0
}

/** Rotate a workspace bearer token atomically, returning the new plaintext token once. */
export async function rotateWorkspaceToken(
  db: D1Database,
  workspaceId: string,
): Promise<{ bearerToken: string; tokenHash: string } | null> {
  const existing = await db
    .prepare('SELECT id FROM workspaces WHERE id = ? AND revoked_at IS NULL LIMIT 1')
    .bind(workspaceId)
    .first<{ id: string }>()
  if (!existing) {
    return null
  }
  const bearerToken = generateBearerToken()
  const tokenHash = await hashBearerToken(bearerToken)
  const res = await db
    .prepare('UPDATE workspaces SET token_hash = ? WHERE id = ? AND revoked_at IS NULL')
    .bind(tokenHash, workspaceId)
    .run()
  if ((res.meta?.changes ?? 0) < 1) {
    return null
  }
  return { bearerToken, tokenHash }
}

/** Hono middleware enforcing valid workspace Bearer token on protected routes. */
export function requireWorkspaceAuth(
  resolveWorkspaceId?: (c: Context<{ Bindings: WorkerBindings; Variables: AppVariables }>) => string | undefined,
): MiddlewareHandler<{ Bindings: WorkerBindings; Variables: AppVariables }> {
  return async (c, next) => {
    const expectedWsId = resolveWorkspaceId ? resolveWorkspaceId(c) : undefined
    const workspace = await verifyWorkspaceToken(
      c.env.DB,
      c.req.header('Authorization'),
      expectedWsId,
    )
    if (!workspace) {
      return c.json(
        {
          error: {
            code: 'unauthorized',
            message: 'Invalid, missing, or revoked workspace bearer token',
            request_id: c.get('requestId'),
          },
        },
        401,
      )
    }
    c.set('workspaceId', workspace.id)
    await next()
  }
}
