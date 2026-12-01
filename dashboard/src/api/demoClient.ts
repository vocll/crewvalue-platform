import { CONTRACT_SCHEMA_VERSION, type SummaryResponse } from '@shared/contracts/types'

export class DashboardApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number | null = null,
    public readonly code = 'network_error',
    public readonly requestId?: string,
  ) {
    super(message)
    this.name = 'DashboardApiError'
  }
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '')
  }
  return ''
}

function isValidSummaryResponse(value: unknown): value is SummaryResponse {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    obj.schema_version === CONTRACT_SCHEMA_VERSION &&
    (obj.mode === 'recorded' || obj.mode === 'live') &&
    typeof obj.captured_at === 'string' &&
    typeof obj.cohort === 'object' &&
    obj.cohort !== null &&
    typeof obj.metrics === 'object' &&
    obj.metrics !== null &&
    Array.isArray(obj.runs) &&
    Array.isArray(obj.work_items)
  )
}

/** Fetch public read-only recorded demo summary from Worker GET /v1/demo/summary (no tokens). */
export async function fetchDemoSummary(options?: {
  baseUrl?: string
  timeoutMs?: number
  signal?: AbortSignal
}): Promise<SummaryResponse> {
  const baseUrl = (options?.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, '')
  const url = `${baseUrl}/v1/demo/summary`
  const controller = new AbortController()
  const timeoutMs = options?.timeoutMs ?? 12_000
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  const handleExternalAbort = () => controller.abort()
  options?.signal?.addEventListener('abort', handleExternalAbort, { once: true })

  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    })

    if (!resp.ok) {
      let code = `http_${resp.status}`
      let msg = `Cloud API returned HTTP ${resp.status}`
      let reqId: string | undefined
      try {
        const errBody = (await resp.json()) as {
          error?: { code?: string; message?: string; request_id?: string }
        }
        if (errBody?.error?.code) code = errBody.error.code
        if (errBody?.error?.message) msg = errBody.error.message
        if (errBody?.error?.request_id) reqId = errBody.error.request_id
      } catch {
        // Keep safe HTTP status fallback message when body is non-JSON.
      }
      throw new DashboardApiError(msg, resp.status, code, reqId)
    }

    const payload: unknown = await resp.json()
    if (!isValidSummaryResponse(payload)) {
      throw new DashboardApiError(
        'Summary response did not match canonical schema v1',
        resp.status,
        'invalid_contract',
      )
    }
    return payload
  } catch (err) {
    if (err instanceof DashboardApiError) {
      throw err
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new DashboardApiError('Timed out waiting for summary API response', null, 'timeout')
    }
    throw new DashboardApiError(
      err instanceof Error ? err.message : 'Unable to reach CREWVALUE public summary API',
      null,
      'network_error',
    )
  } finally {
    window.clearTimeout(timer)
    options?.signal?.removeEventListener('abort', handleExternalAbort)
  }
}
