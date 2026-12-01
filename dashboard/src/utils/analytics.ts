import type { ActivityEventRecord, SummaryResponse, SummaryWorkItem } from '../../../shared/contracts/types'
import { formatTimestampIST } from './format'

export interface ReworkChartDatum {
  name: string
  workItemId: string
  reworkCredits: number | null
  deliveryCredits: number | null
  coverageStatus: SummaryWorkItem['coverage_status']
  attempts: number
}

/** Exact micro-unit sum matching Worker summaryBuilder precision. */
function sumExact(values: number[]): number {
  const SCALE = 12
  const FACTOR = 10n ** BigInt(SCALE)
  let acc = 0n
  for (const val of values) {
    if (!Number.isFinite(val)) continue
    const str = val.toFixed(SCALE)
    const negative = str.startsWith('-')
    const unsigned = negative ? str.slice(1) : str
    const [whole, frac = ''] = unsigned.split('.')
    const padded = (frac + '0'.repeat(SCALE)).slice(0, SCALE)
    const scaled = BigInt(whole) * FACTOR + BigInt(padded)
    acc += negative ? -scaled : scaled
  }
  return Number(acc) / 10 ** SCALE
}

export function buildReworkChartData(workItems: SummaryWorkItem[]): {
  completeRows: ReworkChartDatum[]
  incompleteItems: SummaryWorkItem[]
} {
  const all: ReworkChartDatum[] = workItems.map((wi) => {
    const failedVals: number[] = []
    const passingVals: number[] = []
    let hasMissingAttempt = wi.attempts.length === 0

    for (const att of wi.attempts) {
      if (att.observed_credits === null || att.coverage_status !== 'complete') {
        hasMissingAttempt = true
        continue
      }
      if (att.status === 'failed' || att.status === 'blocked') {
        failedVals.push(att.observed_credits)
      } else {
        passingVals.push(att.observed_credits)
      }
    }

    return {
      name: wi.title.length > 28 ? `${wi.title.slice(0, 28)}…` : wi.title,
      workItemId: wi.id,
      reworkCredits: hasMissingAttempt ? null : sumExact(failedVals),
      deliveryCredits: hasMissingAttempt ? null : sumExact(passingVals),
      coverageStatus: wi.coverage_status,
      attempts: wi.attempt_count,
    }
  })

  const completeRows = all.filter(
    (d) => d.reworkCredits !== null && d.deliveryCredits !== null,
  )
  const incompleteIds = new Set(
    all.filter((d) => d.reworkCredits === null || d.deliveryCredits === null).map((d) => d.workItemId),
  )
  const incompleteItems = workItems.filter((w) => incompleteIds.has(w.id))

  return { completeRows, incompleteItems }
}

export function partitionComparableWorkItems(workItems: SummaryWorkItem[]): {
  comparable: SummaryWorkItem[]
  incomparable: SummaryWorkItem[]
} {
  const comparable = workItems
    .filter((w) => w.coverage_status === 'complete' && w.observed_credits !== null)
    .sort((a, b) => (a.observed_credits ?? 0) - (b.observed_credits ?? 0))
  const incomparable = workItems.filter(
    (w) => w.coverage_status !== 'complete' || w.observed_credits === null,
  )
  return { comparable, incomparable }
}

export function sortActivityTimeline(events: ActivityEventRecord[]): ActivityEventRecord[] {
  return [...events].sort((a, b) => {
    const tsCmp = b.occurred_at.localeCompare(a.occurred_at)
    if (tsCmp !== 0) return tsCmp
    return a.id.localeCompare(b.id)
  })
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value)
  const neutralized = /^[=+\-@]/.test(str) ? `'${str}` : str
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`
  }
  return neutralized
}

export function buildSanitisedCohortCsv(summary: SummaryResponse): string {
  const headers = [
    'workspace_id',
    'mode',
    'captured_at_ist',
    'work_item_id',
    'title',
    'status',
    'attempt_count',
    'failed_attempt_count',
    'observed_expenditure',
    'unit',
    'coverage_status',
    'accepted_commit_sha',
  ]
  const capturedIst = formatTimestampIST(summary.captured_at)
  const rows = summary.work_items.map((wi) => [
    summary.cohort.workspace_id,
    summary.mode,
    capturedIst,
    wi.id,
    wi.title,
    wi.status,
    wi.attempt_count,
    wi.failed_attempt_count,
    wi.observed_credits === null ? 'Unknown' : wi.observed_credits,
    summary.metrics.unit,
    wi.coverage_status,
    wi.accepted_commit_sha ?? '',
  ])

  return [headers, ...rows]
    .map((line) => line.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\n')
}
