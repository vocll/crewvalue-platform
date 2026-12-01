import { AlertTriangle, CheckCircle2, FileQuestion, RefreshCw, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'
import { Card } from './Card'

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading CREWVALUE summary" className="space-y-6 animate-pulse">
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((idx) => (
          <div key={idx} className="bg-paper rounded-lg border border-neutral-200 p-5 h-32 space-y-3">
            <div className="h-3 w-24 rounded bg-neutral-200" />
            <div className="h-8 w-36 rounded bg-neutral-100" />
            <div className="h-3 w-44 rounded bg-neutral-100" />
          </div>
        ))}
      </div>
      <div className="bg-paper rounded-lg border border-neutral-200 p-6 h-56 space-y-4">
        <div className="h-5 w-48 rounded bg-neutral-200" />
        <div className="h-4 w-full rounded bg-neutral-100" />
        <div className="h-4 w-5/6 rounded bg-neutral-100" />
        <div className="h-4 w-2/3 rounded bg-neutral-100" />
      </div>
    </div>
  )
}

export function EmptyStateView({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string
  message: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <Card className="py-12 px-6 text-center flex flex-col items-center justify-center">
      <div className="w-11 h-11 rounded-full bg-neutral-100 flex items-center justify-center text-evergreen mb-3">
        <FileQuestion className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="type-h3">{title}</h3>
      <p className="text-sm text-neutral-500 max-w-md mt-1.5">{message}</p>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </Card>
  )
}

export function ErrorStateView({
  title = 'Unable to load public summary',
  message,
  onRetry,
  onUseRecordedFallback,
  retrying = false,
}: {
  title?: string
  message: string
  onRetry: () => void
  onUseRecordedFallback?: () => void
  retrying?: boolean
}) {
  return (
    <Card role="alert" className="border-danger/30 bg-paper">
      <div className="flex flex-wrap items-start gap-4">
        <div className="w-10 h-10 rounded-full bg-danger/10 text-danger flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-[240px]">
          <h3 className="type-h3 text-forest">{title}</h3>
          <p className="text-sm text-graphite mt-1">{message}</p>
          <p className="text-xs text-neutral-500 mt-1">
            Missing telemetry or offline API states are never disguised as zero spend.
          </p>
          <div className="flex flex-wrap gap-2.5 mt-4">
            <Button variant="primary" size="sm" onClick={onRetry} disabled={retrying}>
              <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
              {retrying ? 'Retrying...' : 'Retry API Fetch'}
            </Button>
            {onUseRecordedFallback && (
              <Button variant="outline" size="sm" onClick={onUseRecordedFallback}>
                View Recorded Baseline Snapshot
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}

export function ToastBanner({
  message,
  tone = 'success',
  onDismiss,
  action,
}: {
  message: string
  tone?: 'success' | 'warning'
  onDismiss?: () => void
  action?: ReactNode
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-md border px-4 py-2.5 text-sm flex flex-wrap items-center justify-between gap-3 transition-opacity duration-[180ms] ${
        tone === 'warning'
          ? 'bg-warning/10 border-warning/30 text-forest'
          : 'bg-success/10 border-success/30 text-forest'
      }`}
    >
      <div className="flex items-center gap-2">
        {tone === 'warning' ? (
          <AlertTriangle className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
        )}
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-black/5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
