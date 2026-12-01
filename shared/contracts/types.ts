export const CONTRACT_SCHEMA_VERSION = 1 as const

export type RunStatus = 'active' | 'completed' | 'failed' | 'archived'
export type WorkItemStatus = 'pending' | 'in_progress' | 'accepted' | 'failed'
export type AttemptStatus = 'starting' | 'running' | 'completed' | 'failed' | 'blocked'
export type CoverageStatus = 'complete' | 'partial' | 'unavailable' | 'empty'
export type AcceptanceStatus = 'running' | 'passed' | 'failed' | 'error'
export type TestResultStatus = 'passed' | 'failed' | 'skipped' | 'error'
export type ActivityEventType =
  | 'run_created'
  | 'work_item_created'
  | 'attempt_started'
  | 'usage_refreshed'
  | 'acceptance_failed'
  | 'acceptance_passed'
  | 'sync_completed'

export type SummaryMode = 'recorded' | 'live'

export interface RunRecord {
  id: string
  workspace_id: string
  goal: string
  status: RunStatus
  created_at: string
  completed_at: string | null
}

export interface WorkItemRecord {
  id: string
  run_id: string
  title: string
  definition_of_done: string
  status: WorkItemStatus
  created_at: string
  updated_at: string
}

export interface AttemptRecord {
  id: string
  work_item_id: string
  attempt_no: number
  session_hash: string
  status: AttemptStatus
  started_at: string
  ended_at: string | null
  coverage_status: CoverageStatus
}

export interface UsageTurnRecord {
  id: string
  attempt_id: string
  ordinal: number
  occurred_at: string | null
  model: string | null
  credits: number | null
  cost: number | null
  duration_ms: number | null
  tokens_in: number | null
  tokens_out: number | null
  snapshot_version: number
}

export interface AcceptanceRunRecord {
  id: string
  attempt_id: string
  suite_version: string
  status: AcceptanceStatus
  commit_sha: string | null
  started_at: string
  completed_at: string | null
}

export interface TestResultRecord {
  id: string
  acceptance_run_id: string
  test_id: string
  status: TestResultStatus
  duration_ms: number | null
  summary: string | null
}

export interface ActivityEventRecord {
  id: string
  workspace_id: string
  event_type: ActivityEventType
  occurred_at: string
  idempotency_key: string
  payload_version: number
}

export interface IngestBatchRequest {
  schema_version: typeof CONTRACT_SCHEMA_VERSION
  batch_id: string
  generated_at: string
  workspace_id: string
  runs: RunRecord[]
  work_items: WorkItemRecord[]
  attempts: AttemptRecord[]
  usage_turns: UsageTurnRecord[]
  acceptance_runs: AcceptanceRunRecord[]
  test_results: TestResultRecord[]
  activity_events: ActivityEventRecord[]
}

export interface IngestBatchResponse {
  schema_version: typeof CONTRACT_SCHEMA_VERSION
  batch_id: string
  accepted: {
    runs: number
    work_items: number
    attempts: number
    usage_turns: number
    acceptance_runs: number
    test_results: number
    activity_events: number
  }
  rejected: {
    count: number
    reasons: string[]
  }
}

export interface CreateWorkspaceRequest {
  name: string
}

export interface CreateWorkspaceResponse {
  workspace_id: string
  name: string
  bearer_token: string
  created_at: string
}

export interface SummaryAttempt extends AttemptRecord {
  observed_credits: number | null
  usage_turns: UsageTurnRecord[]
  acceptance_runs: Array<
    AcceptanceRunRecord & {
      test_results: TestResultRecord[]
    }
  >
}

export interface SummaryWorkItem extends WorkItemRecord {
  observed_credits: number | null
  coverage_status: CoverageStatus
  coverage_reason: string
  attempt_count: number
  failed_attempt_count: number
  accepted_commit_sha: string | null
  attempts: SummaryAttempt[]
}

export interface SummaryRun extends RunRecord {
  work_item_count: number
  attempt_count: number
  accepted_deliverables_count: number
  observed_credits: number | null
}

export interface ModelBreakdownRow {
  model: string
  turn_count: number
  observed_credits: number | null
  duration_ms: number | null
}

export interface SummaryMetrics {
  observed_credits: number | null
  unit: 'credits'
  cpad: number | null
  coverage_status: CoverageStatus
  coverage_reason: string
  runs_count: number
  work_items_count: number
  accepted_deliverables_count: number
  attempts_count: number
  failed_attempts_count: number
  measured_sessions_count: number
  incomplete_sessions_count: number
  unavailable_sessions_count: number
}

export interface CoverageDisclosures {
  direct_session_only: true
  subagent_turns_excluded: true
  older_unstamped_history_caveat: string
  missing_values_policy: string
}

export interface SummaryResponse {
  schema_version: typeof CONTRACT_SCHEMA_VERSION
  mode: SummaryMode
  captured_at: string
  synced_at: string | null
  cohort: {
    workspace_id: string
    workspace_name: string
    label: string
  }
  metrics: SummaryMetrics
  coverage_disclosures: CoverageDisclosures
  runs: SummaryRun[]
  work_items: SummaryWorkItem[]
  activity_events: ActivityEventRecord[]
  model_breakdown: ModelBreakdownRow[]
}
