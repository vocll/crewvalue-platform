import { describe, expect, it } from 'vitest'
import { createApp } from '../src/index'

describe('Worker health & CORS', () => {
  it('returns ok on GET /health without leaking secrets', async () => {
    const app = createApp()
    const res = await app.request(
      '/health',
      { method: 'GET', headers: { Origin: 'http://localhost:5173' } },
      { DB: {} as D1Database, APP_ENV: 'test', CORS_ORIGIN: 'http://localhost:5173' }
    )
    expect(res.status).toBe(200)
    const json = (await res.json()) as Record<string, unknown>
    expect(json).toEqual({
      status: 'ok',
      service: 'crewvalue-api',
      env: 'test',
    })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    expect(res.headers.get('X-Request-ID')).toBeTruthy()
  })

  it('rejects disallowed origins in CORS header', async () => {
    const app = createApp()
    const res = await app.request(
      '/health',
      { method: 'GET', headers: { Origin: 'https://evil.example' } },
      { DB: {} as D1Database, APP_ENV: 'test', CORS_ORIGIN: 'http://localhost:5173' }
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('returns structured 404 with request_id', async () => {
    const app = createApp()
    const res = await app.request(
      '/v1/nonexistent',
      { method: 'GET', headers: { 'X-Request-ID': 'req-test-1' } },
      { DB: {} as D1Database, APP_ENV: 'test', CORS_ORIGIN: 'http://localhost:5173' }
    )
    expect(res.status).toBe(404)
    const json = (await res.json()) as { error: { code: string; request_id: string } }
    expect(json.error.code).toBe('not_found')
    expect(json.error.request_id).toBe('req-test-1')
  })
})
