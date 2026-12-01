import { FileSearch } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AcceptanceEvidenceDrawer,
  type AcceptanceRunWithResults,
} from '@/components/AcceptanceEvidenceDrawer'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyStateView } from '@/components/ui/StateViews'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import { formatDurationMs, formatInteger, formatTimestampIST } from '@/utils/format'

interface FlattenedEvidence {
  workItemId: string
  workItemTitle: string
  attemptNo: number
  run: AcceptanceRunWithResults
}

export function EvidencePage() {
  const { summary } = useDemoSummary()
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'failed'>('all')
  const [drawerItem, setDrawerItem] = useState<FlattenedEvidence | null>(null)
  const filterId = useId()

  if (!summary) return null

  const allEvidence: FlattenedEvidence[] = []
  for (const wi of summary.work_items) {
    for (const att of wi.attempts) {
      for (const acc of att.acceptance_runs) {
        allEvidence.push({
          workItemId: wi.id,
          workItemTitle: wi.title,
          attemptNo: att.attempt_no,
          run: acc,
        })
      }
    }
  }

  const ordered = [...allEvidence]
    .sort((a, b) => b.run.started_at.localeCompare(a.run.started_at))
    .filter((entry) => (statusFilter === 'all' ? true : entry.run.status === statusFilter))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="type-h1">Acceptance Evidence Ledger</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Independent pytest/Playwright verification runs tied to attempt number, suite version,
            and submitted commit SHA.
          </p>
        </div>

        <div>
          <label htmlFor={filterId} className="block text-xs font-medium text-neutral-500 mb-1">
            Outcome Filter
          </label>
          <select
            id={filterId}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'passed' | 'failed')}
            className="h-9 px-3 rounded-md border border-neutral-200 bg-paper text-sm text-forest"
          >
            <option value="all">All runs ({allEvidence.length})</option>
            <option value="passed">Passed only</option>
            <option value="failed">Failed only</option>
          </select>
        </div>
      </div>

      {ordered.length === 0 ? (
        <EmptyStateView
          title="No acceptance runs match filter"
          message="Independent acceptance runs appear once the allowlisted verification runner completes."
          actionLabel={statusFilter !== 'all' ? 'Show All Runs' : undefined}
          onAction={() => setStatusFilter('all')}
        />
      ) : (
        <div className="space-y-4">
          {ordered.map((item) => (
            <Card key={item.run.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-semibold text-base text-forest">
                      {item.run.suite_version}
                    </span>
                    <StatusBadge status={item.run.status} />
                    <span className="text-xs text-neutral-500">
                      Run ID: <code className="font-mono">{item.run.id}</code>
                    </span>
                  </div>
                  <div className="text-sm text-graphite">
                    <Link
                      to={`/demo/work-items/${encodeURIComponent(item.workItemId)}`}
                      className="font-medium text-evergreen hover:text-forest underline underline-offset-4"
                    >
                      {item.workItemTitle}
                    </Link>{' '}
                    &bull; Attempt #{item.attemptNo}
                  </div>
                  <p className="text-xs text-neutral-500">
                    Commit SHA: <code className="font-mono">{item.run.commit_sha ?? 'Unknown'}</code>{' '}
                    &bull; Executed {formatTimestampIST(item.run.started_at)} &bull;{' '}
                    {formatInteger(item.run.test_results.length)} recorded test check(s)
                  </p>
                </div>

                <Button variant="outline" size="sm" onClick={() => setDrawerItem(item)}>
                  <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                  Inspect Drawer
                </Button>
              </div>

              {item.run.test_results.length > 0 && (
                <div className="mt-4 overflow-x-auto border border-neutral-200 rounded-md">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-neutral-100 text-neutral-500 border-b border-neutral-200">
                        <th className="py-2 px-3 font-medium">Test Identifier</th>
                        <th className="py-2 px-3 font-medium">Outcome</th>
                        <th className="py-2 px-3 font-medium">Duration</th>
                        <th className="py-2 px-3 font-medium">Sanitised Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {item.run.test_results.map((tr) => (
                        <tr key={tr.id}>
                          <td className="py-2 px-3 font-mono text-forest">{tr.test_id}</td>
                          <td className="py-2 px-3">
                            <StatusBadge status={tr.status} />
                          </td>
                          <td className="py-2 px-3 tabular-nums text-neutral-500">
                            {formatDurationMs(tr.duration_ms)}
                          </td>
                          <td className="py-2 px-3 text-graphite">{tr.summary ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <AcceptanceEvidenceDrawer
        run={drawerItem?.run ?? null}
        workItemTitle={drawerItem?.workItemTitle}
        attemptNo={drawerItem?.attemptNo}
        onClose={() => setDrawerItem(null)}
      />
    </div>
  )
}
