import { X } from 'lucide-react'
import { useEffect } from 'react'
import type { AcceptanceRunRecord, TestResultRecord } from '@shared/contracts/types'
import { StatusBadge } from '@/components/ui/Badge'
import { formatDurationMs, formatTimestampIST } from '@/utils/format'

export type AcceptanceRunWithResults = AcceptanceRunRecord & {
  test_results: TestResultRecord[]
}

export function AcceptanceEvidenceDrawer({
  run,
  workItemTitle,
  attemptNo,
  onClose,
}: {
  run: AcceptanceRunWithResults | null
  workItemTitle?: string
  attemptNo?: number
  onClose: () => void
}) {
  useEffect(() => {
    if (!run) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [run, onClose])

  if (!run) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Acceptance evidence detail"
    >
      <div
        className="fixed inset-0 bg-forest/50 transition-opacity duration-[180ms]"
        aria-hidden="true"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-xl bg-paper h-full shadow-modal border-l border-neutral-200 flex flex-col">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-semibold text-base text-forest">
                {run.suite_version}
              </span>
              <StatusBadge status={run.status} />
            </div>
            {(workItemTitle || attemptNo !== undefined) && (
              <p className="text-xs text-neutral-500 mt-0.5">
                {workItemTitle ?? 'Work Item'}
                {attemptNo !== undefined ? ` • Attempt #${attemptNo}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close acceptance evidence drawer"
            className="p-1.5 rounded-md border border-neutral-200 text-forest hover:bg-neutral-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <dl className="grid grid-cols-2 gap-3 bg-canvas rounded-lg p-4 border border-neutral-200 text-xs">
            <div>
              <dt className="text-neutral-500">Acceptance Run ID</dt>
              <dd className="font-mono font-semibold text-forest mt-0.5">{run.id}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Commit / Version SHA</dt>
              <dd className="font-mono font-semibold text-forest mt-0.5">
                {run.commit_sha ?? 'Unknown'}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Started</dt>
              <dd className="text-forest mt-0.5">{formatTimestampIST(run.started_at)}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Completed</dt>
              <dd className="text-forest mt-0.5">{formatTimestampIST(run.completed_at)}</dd>
            </div>
          </dl>

          <div>
            <h3 className="type-h3 mb-2">
              Individual Test Outcomes ({run.test_results.length})
            </h3>
            {run.test_results.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No per-test records attached to this acceptance run.
              </p>
            ) : (
              <div className="border border-neutral-200 rounded-md overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-neutral-100 text-neutral-500 border-b border-neutral-200">
                      <th className="py-2 px-3 font-medium">Test ID</th>
                      <th className="py-2 px-3 font-medium">Result</th>
                      <th className="py-2 px-3 font-medium">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {run.test_results.map((tr) => (
                      <tr key={tr.id} className="align-top">
                        <td className="py-2.5 px-3">
                          <div className="font-mono text-forest break-all">{tr.test_id}</div>
                          {tr.summary && (
                            <div className="text-[11px] text-neutral-500 mt-0.5">{tr.summary}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusBadge status={tr.status} />
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-neutral-500 whitespace-nowrap">
                          {formatDurationMs(tr.duration_ms)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <p className="text-xs text-neutral-500 bg-neutral-100 p-3 rounded-md border border-neutral-200">
            Independent verification only: agent completion messages cannot satisfy Definition of
            Done or transition deliverable status.
          </p>
        </div>
      </div>
    </div>
  )
}
