import { Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CoverageDisclosures, SummaryMetrics } from '@shared/contracts/types'
import { StatusBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { formatInteger } from '@/utils/format'

export function CoverageNoticeBanner({
  metrics,
  disclosures,
  compact = false,
}: {
  metrics: SummaryMetrics
  disclosures: CoverageDisclosures
  compact?: boolean
}) {
  const toneBorder =
    metrics.coverage_status === 'complete'
      ? 'border-success/30 bg-success/5'
      : metrics.coverage_status === 'partial'
        ? 'border-warning/35 bg-warning/5'
        : 'border-neutral-200 bg-neutral-100/70'

  return (
    <Card className={toneBorder}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-md bg-paper border border-neutral-200 flex items-center justify-center text-evergreen shrink-0 mt-0.5">
            <Info className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-semibold text-sm text-forest">
                Measurement Boundary &amp; Coverage Notice
              </span>
              <StatusBadge status={metrics.coverage_status} />
            </div>
            <p className="text-sm text-graphite mt-1">{metrics.coverage_reason}</p>
            {!compact && (
              <ul className="mt-2 space-y-1 text-xs text-neutral-500 list-disc list-inside">
                <li>{disclosures.older_unstamped_history_caveat}</li>
                <li>{disclosures.missing_values_policy}</li>
              </ul>
            )}
            <p className="text-xs text-neutral-500 mt-2">
              Measured sessions: {formatInteger(metrics.measured_sessions_count)} &bull; Incomplete:{' '}
              {formatInteger(metrics.incomplete_sessions_count)} &bull; Unavailable:{' '}
              {formatInteger(metrics.unavailable_sessions_count)} &bull; Failed attempts retained:{' '}
              {formatInteger(metrics.failed_attempts_count)}
            </p>
          </div>
        </div>

        <Link
          to="/demo/coverage"
          className="text-xs font-semibold text-evergreen hover:text-forest underline underline-offset-4 shrink-0"
        >
          View Full Disclosures &rarr;
        </Link>
      </div>
    </Card>
  )
}
