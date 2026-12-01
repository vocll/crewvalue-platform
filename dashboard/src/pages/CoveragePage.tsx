import { CheckCircle2, Lock, ShieldAlert } from 'lucide-react'
import { CoverageNoticeBanner } from '@/components/CoverageNoticeBanner'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import { formatInteger, formatTimestampIST } from '@/utils/format'

export function CoveragePage() {
  const { summary, isRecordedFallback } = useDemoSummary()
  if (!summary) return null

  const { metrics, coverage_disclosures: disclosures } = summary

  return (
    <div className="space-y-6">
      <div>
        <h1 className="type-h1">Measurement Coverage &amp; Integrity Disclosures</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Explicit telemetry boundaries, missing-data policy, and verification safeguards governing
          every metric on this dashboard.
        </p>
      </div>

      <CoverageNoticeBanner metrics={metrics} disclosures={disclosures} />

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Measured Direct Sessions"
          value={formatInteger(metrics.measured_sessions_count)}
          unit="app-owned attempts"
          badge={<StatusBadge status={metrics.coverage_status} />}
          footnote="1:1 mapping enforced per measured attempt."
        />
        <MetricCard
          label="Incomplete Sessions"
          value={formatInteger(metrics.incomplete_sessions_count)}
          unit="partial / empty"
          footnote="Sessions with partial turn metrics or zero captured turns."
        />
        <MetricCard
          label="Unavailable Sessions"
          value={formatInteger(metrics.unavailable_sessions_count)}
          unit="telemetry inaccessible"
          footnote="Kept unknown; never coerced to 0 credits."
        />
        <MetricCard
          label="Freshness & Mode"
          value={summary.mode === 'live' && !isRecordedFallback ? 'Live' : 'Recorded'}
          unit="reporting mode"
          footnote={`Captured ${formatTimestampIST(summary.captured_at)} • Synced ${formatTimestampIST(summary.synced_at)}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Telemetry Scope &amp; Boundaries</CardTitle>
              <CardDescription>Hard technical boundaries enforced in connector &amp; worker.</CardDescription>
            </div>
            <ShieldAlert className="w-5 h-5 text-evergreen" aria-hidden="true" />
          </CardHeader>

          <ul className="space-y-3 text-sm text-graphite">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong className="text-forest">Direct-session only attribution:</strong> Usage
                queries inspect only the dedicated Kiro Crew session created for that attempt (`direct_session_only=true`).
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong className="text-forest">Subagent usage excluded:</strong> Subagent turns
                returned by usage endpoints are filtered out before persistence and summation (`subagent_turns_excluded=true`).
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong className="text-forest">Older unstamped history caveat:</strong>{' '}
                {disclosures.older_unstamped_history_caveat}
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong className="text-forest">Missing-value integrity:</strong>{' '}
                {disclosures.missing_values_policy}
              </div>
            </li>
          </ul>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Security &amp; Verification Guarantees</CardTitle>
              <CardDescription>Structural privacy and anti-gaming protections.</CardDescription>
            </div>
            <Lock className="w-5 h-5 text-evergreen" aria-hidden="true" />
          </CardHeader>

          <div className="space-y-3 text-sm text-graphite">
            <div className="p-3 rounded-md bg-canvas border border-neutral-200 flex items-center justify-between gap-2">
              <span>Raw session keys, transcripts &amp; tokens stripped from cloud</span>
              <Badge tone="success">Enforced</Badge>
            </div>
            <div className="p-3 rounded-md bg-canvas border border-neutral-200 flex items-center justify-between gap-2">
              <span>Agent self-report blocked from marking deliverables accepted</span>
              <Badge tone="success">Enforced</Badge>
            </div>
            <div className="p-3 rounded-md bg-canvas border border-neutral-200 flex items-center justify-between gap-2">
              <span>Failed and retried attempts included in CPAD numerator</span>
              <Badge tone="success">Enforced</Badge>
            </div>
            <div className="p-3 rounded-md bg-canvas border border-neutral-200 flex items-center justify-between gap-2">
              <span>Idempotent ingestion prevents duplicate turn spend</span>
              <Badge tone="success">Enforced</Badge>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
