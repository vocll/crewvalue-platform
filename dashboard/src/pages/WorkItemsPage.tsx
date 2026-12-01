import { ArrowRight } from 'lucide-react'
import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { StatusBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyStateView } from '@/components/ui/StateViews'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import { formatCredits, formatInteger, formatTimestampIST } from '@/utils/format'

export function WorkItemsPage() {
  const { summary } = useDemoSummary()
  const [searchParams, setSearchParams] = useSearchParams()
  const runFilter = searchParams.get('run') || 'all'
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const runFilterId = useId()
  const statusFilterId = useId()

  if (!summary) {
    return null
  }

  const filtered = summary.work_items.filter((wi) => {
    if (runFilter !== 'all' && wi.run_id !== runFilter) return false
    if (statusFilter !== 'all' && wi.status !== statusFilter) return false
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="type-h1">Work Items &amp; Deliverable Attribution</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Inspect Definition of Done criteria, attempt counts, rework costs, and independent coverage.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div>
            <label htmlFor={runFilterId} className="block text-xs font-medium text-neutral-500 mb-1">
              Run Filter
            </label>
            <select
              id={runFilterId}
              value={runFilter}
              onChange={(e) => {
                const next = e.target.value
                if (next === 'all') {
                  searchParams.delete('run')
                  setSearchParams(searchParams)
                } else {
                  setSearchParams({ run: next })
                }
              }}
              className="h-9 px-3 rounded-md border border-neutral-200 bg-paper text-sm text-forest"
            >
              <option value="all">All runs ({summary.runs.length})</option>
              {summary.runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.goal}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={statusFilterId} className="block text-xs font-medium text-neutral-500 mb-1">
              Verification Status
            </label>
            <select
              id={statusFilterId}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-neutral-200 bg-paper text-sm text-forest"
            >
              <option value="all">All statuses</option>
              <option value="accepted">Accepted</option>
              <option value="failed">Failed</option>
              <option value="in_progress">In Progress</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyStateView
          title="No matching work items"
          message="No work items match the current filter criteria."
          actionLabel={runFilter !== 'all' || statusFilter !== 'all' ? 'Clear Filters' : undefined}
          onAction={() => {
            setStatusFilter('all')
            setSearchParams({})
          }}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((wi) => (
            <Card key={wi.id} className="hover:border-evergreen/40 transition-colors">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/demo/work-items/${encodeURIComponent(wi.id)}`}
                      className="type-h3 hover:text-evergreen transition-colors"
                    >
                      {wi.title}
                    </Link>
                    <StatusBadge status={wi.status} />
                    <StatusBadge status={wi.coverage_status} prefix="Coverage" />
                  </div>
                  <p className="text-sm text-graphite">{wi.definition_of_done}</p>
                  <p className="text-xs text-neutral-500">
                    {wi.coverage_reason} &bull; Updated {formatTimestampIST(wi.updated_at)}
                  </p>
                </div>

                <Link
                  to={`/demo/work-items/${encodeURIComponent(wi.id)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-forest text-lime hover:bg-evergreen hover:text-paper transition-colors shrink-0"
                >
                  Inspect Attempts &amp; Proof
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 mt-4 pt-3 border-t border-neutral-100 text-xs">
                <div>
                  <span className="text-neutral-500 block">Observed Expenditure</span>
                  <span className="font-semibold text-sm text-forest tabular-nums">
                    {formatCredits(wi.observed_credits)}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Total Attempts (Failed)</span>
                  <span className="font-semibold text-sm text-forest tabular-nums">
                    {formatInteger(wi.attempt_count)} ({formatInteger(wi.failed_attempt_count)} failed)
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Accepted Commit SHA</span>
                  <span className="font-mono text-sm text-forest">
                    {wi.accepted_commit_sha ?? 'Not accepted'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Measurement Coverage</span>
                  <span className="font-semibold text-sm text-forest capitalize">
                    {wi.coverage_status}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
