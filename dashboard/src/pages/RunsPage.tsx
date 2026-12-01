import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '@/components/ui/Badge'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyStateView } from '@/components/ui/StateViews'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import { formatCredits, formatInteger, formatTimestampIST } from '@/utils/format'

export function RunsPage() {
  const { summary } = useDemoSummary()

  if (!summary || summary.runs.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="type-h1">Projects &amp; Measurement Runs</h1>
        <EmptyStateView
          title="No runs in cohort"
          message="Create a measurement run in the Kiro Crew connector and sync a sanitised batch to inspect run economics."
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="type-h1">Projects &amp; Measurement Runs</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Cohort goal boundaries, deliverable acceptance rates, and observed direct-session spend per run.
        </p>
      </div>

      <div className="grid gap-4">
        {summary.runs.map((run) => (
          <Card key={run.id}>
            <CardHeader className="mb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>{run.goal}</CardTitle>
                  <StatusBadge status={run.status} />
                </div>
                <CardDescription>
                  Run ID: <code className="font-mono text-xs">{run.id}</code> &bull; Created{' '}
                  {formatTimestampIST(run.created_at)} &bull; Completed{' '}
                  {formatTimestampIST(run.completed_at, 'In progress')}
                </CardDescription>
              </div>
              <Link
                to={`/demo/work-items?run=${encodeURIComponent(run.id)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-neutral-100 text-forest hover:bg-neutral-200 transition-colors"
              >
                Inspect Work Items
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>

            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 pt-3 border-t border-neutral-100 text-sm">
              <div>
                <div className="text-xs text-neutral-500">Work Items</div>
                <div className="font-semibold tabular-nums mt-0.5">
                  {formatInteger(run.work_item_count)}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Total Attempts</div>
                <div className="font-semibold tabular-nums mt-0.5">
                  {formatInteger(run.attempt_count)}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Accepted Deliverables</div>
                <div className="font-semibold tabular-nums mt-0.5">
                  {formatInteger(run.accepted_deliverables_count)} / {formatInteger(run.work_item_count)}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Observed Direct Spend</div>
                <div className="font-semibold tabular-nums mt-0.5">
                  {formatCredits(run.observed_credits)}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
