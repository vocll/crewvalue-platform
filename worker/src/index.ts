import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { summaryRouter } from './routes/demoSummary'
import { ingestRouter } from './routes/ingest'
import { workspacesRouter } from './routes/workspaces'
import type { AppVariables, WorkerBindings } from './types'

export function createApp() {
  const app = new Hono<{ Bindings: WorkerBindings; Variables: AppVariables }>()

  app.use('*', async (c, next) => {
    const requestId = c.req.header('X-Request-ID') || crypto.randomUUID().slice(0, 16)
    c.set('requestId', requestId)
    await next()
    c.header('X-Request-ID', requestId)
  })

  app.use('*', async (c, next) => {
    const allowedOrigins = (c.env?.CORS_ORIGIN || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const middleware = cors({
      origin: (origin) => {
        if (!origin) return ''
        return allowedOrigins.includes(origin) ? origin : ''
      },
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
      credentials: false,
      maxAge: 600,
    })
    return middleware(c, next)
  })

  app.get('/health', (c) => {
    return c.json({
      status: 'ok',
      service: 'crewvalue-api',
      env: c.env?.APP_ENV || 'unknown',
    })
  })

  app.route('/', workspacesRouter)
  app.route('/', ingestRouter)
  app.route('/', summaryRouter)

  app.notFound((c) => {
    return c.json(
      {
        error: {
          code: 'not_found',
          message: 'Route not found',
          request_id: c.get('requestId'),
        },
      },
      404
    )
  })

  app.onError((err, c) => {
    console.error('Worker unhandled error', {
      requestId: c.get('requestId'),
      name: err instanceof Error ? err.name : 'UnknownError',
    })
    return c.json(
      {
        error: {
          code: 'internal_error',
          message: 'Internal server error',
          request_id: c.get('requestId'),
        },
      },
      500
    )
  })

  return app
}

const app = createApp()

export default app
