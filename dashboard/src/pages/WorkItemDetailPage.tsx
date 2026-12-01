import { ArrowLeft, CheckCircle2, FileSearch } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AcceptanceEvidenceDrawer,
  type AcceptanceRunWithResults,
} from '@/components/AcceptanceEvidenceDrawer'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { EmptyStateView } from '@/components/ui/StateViews'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import {
  formatCredits,
  formatDurationMs,
  formatInteger,
  formatTimestampIST,
  truncateId,
} from '@/utils/format'

export function WorkItemDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { summary } = useDemoSummary()
  const [drawerState, setDrawerState] = useState<{
    run: AcceptanceRunWithResults
    attemptNo: number
  } | null>(null)

  const decodedId = id ? decodeURIComponent(id) : ''
  const wi = summary?.work_items.find((item) => item.id === decodedId)

  if (!wi) {
    return (
      <div className="space-y-4">
        <Link
          to="/demo/work-items"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-evergreen hover:text-forest"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Work Items
        </Link>
        <EmptyStateView
          title="Work item not found"
          message={`No work item matching ID "${decodedId}" exists in the current reporting cohort.`}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/demo/work-items"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-evergreen hover:text-forest mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Work Items
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="type-h1">{wi.title}</h1>
              <StatusBadge status={wi.status} />
              <StatusBadge status={wi.coverage_status} prefix="Coverage" />
            </div>
            <p className="text-sm text-graphite mt-1 max-w-3xl">{wi.definition_of_done}</p>
          </div>

          {wi.accepted_commit_sha && (
            <Badge tone="success">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Accepted Commit: <code className="font-mono">{wi.accepted_commit_sha}</code>
            </Badge>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <MetricCard
          accent
          label="Total Observed Expenditure"
          value={formatCredits(wi.observed_credits)}
          unit="credits (all attempts retained)"
          footnote={wi.coverage_reason}
        />
        <MetricCard
          label="Attempt History"
          value={`${formatInteger(wi.attempt_count)} attempts`}
          unit={`${formatInteger(wi.failed_attempt_count)} failed / rework`}
          footnote="Every attempt maps 1:1 to a dedicated session hash."
        />
        <MetricCard
          label="Final Accepted Version"
          value={wi.accepted_commit_sha ?? 'Unverified'}
          unit={wi.status === 'accepted' ? 'Passed external acceptance' : 'Pending external pass'}
          footnote={`Last updated ${formatTimestampIST(wi.updated_at)}`}
        />
      </div>

      {/* Rework Narrative Card */}
      {wi.failed_attempt_count > 0 && (
        <Card className="border-warning/35 bg-warning/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="type-h3 text-forest">Rework Attribution Retained</h2>
              <p className="text-sm text-graphite mt-0.5">
                {formatInteger(wi.failed_attempt_count)} failed/rework attempt(s) preceded final
                delivery and remain included inside the {formatCredits(wi.observed_credits)} work-item
                total.
              </p>
            </div>
            <Badge tone="warning">No failed spend hidden</Badge>
          </div>
        </Card>
      )}

      {/* Attempt Sequence */}
      <div className="space-y-4">
        <h2 className="type-h2">Attempt Sequence &amp; Evidence ({wi.attempts.length})</h2>
        {wi.attempts.length === 0 ? (
          <EmptyStateView
            title="No attempts recorded"
            message="This work item does not yet have any measured session attempts."
          />
        ) : (
          wi.attempts.map((att) => (
            <Card key={att.id}>
              <CardHeader>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>Attempt #{att.attempt_no}</CardTitle>
                    <StatusBadge status={att.status} />
                    <StatusBadge status={att.coverage_status} prefix="Usage" />
                  </div>
                  <CardDescription>
                    Session Hash: <code className="font-mono text-xs">{truncateId(att.session_hash, 16)}</code>{' '}
                    &bull; Started {formatTimestampIST(att.started_at)} &bull; Ended{' '}
                    {formatTimestampIST(att.ended_at, 'In progress')}
                  </CardDescription>
                </div>
                <div className="text-right">
                  <div className="text-xs text-neutral-500">Attempt Expenditure</div>
                  <div className="font-display font-semibold text-lg text-forest tabular-nums">
                    {formatCredits(att.observed_credits)}
                  </div>
                </div>
              </CardHeader>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Direct Session Usage Turns */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                    Direct-Session Usage Turns ({att.usage_turns.length})
                  </h3>
                  {att.usage_turns.length === 0 ? (
                    <p className="text-xs text-neutral-500 bg-canvas p-3 rounded-md border border-neutral-200">
                      No turns persisted ({att.coverage_status}); missing usage remains Unknown.
                    </p>
                  ) : (
                    <div className="overflow-x-auto border border-neutral-200 rounded-md">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-neutral-100 text-neutral-500 border-b border-neutral-200">
                            <th className="py-1.5 px-2.5">#</th>
                            <th className="py-1.5 px-2.5">Model</th>
                            <th className="py-1.5 px-2.5">Credits</th>
                            <th className="py-1.5 px-2.5">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {att.usage_turns.map((turn) => (
                            <tr key={turn.id}>
                              <td className="py-2 px-2.5 font-mono">{turn.ordinal}</td>
                              <td className="py-2 px-2.5">{turn.model ?? 'Unknown model'}</td>
                              <td className="py-2 px-2.5 tabular-nums font-medium">
                                {formatCredits(turn.credits)}
                              </td>
                              <td className="py-2 px-2.5 tabular-nums text-neutral-500">
                                {formatDurationMs(turn.duration_ms)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Independent Acceptance Runs */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                    Acceptance Runs ({att.acceptance_runs.length})
                  </h3>
                  {att.acceptance_runs.length === 0 ? (
                    <p className="text-xs text-neutral-500 bg-canvas p-3 rounded-md border border-neutral-200">
                      No external verification run recorded for this attempt.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {att.acceptance_runs.map((acc) => (
                        <div
                          key={acc.id}
                          className="p-3 rounded-md bg-canvas border border-neutral-200 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-xs text-forest">
                                {acc.suite_version}
                              </span>
                              <StatusBadge status={acc.status} />
                            </div>
                            <p className="text-[11px] text-neutral-500 mt-0.5">
                              Commit: <code className="font-mono">{acc.commit_sha ?? 'Unknown'}</code>{' '}
                              &bull; {formatInteger(acc.test_results.length)} test(s)
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDrawerState({ run: acc, attemptNo: att.attempt_no })}
                          >
                            <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                            Inspect Proof
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      <AcceptanceEvidenceDrawer
        run={drawerState?.run ?? null}
        workItemTitle={wi.title}
        attemptNo={drawerState?.attemptNo}
        onClose={() => setDrawerState(null)}
      />
    </div>
  )
}
