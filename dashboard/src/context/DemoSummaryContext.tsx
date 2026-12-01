import type { SummaryResponse } from '@shared/contracts/types'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { DashboardApiError, fetchDemoSummary } from '@/api/demoClient'
import { getRecordedFallbackSummary } from '@/api/recordedFallback'

export interface DemoSummaryState {
  summary: SummaryResponse | null
  loading: boolean
  refreshing: boolean
  error: string | null
  errorCode: string | null
  isRecordedFallback: boolean
  lastLoadedAt: string | null
  retry: () => Promise<void>
  useRecordedSnapshot: () => void
}

const DemoSummaryContext = createContext<DemoSummaryState | null>(null)

export function DemoSummaryProvider({
  children,
  initialSummary = null,
}: {
  children: ReactNode
  initialSummary?: SummaryResponse | null
}) {
  const [summary, setSummary] = useState<SummaryResponse | null>(initialSummary)
  const [loading, setLoading] = useState(initialSummary === null)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const [isRecordedFallback, setIsRecordedFallback] = useState(false)
  const [lastLoadedAt, setLastLoadedAt] = useState<string | null>(null)

  const load = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setLoading(true)
    } else {
      setRefreshing(true)
    }
    setError(null)
    setErrorCode(null)

    try {
      const payload = await fetchDemoSummary()
      setSummary(payload)
      setIsRecordedFallback(false)
      setLastLoadedAt(new Date().toISOString())
    } catch (err) {
      if (err instanceof DashboardApiError) {
        setError(err.message)
        setErrorCode(err.code)
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load public demo summary')
        setErrorCode('unknown_error')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load(true)
  }, [load])

  const retry = useCallback(async () => {
    await load(summary === null)
  }, [load, summary])

  const useRecordedSnapshot = useCallback(() => {
    setSummary(getRecordedFallbackSummary())
    setIsRecordedFallback(true)
    setError(null)
    setErrorCode(null)
    setLoading(false)
    setLastLoadedAt(new Date().toISOString())
  }, [])

  return (
    <DemoSummaryContext.Provider
      value={{
        summary,
        loading,
        refreshing,
        error,
        errorCode,
        isRecordedFallback,
        lastLoadedAt,
        retry,
        useRecordedSnapshot,
      }}
    >
      {children}
    </DemoSummaryContext.Provider>
  )
}

export function useDemoSummary(): DemoSummaryState {
  const ctx = useContext(DemoSummaryContext)
  if (!ctx) {
    throw new Error('useDemoSummary must be used inside DemoSummaryProvider')
  }
  return ctx
}
