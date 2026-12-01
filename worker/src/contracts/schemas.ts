import { z } from 'zod'
import { CONTRACT_SCHEMA_VERSION } from '../../../shared/contracts/types'

const isoTimestampSchema = z
  .string()
  .min(20)
  .max(40)
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid ISO-8601 timestamp')

const opaqueIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/, 'Invalid opaque identifier')

export const runStatusSchema = z.enum(['active', 'completed', 'failed', 'archived'])
export const workItemStatusSchema = z.enum(['pending', 'in_progress', 'accepted', 'failed'])
export const attemptStatusSchema = z.enum(['starting', 'running', 'completed', 'failed', 'blocked'])
export const coverageStatusSchema = z.enum(['complete', 'partial', 'unavailable', 'empty'])
export const acceptanceStatusSchema = z.enum(['running', 'passed', 'failed', 'error'])
export const testResultStatusSchema = z.enum(['passed', 'failed', 'skipped', 'error'])
export const activityEventTypeSchema = z.enum([
  'run_created',
  'work_item_created',
  'attempt_started',
  'usage_refreshed',
  'acceptance_failed',
  'acceptance_passed',
  'sync_completed',
])

export const runRecordSchema = z
  .object({
    id: opaqueIdSchema,
    workspace_id: opaqueIdSchema,
    goal: z.string().min(1).max(500),
    status: runStatusSchema,
    created_at: isoTimestampSchema,
    completed_at: isoTimestampSchema.nullable(),
  })
  .strict()

export const workItemRecordSchema = z
  .object({
    id: opaqueIdSchema,
    run_id: opaqueIdSchema,
    title: z.string().min(1).max(300),
    definition_of_done: z.string().min(1).max(2000),
    status: workItemStatusSchema,
    created_at: isoTimestampSchema,
    updated_at: isoTimestampSchema,
  })
  .strict()

export const attemptRecordSchema = z
  .object({
    id: opaqueIdSchema,
    work_item_id: opaqueIdSchema,
    attempt_no: z.number().int().min(1),
    session_hash: z
      .string()
      .min(16)
      .max(128)
      .regex(/^[a-f0-9]+$/i, 'session_hash must be hex'),
    status: attemptStatusSchema,
    started_at: isoTimestampSchema,
    ended_at: isoTimestampSchema.nullable(),
    coverage_status: coverageStatusSchema,
  })
  .strict()

export const usageTurnRecordSchema = z
  .object({
    id: opaqueIdSchema,
    attempt_id: opaqueIdSchema,
    ordinal: z.number().int().min(1),
    occurred_at: isoTimestampSchema.nullable(),
    model: z.string().min(1).max(128).nullable(),
    credits: z.number().finite().nonnegative().nullable(),
    cost: z.number().finite().nonnegative().nullable(),
    duration_ms: z.number().int().nonnegative().nullable(),
    tokens_in: z.number().int().nonnegative().nullable(),
    tokens_out: z.number().int().nonnegative().nullable(),
    snapshot_version: z.number().int().min(1),
  })
  .strict()

export const acceptanceRunRecordSchema = z
  .object({
    id: opaqueIdSchema,
    attempt_id: opaqueIdSchema,
    suite_version: z.string().min(1).max(128),
    status: acceptanceStatusSchema,
    commit_sha: z.string().min(4).max(64).nullable(),
    started_at: isoTimestampSchema,
    completed_at: isoTimestampSchema.nullable(),
  })
  .strict()

export const testResultRecordSchema = z
  .object({
    id: opaqueIdSchema,
    acceptance_run_id: opaqueIdSchema,
    test_id: z.string().min(1).max(256),
    status: testResultStatusSchema,
    duration_ms: z.number().int().nonnegative().nullable(),
    summary: z.string().max(1000).nullable(),
  })
  .strict()

export const activityEventRecordSchema = z
  .object({
    id: opaqueIdSchema,
    workspace_id: opaqueIdSchema,
    event_type: activityEventTypeSchema,
    occurred_at: isoTimestampSchema,
    idempotency_key: opaqueIdSchema,
    payload_version: z.number().int().min(1),
  })
  .strict()

export const ingestBatchRequestSchema = z
  .object({
    schema_version: z.literal(CONTRACT_SCHEMA_VERSION),
    batch_id: opaqueIdSchema,
    generated_at: isoTimestampSchema,
    workspace_id: opaqueIdSchema,
    runs: z.array(runRecordSchema).max(100),
    work_items: z.array(workItemRecordSchema).max(200),
    attempts: z.array(attemptRecordSchema).max(500),
    usage_turns: z.array(usageTurnRecordSchema).max(2000),
    acceptance_runs: z.array(acceptanceRunRecordSchema).max(500),
    test_results: z.array(testResultRecordSchema).max(2000),
    activity_events: z.array(activityEventRecordSchema).max(1000),
  })
  .strict()

export const createWorkspaceRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
  })
  .strict()
