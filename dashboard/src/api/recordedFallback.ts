import recordedDemoBatch from '../../../shared/contracts/recorded_demo_snapshot.json'
import {
  CONTRACT_SCHEMA_VERSION,
  type ActivityEventRecord,
  type AttemptRecord,
  type SummaryResponse,
  type UsageTurnRecord,
} from '../../../shared/contracts/types'

/**
 * Explicit recorded-session snapshot built from the shared canonical sample batch.
 * Used only when the live Worker API is unreachable and the user chooses offline recorded playback.
 */
export function getRecordedFallbackSummary(): SummaryResponse {
  const turns = recordedDemoBatch.usage_turns as UsageTurnRecord[]
  const att1Credits = turns
    .filter((t) => t.attempt_id === 'att-1' && t.credits !== null)
    .reduce((sum, t) => sum + (t.credits ?? 0), 0)
  const att2Credits = turns
    .filter((t) => t.attempt_id === 'att-2' && t.credits !== null)
    .reduce((sum, t) => sum + (t.credits ?? 0), 0)
  const totalCredits = att1Credits + att2Credits

  const attempts = recordedDemoBatch.attempts as AttemptRecord[]
  const accRuns = recordedDemoBatch.acceptance_runs as SummaryResponse['work_items'][number]['attempts'][number]['acceptance_runs']
  const testResults = recordedDemoBatch.test_results as SummaryResponse['work_items'][number]['attempts'][number]['acceptance_runs'][number]['test_results']

  const summaryAttempts = attempts.map((att) => {
    const attTurns = turns.filter((t) => t.attempt_id === att.id)
    const attAcc = accRuns
      .filter((a) => a.attempt_id === att.id)
      .map((a) => ({
        ...a,
        test_results: testResults.filter((tr) => tr.acceptance_run_id === a.id),
      }))
    return {
      ...att,
      observed_credits: att.id === 'att-1' ? att1Credits : att2Credits,
      usage_turns: attTurns,
      acceptance_runs: attAcc,
    }
  })

  const run = recordedDemoBatch.runs[0]
  const wi = recordedDemoBatch.work_items[0]

  return {
    schema_version: CONTRACT_SCHEMA_VERSION,
    mode: 'recorded',
    captured_at: recordedDemoBatch.generated_at,
    synced_at: recordedDemoBatch.generated_at,
    cohort: {
      workspace_id: recordedDemoBatch.workspace_id,
      workspace_name: 'crewvalue-demo-shop (Recorded Proof Cohort)',
      label: 'Recorded crewvalue-demo-shop proof cohort',
    },
    metrics: {
      observed_credits: totalCredits,
      unit: 'credits',
      cpad: totalCredits,
      coverage_status: 'complete',
      coverage_reason:
        'Recorded baseline session: includes both failed Attempt #1 and passing Attempt #2.',
      runs_count: 1,
      work_items_count: 1,
      accepted_deliverables_count: 1,
      attempts_count: 2,
      failed_attempts_count: 1,
      measured_sessions_count: 2,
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
    runs: [
      {
        ...run,
        status: run.status as SummaryResponse['runs'][number]['status'],
        work_item_count: 1,
        attempt_count: 2,
        accepted_deliverables_count: 1,
        observed_credits: totalCredits,
      },
    ],
    work_items: [
      {
        ...wi,
        status: wi.status as SummaryResponse['work_items'][number]['status'],
        observed_credits: totalCredits,
        coverage_status: 'complete',
        coverage_reason: 'Complete expenditure across 2 attempts (1 failed attempt included).',
        attempt_count: 2,
        failed_attempt_count: 1,
        accepted_commit_sha: 'proof-02-pass',
        attempts: summaryAttempts,
      },
    ],
    activity_events: recordedDemoBatch.activity_events as ActivityEventRecord[],
    model_breakdown: [
      {
        model: 'auto',
        turn_count: turns.length,
        observed_credits: totalCredits,
        duration_ms: turns.reduce((acc, t) => acc + (t.duration_ms ?? 0), 0),
      },
    ],
  }
}
