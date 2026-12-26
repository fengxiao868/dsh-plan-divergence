import fs from 'node:fs'
import path from 'node:path'
import {
  FeedbackBatchSchema,
  FeedbackInputSchema,
  FeedbackRecordSchema,
  type FeedbackBatch,
  type FeedbackInput,
  type FeedbackRecord,
} from '../contracts/feedback.js'
import type { CandidateSet } from '../contracts/candidate.js'
import type { ContextSnapshot } from '../contracts/context.js'
import { SCHEMA_VERSION } from '../contracts/primitives.js'
import { canonicalize, hashArtifact, sha256Hex } from '../shared/canonical.js'
import { newId, nowIso } from '../shared/ids.js'
import { ValidationError } from '../shared/errors.js'
import { assertNoSecrets } from '../../security/secrets.js'
import { atomicWriteFile } from '../../security/paths.js'
import { assertTextWithinLimit, resolveResourceLimits } from '../../security/limits.js'

export interface CreateFeedbackInput extends FeedbackInput {
  runId: string
  contextHash: string
  recordedAt?: string
  channel?: 'cli' | 'host-human' | 'manual'
  candidateSet?: CandidateSet
  context?: ContextSnapshot
}

/** Create a sealed feedback record. Feedback is human-recorded evidence and never promotes to fact. */
export function createFeedbackRecord(raw: CreateFeedbackInput): FeedbackRecord {
  const parsed = FeedbackInputSchema.safeParse(raw)
  if (!parsed.success) {
    throw new ValidationError('feedback failed validation', parsed.error.issues.slice(0, 6), 'FEEDBACK_INVALID')
  }
  const input = parsed.data
  if (raw.candidateSet && !raw.candidateSet.candidates.some((c) => c.candidateId === input.candidateId)) {
    throw new ValidationError(`feedback references unknown candidate: ${input.candidateId}`, undefined, 'FEEDBACK_UNKNOWN_CANDIDATE')
  }
  if (raw.candidateSet && input.assumptionId) {
    const candidate = raw.candidateSet.candidates.find((c) => c.candidateId === input.candidateId)
    const inCandidate = candidate?.assumptions.some((a) => a.assumptionId === input.assumptionId) ?? false
    const inContext = raw.context?.assumptions.some((a) => a.assumptionId === input.assumptionId) ?? false
    if (!inCandidate && !inContext) throw new ValidationError(`feedback references unknown assumption: ${input.assumptionId}`, undefined, 'FEEDBACK_UNKNOWN_ASSUMPTION')
  }
  if (raw.contextHash !== raw.context?.contextHash && raw.context) {
    throw new ValidationError('feedback contextHash does not match the frozen context', undefined, 'FEEDBACK_CONTEXT_MISMATCH')
  }
  const at = raw.recordedAt ?? nowIso()
  const base: Omit<FeedbackRecord, 'artifactHash'> = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'FeedbackRecord',
    feedbackId: newId('fb'),
    runId: raw.runId,
    contextHash: raw.contextHash,
    candidateId: input.candidateId,
    assumptionId: input.assumptionId ?? null,
    reviewId: input.reviewId ?? null,
    verificationAction: input.verificationAction,
    actualResult: input.actualResult,
    status: input.status,
    evidenceRefs: input.evidenceRefs,
    recordedBy: input.recordedBy,
    recordedAt: at,
    confirmation: {
      confirmedBy: input.recordedBy,
      channel: raw.channel ?? 'cli',
      ...(input.confirmationStatement ? { statement: input.confirmationStatement } : {}),
    },
    promotesToFact: false,
  }
  const artifact: FeedbackRecord = { ...base, artifactHash: hashArtifact(base as unknown as Record<string, unknown>) }
  return FeedbackRecordSchema.parse(artifact)
}

export function verifyFeedbackRecord(record: FeedbackRecord): boolean {
  return hashArtifact({ ...(record as unknown as Record<string, unknown>), artifactHash: undefined }) === record.artifactHash
}

export function feedbackFile(runDir: string): string {
  return path.join(runDir, 'feedback.jsonl')
}

export function appendFeedbackRecord(runDir: string, record: FeedbackRecord): void {
  const parsed = FeedbackRecordSchema.parse(record)
  const serialized = JSON.stringify(parsed)
  assertTextWithinLimit(serialized, 'feedback record', resolveResourceLimits().maxFeedbackRecordBytes, 'FEEDBACK_TOO_LARGE')
  assertNoSecrets(serialized, 'feedback record')
  fs.mkdirSync(runDir, { recursive: true })
  fs.appendFileSync(feedbackFile(runDir), `${serialized}\n`, { encoding: 'utf8', mode: 0o600 })
}

export function loadFeedbackRecords(runDir: string): FeedbackRecord[] {
  const file = feedbackFile(runDir)
  if (!fs.existsSync(file)) return []
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  const records: FeedbackRecord[] = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] as string
    if (line.trim() === '') continue
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch {
      throw new ValidationError(`feedback.jsonl line ${i + 1} is not valid JSON`, { line: i + 1 }, 'FEEDBACK_LOG_CORRUPT')
    }
    const result = FeedbackRecordSchema.safeParse(parsed)
    if (!result.success) throw new ValidationError(`feedback.jsonl line ${i + 1} does not match the contract`, { line: i + 1 }, 'FEEDBACK_LOG_INVALID')
    if (!verifyFeedbackRecord(result.data)) throw new ValidationError(`feedback.jsonl line ${i + 1} failed integrity verification`, { line: i + 1 }, 'FEEDBACK_TAMPERED')
    records.push(result.data)
  }
  return records
}

export function buildFeedbackBatch(records: readonly FeedbackRecord[], runId: string, contextHash: string): FeedbackBatch {
  const sorted = [...records].sort((a, b) => a.feedbackId.localeCompare(b.feedbackId))
  const feedbackHash = sha256Hex(`pd-feedback/v1\n${canonicalize(sorted)}`)
  const base: Omit<FeedbackBatch, 'batchId'> & { batchId?: string } = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'FeedbackBatch',
    runId,
    contextHash,
    feedbackIds: sorted.map((r) => r.feedbackId),
    feedbackHash,
    createdAt: nowIso(),
  }
  const batch = { ...base, batchId: `fbbatch_${feedbackHash.slice(0, 16)}` } as FeedbackBatch
  return FeedbackBatchSchema.parse(batch)
}

/** Records that should trigger re-review: those with a concrete status or a pending verification action. */
export function affectedFeedback(records: readonly FeedbackRecord[]): FeedbackRecord[] {
  return records.filter((r) => r.status !== 'pending' || r.reviewId !== null)
}

export function appendOnlyJsonlLine(file: string, value: unknown): void {
  // Helper for tests of append-only behaviour.
  fs.mkdirSync(path.dirname(file), { recursive: true })
  if (!fs.existsSync(file)) atomicWriteFile(file, '')
  fs.appendFileSync(file, `${JSON.stringify(value)}\n`, 'utf8')
}
