import { Hono } from 'hono'
import { verifyWorkspaceToken } from '../security/tokens'
import {
  buildEmptyDemoSummaryResponse,
  buildWorkspaceSummaryResponse,
  type WorkspaceSummaryRow,
} from '../services/summaryBuilder'
import type { AppVariables, WorkerBindings } from '../types'

const SAFE_WORKSPACE_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/

export const summaryRouter = new Hono<{
  Bindings: WorkerBindings
  Variables: AppVariables
}>()

summaryRouter.get('/v1/demo/summary', async (c) => {
  const explicitDemoId = c.env?.PUBLIC_DEMO_WORKSPACE_ID?.trim()

  let demoWs: WorkspaceSummaryRow | null = null
  if (explicitDemoId) {
    demoWs = await c.env.DB.prepare(
      'SELECT id, name, created_at FROM workspaces WHERE id = ? AND is_public_demo = 1 AND revoked_at IS NULL LIMIT 1',
    )
      .bind(explicitDemoId)
      .first<WorkspaceSummaryRow>()
  } else {
    demoWs = await c.env.DB.prepare(
      'SELECT id, name, created_at FROM workspaces WHERE is_public_demo = 1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1',
    ).first<WorkspaceSummaryRow>()
  }

  if (!demoWs) {
    return c.json(buildEmptyDemoSummaryResponse())
  }

  const summary = await buildWorkspaceSummaryResponse(c.env.DB, demoWs, {
    mode: 'recorded',
    label: 'Recorded crewvalue-demo-shop cohort',
  })
  return c.json(summary)
})

summaryRouter.get('/v1/workspaces/:id/summary', async (c) => {
  const targetId = c.req.param('id')
  if (!SAFE_WORKSPACE_ID_RE.test(targetId)) {
    return c.json(
      {
        error: {
          code: 'invalid_workspace_id',
          message: 'Invalid workspace identifier',
          request_id: c.get('requestId'),
        },
      },
      400,
    )
  }

  const workspace = await verifyWorkspaceToken(
    c.env.DB,
    c.req.header('Authorization'),
    targetId,
  )
  if (!workspace) {
    return c.json(
      {
        error: {
          code: 'unauthorized',
          message: 'Valid workspace bearer token required for workspace summary',
          request_id: c.get('requestId'),
        },
      },
      401,
    )
  }

  const summary = await buildWorkspaceSummaryResponse(c.env.DB, workspace, {
    mode: 'live',
    label: `Workspace cohort: ${workspace.name}`,
  })
  return c.json(summary)
})
