import {
  CONTRACT_SCHEMA_VERSION,
  type AcceptanceRunRecord,
  type ActivityEventRecord,
  type AttemptRecord,
  type CoverageStatus,
  type ModelBreakdownRow,
  type RunRecord,
  type SummaryAttempt,
  type SummaryMode,
  type SummaryResponse,
  type SummaryRun,
  type SummaryWorkItem,
  type TestResultRecord,
  type UsageTurnRecord,
  type WorkItemRecord,
} from '../../../shared/contracts/types'

/** Exact decimal addition in 1e-12 micro-units to avoid IEEE-754 float drift during aggregation. */
function sumExactNumbers(values: number[]): number {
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

function hasVerifiedAcceptance(
  wiStatus: string,
  accRuns: Array<AcceptanceRunRecord & { test_results: TestResultRecord[] }>,
): { verified: boolean; commitSha: string | null } {
  if (wiStatus !== 'accepted') {
    return { verified: false, commitSha: null }
  }
  const ordered = [...accRuns].sort((a, b) => a.started_at.localeCompare(b.started_at))
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    const run = ordered[i]
    if (
      run.status === 'passed' &&
      run.id.trim().length > 0 &&
      run.suite_version.trim().length > 0 &&
      typeof run.commit_sha === 'string' &&
      run.commit_sha.trim().length > 0
    ) {
      return { verified: true, commitSha: run.commit_sha }
    }
  }
  return { verified: false, commitSha: null }
}

export interface WorkspaceSummaryRow {
  id: string
  name: string
  created_at: string
}

