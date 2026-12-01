import { describe, expect, it } from 'vitest'
import canonicalSampleBatch from '../../shared/contracts/canonical_sample_batch.json'
import { createWorkspaceRequestSchema, ingestBatchRequestSchema } from '../src/contracts/schemas'

describe('Shared contracts parity & strict validation', () => {
  it('validates canonical sample batch shared with Python connector', () => {
    const parsed = ingestBatchRequestSchema.safeParse(canonicalSampleBatch)
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.schema_version).toBe(1)
      expect(parsed.data.attempts).toHaveLength(2)
      expect(parsed.data.usage_turns[0].cost).toBeNull()
    }
  })

  it('rejects extra raw session fields on strict contract boundaries', () => {
    const mutated = structuredClone(canonicalSampleBatch) as Record<string, unknown>
    const attempts = mutated.attempts as Array<Record<string, unknown>>
    attempts[0].session_key = 'raw-secret-key'
    const parsed = ingestBatchRequestSchema.safeParse(mutated)
    expect(parsed.success).toBe(false)
  })

  it('validates workspace creation payload', () => {
    expect(createWorkspaceRequestSchema.safeParse({ name: 'Demo Workspace' }).success).toBe(true)
    expect(createWorkspaceRequestSchema.safeParse({ name: 'x' }).success).toBe(false)
  })
})
