import { Download } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyStateView } from '@/components/ui/StateViews'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import {
  buildReworkChartData,
  buildSanitisedCohortCsv,
  partitionComparableWorkItems,
} from '@/utils/analytics'
import { formatCredits, formatDurationMs, formatInteger } from '@/utils/format'

export function AnalyticsPage() {
  const { summary } = useDemoSummary()
  if (!summary) return null

  const { completeRows, incompleteItems } = buildReworkChartData(summary.work_items)
  const { comparable, incomparable } = partitionComparableWorkItems(summary.work_items)

  const handleExportCsv = () => {
    const csv = buildSanitisedCohortCsv(summary)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `crewvalue-cohort-${summary.cohort.workspace_id}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="type-h1">Analytics &amp; Rework Breakdown</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Retained rework cost, direct-session model distribution, and cohort comparability without
            extrapolating missing telemetry.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={summary.work_items.length === 0}
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export Sanitised CSV
        </Button>
      </div>

      {/* Rework vs Delivery Chart (T59) */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Rework vs Final Attempt Expenditure by Work Item</CardTitle>
            <CardDescription>
              Stacked direct-session credits separating failed/rework attempts from completed
              delivery attempts. Incomplete work items are disclosed separately rather than plotted as zero.
            </CardDescription>
          </div>
          <Badge tone="neutral">Unit: credits</Badge>
        </CardHeader>

        {completeRows.length === 0 ? (
          <EmptyStateView
            title="Insufficient complete expenditure data for chart"
            message="Work items must have complete turn-level credits across all attempts before rendering the rework comparison chart."
          />
        ) : (
          <div className="space-y-3">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={completeRows}
                  margin={{ top: 10, right: 20, left: 10, bottom: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDE2D7" />
                  <XAxis dataKey="name" tick={{ fill: '#29332D', fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: '#29332D', fontSize: 12 }}
                    label={{
                      value: 'credits',
                      angle: -90,
                      position: 'insideLeft',
                      fill: '#778078',
                      fontSize: 12,
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DDE2D7',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number | string) => [`${value} credits`]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="reworkCredits"
                    name="Failed / Rework Attempts"
                    stackId="a"
                    fill="#C74646"
                    radius={[0, 0, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="deliveryCredits"
                    name="Completed / Passing Attempts"
                    stackId="a"
                    fill="#315E4B"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {incompleteItems.length > 0 && (
              <p className="text-xs text-warning bg-warning/10 border border-warning/30 rounded-md px-3 py-2">
                Excluded {incompleteItems.length} item(s) with incomplete or unavailable attempt
                telemetry from chart bars (missing metrics are never plotted as 0).
              </p>
            )}
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Model Breakdown (T61) */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Direct-Session Model Breakdown</CardTitle>
              <CardDescription>
                Grouped strictly by actual returned model label; missing model names remain Unknown.
              </CardDescription>
            </div>
          </CardHeader>

          {summary.model_breakdown.length === 0 ? (
            <p className="text-sm text-neutral-500">No direct-session turns recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs text-neutral-500 uppercase">
                    <th className="py-2 pr-4 font-medium">Model</th>
                    <th className="py-2 pr-4 font-medium">Turns</th>
                    <th className="py-2 pr-4 font-medium">Observed Spend</th>
                    <th className="py-2 font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {summary.model_breakdown.map((row) => (
                    <tr key={row.model}>
                      <td className="py-2.5 pr-4 font-mono text-xs text-forest">
                        {row.model === 'Unknown' ? 'Unknown model' : row.model}
                      </td>
                      <td className="py-2.5 pr-4 tabular-nums">{formatInteger(row.turn_count)}</td>
                      <td className="py-2.5 pr-4 tabular-nums font-medium">
                        {formatCredits(row.observed_credits)}
                      </td>
                      <td className="py-2.5 tabular-nums text-neutral-500">
                        {formatDurationMs(row.duration_ms)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Cohort Task Comparison (T63) */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Within-Cohort Task Comparison</CardTitle>
              <CardDescription>
                Compares only complete items in the same cohort; marks partial/unavailable items
                incomparable without ranking.
              </CardDescription>
            </div>
          </CardHeader>

          {summary.work_items.length === 0 ? (
            <p className="text-sm text-neutral-500">No work items available to compare.</p>
          ) : (
            <div className="space-y-4">
              {comparable.length < 2 && (
                <p className="text-xs text-neutral-500 bg-canvas border border-neutral-200 rounded-md px-3 py-2">
                  Cross-task ranking requires at least two complete comparable work items in the
                  same cohort ({comparable.length} complete available).
                </p>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-xs text-neutral-500 uppercase">
                      <th className="py-2 pr-4 font-medium">Work Item</th>
                      <th className="py-2 pr-4 font-medium">State</th>
                      <th className="py-2 pr-4 font-medium">Attempts</th>
                      <th className="py-2 font-medium">Spend / Comparability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {comparable.map((wi) => (
                      <tr key={wi.id}>
                        <td className="py-2.5 pr-4 font-medium text-forest">{wi.title}</td>
                        <td className="py-2.5 pr-4">
                          <StatusBadge status={wi.status} />
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">{formatInteger(wi.attempt_count)}</td>
                        <td className="py-2.5">
                          <div className="tabular-nums font-medium">
                            {formatCredits(wi.observed_credits)}
                          </div>
                          <div className="mt-0.5">
                            <StatusBadge status="complete" prefix="Comparable" />
                          </div>
                        </td>
                      </tr>
                    ))}
                    {incomparable.map((wi) => (
                      <tr key={wi.id} className="bg-neutral-100/50">
                        <td className="py-2.5 pr-4 font-medium text-graphite">{wi.title}</td>
                        <td className="py-2.5 pr-4">
                          <StatusBadge status={wi.status} />
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">{formatInteger(wi.attempt_count)}</td>
                        <td className="py-2.5">
                          <div className="tabular-nums text-neutral-500">
                            {formatCredits(wi.observed_credits)}
                          </div>
                          <div className="mt-0.5">
                            <Badge tone="warning">Incomparable ({wi.coverage_status})</Badge>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
