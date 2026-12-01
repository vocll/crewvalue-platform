import { ArrowRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CoverageNoticeBanner } from '@/components/CoverageNoticeBanner'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { EmptyStateView } from '@/components/ui/StateViews'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import { sortActivityTimeline } from '@/utils/analytics'
import {
  formatCpad,
  formatCredits,
  formatCreditsCompact,
  formatInteger,
  formatTimestampIST,
} from '@/utils/format'

export function OverviewPage() {
  const { summary, isRecordedFallback } = useDemoSummary()

  if (!summary) {
    return (
      <EmptyStateView
        title="No summary loaded"
        message="Public cohort summary has not been loaded yet."
      />
    )
  }

  const { metrics, cohort, coverage_disclosures: disclosures } = summary
  const orderedEvents = sortActivityTimeline(summary.activity_events)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={summary.mode === 'live' && !isRecordedFallback ? 'success' : 'forest'}>
              {summary.mode === 'live' && !isRecordedFallback ? 'Live' : 'Recorded session'}
            </Badge>
            <span className="text-xs text-neutral-500">Cohort: {cohort.label}</span>
          </div>
          <h1 className="type-h1 mt-1">Verified Work Economics Overview</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Direct-session credits attributed across all attempts (including rework) per
            independently accepted deliverable.
          </p>
        </div>
        <div className="text-xs text-neutral-500 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Captured {formatTimestampIST(summary.captured_at)}</span>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          accent
          label="CPAD (Cost / Accepted Deliverable)"
          value={formatCpad(
            metrics.cpad,
            metrics.accepted_deliverables_count,
            metrics.coverage_status,
          )}
          unit="credits per accepted deliverable"
          badge={
            <StatusBadge
              status={metrics.accepted_deliverables_count === 0 ? 'empty' : metrics.coverage_status}
            />
          }
          footnote={
            metrics.accepted_deliverables_count === 0
              ? 'N/A — denominator counts independently verified deliverables only.'
              : `Cohort numerator ${formatCreditsCompact(metrics.observed_credits)} / ${metrics.accepted_deliverables_count} accepted.`
          }
        />

        <MetricCard
          label="Observed Direct Expenditure"
          value={formatCreditsCompact(metrics.observed_credits)}
          unit={metrics.unit}
          badge={<StatusBadge status={metrics.coverage_status} />}
          footnote={`Across ${formatInteger(metrics.measured_sessions_count)} direct session(s); subagent turns excluded.`}
        />

        <MetricCard
          label="Accepted Deliverables"
          value={`${formatInteger(metrics.accepted_deliverables_count)} / ${formatInteger(metrics.work_items_count)}`}
          unit="verified work items"
          footnote="Acceptance requires passing an allowlisted suite for the submitted commit."
        />

        <MetricCard
          label="Failed Attempts / Rework"
          value={formatInteger(metrics.failed_attempts_count)}
          unit={`of ${formatInteger(metrics.attempts_count)} total attempts`}
          badge={
            metrics.failed_attempts_count > 0 ? (
              <Badge tone="warning">Retained in CPAD</Badge>
            ) : undefined
          }
          footnote="Failed and retried attempt expenditure stays inside cohort totals."
        />
      </div>

      <CoverageNoticeBanner metrics={metrics} disclosures={disclosures} compact />

      {(summary.mode === 'recorded' || isRecordedFallback) && (
        <Card className="border-forest/20 bg-neutral-100/70">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-graphite">
            <span>
              <strong className="text-forest">Recorded session disclosure:</strong> Showing
              genuine Kiro Crew execution and pytest evidence captured at{' '}
              <strong className="text-forest">{formatTimestampIST(summary.captured_at)}</strong>,
              preserved immutable without synthetic adjustments.
            </span>
            <Badge tone="forest">Recorded session</Badge>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Work Items Snapshot */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Deliverable Attribution Summary</CardTitle>
              <CardDescription>
                Each work item aggregates every attempt session, including failed retries.
              </CardDescription>
            </div>
            <Link
              to="/demo/work-items"
              className="inline-flex items-center gap-1 text-xs font-semibold text-evergreen hover:text-forest"
            >
              All Work Items
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>

          {summary.work_items.length === 0 ? (
            <EmptyStateView
              title="No work items in cohort"
              message="Publish a recorded or synced workspace snapshot to inspect verified deliverables."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs text-neutral-500 uppercase">
                    <th className="py-2 pr-4 font-medium">Work Item</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Attempts</th>
                    <th className="py-2 pr-4 font-medium">Observed Spend</th>
                    <th className="py-2 font-medium">Commit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {summary.work_items.map((wi) => (
                    <tr key={wi.id} className="hover:bg-canvas/70 transition-colors">
                      <td className="py-3 pr-4">
                        <Link
                          to={`/demo/work-items/${encodeURIComponent(wi.id)}`}
                          className="font-semibold text-forest hover:text-evergreen underline-offset-4 hover:underline"
                        >
                          {wi.title}
                        </Link>
                        <p className="text-xs text-neutral-500 line-clamp-1 mt-0.5">
                          {wi.definition_of_done}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={wi.status} />
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        {formatInteger(wi.attempt_count)}{' '}
                        <span className="text-xs text-neutral-500">
                          ({formatInteger(wi.failed_attempt_count)} failed)
                        </span>
                      </td>
                      <td className="py-3 pr-4 tabular-nums font-medium">
                        {formatCredits(wi.observed_credits)}
                      </td>
                      <td className="py-3 font-mono text-xs text-neutral-500">
                        {wi.accepted_commit_sha ?? 'Unverified'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Activity Timeline */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Activity Timeline</CardTitle>
              <CardDescription>Persisted chronological execution &amp; acceptance events.</CardDescription>
            </div>
          </CardHeader>

          {orderedEvents.length === 0 ? (
            <p className="text-sm text-neutral-500">No persisted activity events in this cohort.</p>
          ) : (
            <ol className="relative border-l border-neutral-200 ml-2 space-y-4 pl-4">
              {orderedEvents.slice(0, 10).map((evt) => (
                <li key={evt.id} className="relative">
                  <span
                    className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-evergreen ring-4 ring-paper"
                    aria-hidden="true"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={evt.event_type} />
                  </div>
                  <p className="text-xs text-neutral-500 mt-1">
                    {formatTimestampIST(evt.occurred_at)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  )
}