export async function buildWorkspaceSummaryResponse(
  db: D1Database,
  workspace: WorkspaceSummaryRow,
  options: { mode: SummaryMode; label: string },
): Promise<SummaryResponse> {
  const runsRes = await db
    .prepare(
      'SELECT id, workspace_id, goal, status, created_at, completed_at FROM runs WHERE workspace_id = ? ORDER BY created_at DESC',
    )
    .bind(workspace.id)
    .all<RunRecord>()
  const runs = runsRes.results

  const workItemsRes = await db
    .prepare(
      `SELECT wi.id, wi.run_id, wi.title, wi.definition_of_done, wi.status, wi.created_at, wi.updated_at
       FROM work_items wi
       JOIN runs r ON r.id = wi.run_id
       WHERE r.workspace_id = ?
       ORDER BY wi.created_at ASC`,
    )
    .bind(workspace.id)
    .all<WorkItemRecord>()
  const workItems = workItemsRes.results

  const attemptsRes = await db
    .prepare(
      `SELECT a.id, a.work_item_id, a.attempt_no, a.session_hash, a.status, a.started_at, a.ended_at, a.coverage_status
       FROM attempts a
       JOIN work_items wi ON wi.id = a.work_item_id
       JOIN runs r ON r.id = wi.run_id
       WHERE r.workspace_id = ?
       ORDER BY a.attempt_no ASC`,
    )
    .bind(workspace.id)
    .all<AttemptRecord>()
  const attempts = attemptsRes.results

  const turnsRes = await db
    .prepare(
      `SELECT ut.id, ut.attempt_id, ut.ordinal, ut.occurred_at, ut.model, ut.credits, ut.cost,
              ut.duration_ms, ut.tokens_in, ut.tokens_out, ut.snapshot_version
       FROM usage_turns ut
       JOIN attempts a ON a.id = ut.attempt_id
       JOIN work_items wi ON wi.id = a.work_item_id
       JOIN runs r ON r.id = wi.run_id
       WHERE r.workspace_id = ?
       ORDER BY ut.ordinal ASC`,
    )
    .bind(workspace.id)
    .all<UsageTurnRecord>()
  const turns = turnsRes.results

  const accRunsRes = await db
    .prepare(
      `SELECT ar.id, ar.attempt_id, ar.suite_version, ar.status, ar.commit_sha, ar.started_at, ar.completed_at
       FROM acceptance_runs ar
       JOIN attempts a ON a.id = ar.attempt_id
       JOIN work_items wi ON wi.id = a.work_item_id
       JOIN runs r ON r.id = wi.run_id
       WHERE r.workspace_id = ?
       ORDER BY ar.started_at ASC`,
    )
    .bind(workspace.id)
    .all<AcceptanceRunRecord>()
  const acceptanceRuns = accRunsRes.results

  const testResultsRes = await db
    .prepare(
      `SELECT tr.id, tr.acceptance_run_id, tr.test_id, tr.status, tr.duration_ms, tr.summary
       FROM test_results tr
       JOIN acceptance_runs ar ON ar.id = tr.acceptance_run_id
       JOIN attempts a ON a.id = ar.attempt_id
       JOIN work_items wi ON wi.id = a.work_item_id
       JOIN runs r ON r.id = wi.run_id
       WHERE r.workspace_id = ?
       ORDER BY tr.id ASC`,
    )
    .bind(workspace.id)
    .all<TestResultRecord>()
  const testResults = testResultsRes.results

  const eventsRes = await db
    .prepare(
      `SELECT id, workspace_id, event_type, occurred_at, idempotency_key, payload_version
       FROM activity_events
       WHERE workspace_id = ?
       ORDER BY occurred_at DESC
       LIMIT 50`,
    )
    .bind(workspace.id)
    .all<ActivityEventRecord>()
  const activityEvents = eventsRes.results

  const latestBatchRow = await db
    .prepare('SELECT MAX(received_at) AS synced_at FROM ingest_batches WHERE workspace_id = ?')
    .bind(workspace.id)
    .first<{ synced_at: string | null }>()

  // Group child entities cleanly in single passes
  const testsByAccRun = new Map<string, TestResultRecord[]>()
  for (const tr of testResults) {
    const list = testsByAccRun.get(tr.acceptance_run_id) ?? []
    list.push(tr)
    testsByAccRun.set(tr.acceptance_run_id, list)
  }

  const accByAttempt = new Map<string, Array<AcceptanceRunRecord & { test_results: TestResultRecord[] }>>()
  for (const ar of acceptanceRuns) {
    const list = accByAttempt.get(ar.attempt_id) ?? []
    list.push({ ...ar, test_results: testsByAccRun.get(ar.id) ?? [] })
    accByAttempt.set(ar.attempt_id, list)
  }

  const turnsByAttempt = new Map<string, UsageTurnRecord[]>()
  const modelStats = new Map<
    string,
    { turnCount: number; credits: number[]; missingCredits: boolean; durations: number[]; missingDuration: boolean }
  >()
  for (const turn of turns) {
    const list = turnsByAttempt.get(turn.attempt_id) ?? []
    list.push(turn)
    turnsByAttempt.set(turn.attempt_id, list)

    const modelKey = turn.model ?? 'Unknown'
    const entry = modelStats.get(modelKey) ?? {
      turnCount: 0,
      credits: [],
      missingCredits: false,
      durations: [],
      missingDuration: false,
    }
    entry.turnCount += 1
    if (turn.credits === null) {
      entry.missingCredits = true
    } else {
      entry.credits.push(turn.credits)
    }
    if (turn.duration_ms === null) {
      entry.missingDuration = true
    } else {
      entry.durations.push(turn.duration_ms)
    }
    modelStats.set(modelKey, entry)
  }

  const attemptsByWi = new Map<string, SummaryAttempt[]>()
  let incompleteSessionsCount = 0
  let unavailableSessionsCount = 0

  for (const att of attempts) {
    const attTurns = turnsByAttempt.get(att.id) ?? []
    const validCredits = attTurns.map((t) => t.credits).filter((c): c is number => c !== null)
    const hasMissingCredits = attTurns.some((t) => t.credits === null)

    let effectiveCoverage: CoverageStatus = att.coverage_status
    if (attTurns.length === 0) {
      effectiveCoverage = att.coverage_status === 'unavailable' ? 'unavailable' : 'empty'
    } else if (validCredits.length === 0) {
      effectiveCoverage = 'unavailable'
    } else if (hasMissingCredits && effectiveCoverage === 'complete') {
      effectiveCoverage = 'partial'
    }

    if (effectiveCoverage === 'partial' || effectiveCoverage === 'empty') {
      incompleteSessionsCount += 1
    } else if (effectiveCoverage === 'unavailable') {
      unavailableSessionsCount += 1
    }

    const observedCredits =
      effectiveCoverage === 'complete' && validCredits.length > 0 ? sumExactNumbers(validCredits) : null

    const summaryAtt: SummaryAttempt = {
      ...att,
      coverage_status: effectiveCoverage,
      observed_credits: observedCredits,
      usage_turns: attTurns,
      acceptance_runs: accByAttempt.get(att.id) ?? [],
    }
    const list = attemptsByWi.get(att.work_item_id) ?? []
    list.push(summaryAtt)
    attemptsByWi.set(att.work_item_id, list)
  }

  const summaryWorkItems: SummaryWorkItem[] = []
  let acceptedDeliverablesCount = 0
  let unverifiedAcceptedCount = 0
  let totalAttemptsCount = 0
  let totalFailedAttemptsCount = 0
  const wiByRun = new Map<string, SummaryWorkItem[]>()

  for (const wi of workItems) {
    const wiAttempts = attemptsByWi.get(wi.id) ?? []
    totalAttemptsCount += wiAttempts.length
    const failedCount = wiAttempts.filter(
      (a) => a.status === 'failed' || a.status === 'blocked',
    ).length
    totalFailedAttemptsCount += failedCount

    const allAccRuns = wiAttempts.flatMap((a) => a.acceptance_runs)
    const accCheck = hasVerifiedAcceptance(wi.status, allAccRuns)
    if (wi.status === 'accepted') {
      if (accCheck.verified) {
        acceptedDeliverablesCount += 1
      } else {
        unverifiedAcceptedCount += 1
      }
    }

    let wiCoverage: CoverageStatus
    let wiReason: string
    let wiCredits: number | null = null

    if (wiAttempts.length === 0) {
      wiCoverage = 'empty'
      wiReason = 'No measured attempts recorded yet.'
    } else if (wiAttempts.every((a) => a.coverage_status === 'complete' && a.observed_credits !== null)) {
      wiCoverage = 'complete'
      wiCredits = sumExactNumbers(
        wiAttempts.map((a) => a.observed_credits).filter((c): c is number => c !== null),
      )
      wiReason = `Complete expenditure across ${wiAttempts.length} attempt(s).`
    } else if (wiAttempts.some((a) => a.usage_turns.some((t) => t.credits !== null))) {
      wiCoverage = 'partial'
      wiReason = 'One or more attempts have incomplete or unavailable usage records.'
    } else if (wiAttempts.some((a) => a.coverage_status === 'unavailable')) {
      wiCoverage = 'unavailable'
      wiReason = 'Attempt usage telemetry unavailable; missing metrics preserved as null.'
    } else {
      wiCoverage = 'empty'
      wiReason = 'No direct-session usage turns recorded yet.'
    }

    const summaryWi: SummaryWorkItem = {
      ...wi,
      observed_credits: wiCredits,
      coverage_status: wiCoverage,
      coverage_reason: wiReason,
      attempt_count: wiAttempts.length,
      failed_attempt_count: failedCount,
      accepted_commit_sha: accCheck.commitSha,
      attempts: wiAttempts,
    }
    summaryWorkItems.push(summaryWi)
    const list = wiByRun.get(wi.run_id) ?? []
    list.push(summaryWi)
    wiByRun.set(wi.run_id, list)
  }

  const summaryRuns: SummaryRun[] = runs.map((run) => {
    const runItems = wiByRun.get(run.id) ?? []
    const runAttemptsCount = runItems.reduce((acc, item) => acc + item.attempt_count, 0)
    const runAcceptedCount = runItems.filter(
      (item) => item.status === 'accepted' && item.accepted_commit_sha !== null,
    ).length
    const allComplete =
      runItems.length > 0 &&
      runItems.every((item) => item.coverage_status === 'complete' && item.observed_credits !== null)
    const runCredits = allComplete
      ? sumExactNumbers(
          runItems.map((i) => i.observed_credits).filter((c): c is number => c !== null),
        )
      : null
    return {
      ...run,
      work_item_count: runItems.length,
      attempt_count: runAttemptsCount,
      accepted_deliverables_count: runAcceptedCount,
      observed_credits: runCredits,
    }
  })

  let cohortCoverage: CoverageStatus
  let cohortReason: string
  let cohortCredits: number | null = null
  let cohortCpad: number | null = null

  if (summaryWorkItems.length === 0) {
    cohortCoverage = 'empty'
    cohortReason = 'Reporting cohort contains 0 work items.'
  } else if (
    summaryWorkItems.every((w) => w.coverage_status === 'complete' && w.observed_credits !== null) &&
    unverifiedAcceptedCount === 0
  ) {
    cohortCoverage = 'complete'
    cohortCredits = sumExactNumbers(
      summaryWorkItems.map((w) => w.observed_credits).filter((c): c is number => c !== null),
    )
    if (acceptedDeliverablesCount > 0) {
      cohortCpad = cohortCredits / acceptedDeliverablesCount
      cohortReason = `Complete measurement across ${summaryWorkItems.length} work item(s) and ${acceptedDeliverablesCount} independently accepted deliverable(s).`
    } else {
      cohortCpad = null
      cohortReason = 'CPAD is N/A because 0 deliverables have passed independent acceptance.'
    }
  } else if (
    summaryWorkItems.some((w) => w.coverage_status === 'complete' || w.coverage_status === 'partial')
  ) {
    cohortCoverage = 'partial'
    cohortReason =
      unverifiedAcceptedCount > 0
        ? `Excluded ${unverifiedAcceptedCount} claimed accepted deliverable(s) lacking independent verification evidence; incomplete coverage prevents reporting complete CPAD.`
        : 'Incomplete usage coverage in one or more work items; partial totals withheld from complete CPAD.'
  } else if (summaryWorkItems.some((w) => w.coverage_status === 'unavailable')) {
    cohortCoverage = 'unavailable'
    cohortReason = 'Usage telemetry is unavailable across measured sessions.'
  } else {
    cohortCoverage = 'empty'
    cohortReason = 'No direct-session usage turns recorded yet in this cohort.'
  }

  const modelBreakdown: ModelBreakdownRow[] = Array.from(modelStats.entries()).map(
    ([model, entry]) => ({
      model,
      turn_count: entry.turnCount,
      observed_credits: !entry.missingCredits && entry.credits.length > 0 ? sumExactNumbers(entry.credits) : null,
      duration_ms:
        !entry.missingDuration && entry.durations.length > 0
          ? entry.durations.reduce((a, b) => a + b, 0)
          : null,
    }),
  )

  return {
    schema_version: CONTRACT_SCHEMA_VERSION,
    mode: options.mode,
    captured_at: latestBatchRow?.synced_at ?? workspace.created_at,
    synced_at: latestBatchRow?.synced_at ?? null,
    cohort: {
      workspace_id: workspace.id,
      workspace_name: workspace.name,
      label: options.label,
    },
    metrics: {
      observed_credits: cohortCredits,
      unit: 'credits',
      cpad: cohortCpad,
      coverage_status: cohortCoverage,
      coverage_reason: cohortReason,
      runs_count: summaryRuns.length,
      work_items_count: summaryWorkItems.length,
      accepted_deliverables_count: acceptedDeliverablesCount,
      attempts_count: totalAttemptsCount,
      failed_attempts_count: totalFailedAttemptsCount,
      measured_sessions_count: attempts.length,
      incomplete_sessions_count: incompleteSessionsCount,
      unavailable_sessions_count: unavailableSessionsCount,
    },
    coverage_disclosures: {
      direct_session_only: true,
      subagent_turns_excluded: true,
      older_unstamped_history_caveat:
        'Measurements include app-owned direct session turns only; older unattributed sessions outside CREWVALUE are excluded.',
      missing_values_policy:
        'Missing credits, cost, or token metrics remain null (Unknown) and are never coerced to zero.',
    },
    runs: summaryRuns,
    work_items: summaryWorkItems,
    activity_events: activityEvents,
    model_breakdown: modelBreakdown,
  }
}

