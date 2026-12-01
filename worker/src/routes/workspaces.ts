import { Hono } from 'hono'
import { createWorkspaceRequestSchema } from '../contracts/schemas'
import {
  constantTimeEqual,
  generateBearerToken,
  hashBearerToken,
} from '../security/tokens'
import type { AppVariables, WorkerBindings } from '../types'

export const workspacesRouter = new Hono<{
  Bindings: WorkerBindings
  Variables: AppVariables
}>()

workspacesRouter.post('/v1/workspaces', async (c) => {
  const provisionSecret = c.env?.PROVISION_SECRET?.trim()
  if (provisionSecret) {
    const provided = c.req.header('X-Provision-Secret') ?? ''
    if (!constantTimeEqual(provided, provisionSecret)) {
      return c.json(
        {
          error: {
            code: 'unauthorized',
            message: 'Missing or invalid provisioning credential',
            request_id: c.get('requestId'),
          },
        },
        401,
      )
    }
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

  const parsed = createWorkspaceRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    return c.json(
      {
        error: {
          code: 'validation_error',
          message: 'Invalid workspace payload',
          request_id: c.get('requestId'),
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      },
      400,
    )
  }

  const workspaceId = `ws-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
  const bearerToken = generateBearerToken()
  const tokenHash = await hashBearerToken(bearerToken)
  const createdAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')

  await c.env.DB.prepare(
    'INSERT INTO workspaces (id, name, token_hash, is_public_demo, created_at, revoked_at) VALUES (?, ?, ?, 0, ?, NULL)',
  )
    .bind(workspaceId, parsed.data.name, tokenHash, createdAt)
    .run()

  return c.json(
    {
      workspace_id: workspaceId,
      name: parsed.data.name,
      bearer_token: bearerToken,
      created_at: createdAt,
    },
    201,
  )
})