export function buildEmptyDemoSummaryResponse(): SummaryResponse {
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  return {
    schema_version: CONTRACT_SCHEMA_VERSION,
    mode: 'recorded',
    captured_at: now,
    synced_at: null,
    cohort: {
      workspace_id: 'demo-unconfigured',
      workspace_name: 'CREWVALUE Recorded Demo',
      label: 'No public demo dataset published yet',
    },
    metrics: {
      observed_credits: null,
      unit: 'credits',
      cpad: null,
      coverage_status: 'empty',
      coverage_reason: 'No public demo dataset has been marked is_public_demo=1 yet.',
      runs_count: 0,
      work_items_count: 0,
      accepted_deliverables_count: 0,
      attempts_count: 0,
      failed_attempts_count: 0,
      measured_sessions_count: 0,
      incomplete_sessions_count: 0,
      unavailable_sessions_count: 0,
    },
    coverage_disclosures: {
      direct_session_only: true,
      subagent_turns_excluded: true,
      older_unstamped_history_caveat:
        'Measurements include app-owned direct session turns only; older unattributed sessions outside CREWVALUE are excluded.',
      missing_values_policy:
        'Missing credits, cost, or token metrics remain null (Unknown) and are never coerced to zero.',
    },
    runs: [],
    work_items: [],
    activity_events: [],
    model_breakdown: [],
  }
}
