import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { parseBriefMarkdown } from '../domain/context/brief-parser.js'
import { assertContextUsable, assertPlanMatchesSnapshot, buildPromptContext, confirmContext, createContextDraft, verifyContextSnapshot } from '../domain/context/service.js'
import { runDivergence } from '../domain/divergence/service.js'
import { normalizeCandidates, verifyCandidateSet } from '../domain/normalize/service.js'
import { runReview, verifyReviewSet } from '../domain/evaluate/service.js'
import { selectPortfolio, verifySelection } from '../domain/select/service.js'
import { buildApprovalRequest, mergePlan, verifyDeltaArtifact } from '../domain/merge/service.js'
import { affectedFeedback, appendFeedbackRecord, buildFeedbackBatch, createFeedbackRecord, loadFeedbackRecords } from '../domain/feedback/service.js'
import { ContextSnapshotSchema, type ContextSnapshot } from '../domain/contracts/context.js'
import { CandidateSetSchema, type CandidateSet, type RawCandidateLog } from '../domain/contracts/candidate.js'
import { ReviewSetSchema, type ReviewSet } from '../domain/contracts/review.js'
import { SelectionSchema, type Selection } from '../domain/contracts/selection.js'
import { PlanDeltaSchema, ApprovalRequestSchema, type PlanDelta, type ApprovalRequest } from '../domain/contracts/delta.js'
import { FeedbackInputSchema, type FeedbackRecord } from '../domain/contracts/feedback.js'
import { defaultBudgetPolicy, type BudgetPolicy } from '../domain/contracts/budget.js'
import { hashText, sha256Hex } from '../domain/shared/canonical.js'
import { nowIso } from '../domain/shared/ids.js'
import { BudgetExceededError, ConflictError, IncompleteError, NotFoundError, ProviderError, ValidationError } from '../domain/shared/errors.js'
import { buildClient, type ClientBuildOptions, type ProviderSelector } from '../gateway/factory.js'
import type { LLMClient } from '../gateway/types.js'
import { BudgetManager } from './budget.js'
import { assertNoSecrets } from '../security/secrets.js'
import { atomicWriteFile, atomicWriteJson, ensureDir, readJsonFile, readTextFile, resolveInsideRoot } from '../security/paths.js'
import { assertTextWithinLimit, resolveResourceLimits, type ResourceLimits } from '../security/limits.js'
import {
  AuditLog,
  readAuditCheckpoint,
  verifyAuditLog,
  writeAuditCheckpoint,
} from '../storage/audit-log.js'
import {
  MANIFEST_FILE,
  acquireRunLock,
  initRun,
  openRun,
  readRunArtifact,
  saveManifest,
  setStage,
  writeArtifact,
  writeTextArtifact,
  type RunManifest,
} from '../storage/run-store.js'

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function defaultSeedFor(runId: string, salt: string): number {
  return parseInt(sha256Hex(`${runId}:${salt}`).slice(0, 8), 16) % 0x7fffffff
}

function audit(runDir: string, manifest: RunManifest, type: string, data: unknown): AuditLog {
  const log = new AuditLog(path.join(runDir, 'events.jsonl'), manifest.runId)
  log.append(type, data)
  return log
}

function checkpoint(runDir: string, manifest: RunManifest, log: AuditLog): void {
  const cp = writeAuditCheckpoint(path.join(runDir, 'audit.checkpoint.json'), log)
  manifest.audit = { checkpointSeq: cp.seq, headHash: cp.headHash }
}

function writeResults(runDir: string, manifest: RunManifest, extra: Record<string, unknown> = {}): void {
  const results = {
    schemaVersion: manifest.schemaVersion,
    runId: manifest.runId,
    name: manifest.name,
    status: manifest.status,
    updatedAt: manifest.updatedAt,
    contextStatus: manifest.contextStatus,
    contextHash: manifest.contextHash,
    candidateSetStatus: manifest.candidateSetStatus,
    candidateSetHash: manifest.candidateSetHash,
    reviewStatus: manifest.reviewStatus,
    reviewVersion: manifest.reviewVersion,
    selectionVersion: manifest.selectionVersion,
    selectionHash: manifest.selectionHash,
    deltaStatus: manifest.deltaStatus,
    deltaHash: manifest.deltaHash,
    previewHash: manifest.previewHash,
    approvalRequestId: manifest.approvalRequestId,
    feedbackCount: manifest.feedbackCount,
    stages: manifest.stages,
    artifacts: manifest.artifacts.map((a) => ({ key: a.key, file: a.file, artifactType: a.artifactType, artifactHash: a.artifactHash, ...(a.version ? { version: a.version } : {}) })),
    provider: manifest.provider,
    budget: manifest.budget,
    audit: manifest.audit,
    ...extra,
  }
  atomicWriteJson(path.join(runDir, 'results.json'), results)
}

function requireFrozenContext(runDir: string, manifest: RunManifest): ContextSnapshot {
  if (!fs.existsSync(path.join(runDir, 'context.json'))) throw new ConflictError('CONTEXT_MISSING', 'no context snapshot found in this run; run context first')
  const raw = readRunArtifact<unknown>(runDir, 'context.json')
  const snapshot = ContextSnapshotSchema.parse(raw)
  const verification = verifyContextSnapshot(snapshot)
  if (!verification.ok) throw new ValidationError('context snapshot failed verification', verification.problems, 'CONTEXT_TAMPERED')
  if (snapshot.status !== 'frozen') throw new ConflictError('CONTEXT_NOT_CONFIRMED', 'context must be confirmed by a human and frozen before divergence or review')
  if (manifest.contextHash !== snapshot.contextHash) throw new ConflictError('CONTEXT_HASH_MISMATCH', 'manifest contextHash does not match context.json (stale or replaced snapshot)')
  const planText = readTextFile(path.join(runDir, snapshot.plan.basePlanFile))
  assertPlanMatchesSnapshot(snapshot, planText)
  return assertContextUsable(snapshot)
}

function readVerifiedCandidateSet(runDir: string, manifest: RunManifest, context: ContextSnapshot): { candidateSet: CandidateSet; raw: RawCandidateLog } {
  if (!fs.existsSync(path.join(runDir, 'candidates.json'))) throw new ConflictError('CANDIDATES_MISSING', 'no candidate set found; run explore first')
  const candidateSet = CandidateSetSchema.parse(readRunArtifact<unknown>(runDir, 'candidates.json'))
  const check = verifyCandidateSet(candidateSet, context)
  if (!check.ok) throw new ValidationError('candidate set failed verification', check.problems, 'CANDIDATE_SET_TAMPERED')
  if (manifest.candidateSetHash !== candidateSet.artifactHash) throw new ConflictError('CANDIDATE_SET_STALE', 'manifest candidateSetHash does not match candidates.json')
  if (candidateSet.status !== 'complete') {
    throw new ConflictError('CANDIDATES_INCOMPLETE', `candidate set is incomplete (${candidateSet.candidates.length}/${candidateSet.requiredMinimum}); refusing to continue as if it succeeded`, { counts: candidateSet.counts, reason: candidateSet.incompleteReason })
  }
  const raw = readRunArtifact<RawCandidateLog>(runDir, 'candidates.raw.json')
  return { candidateSet, raw }
}

function clearDownstream(manifest: RunManifest, from: 'reviews' | 'delta'): void {
  if (from === 'reviews' || from === 'delta') {
    manifest.reviewSetHash = null
    manifest.reviewStatus = 'missing'
    manifest.reviewVersion = 0
    manifest.selectionHash = null
    manifest.selectionVersion = 0
  }
  manifest.deltaHash = null
  manifest.previewHash = null
  manifest.deltaStatus = 'missing'
  manifest.approvalRequestId = null
}

const DEFAULT_ARTIFACT_FILES: Record<string, string> = {
  context: 'context.json', candidates: 'candidates.json', candidates_raw: 'candidates.raw.json', candidatesRaw: 'candidates.raw.json',
  reviews: 'reviews.json', selection: 'selection.json', delta: 'plan.delta.json', proposedPlan: 'plan.proposed.md', diff: 'plan.diff', approvalRequest: 'approval-request.json',
}

/**
 * Move stale downstream artifacts out of the active run path into
 * history/invalidated/ and drop their manifest index entries. They are never
 * silently left for a later stage to misinterpret as current.
 */
function invalidateActiveArtifacts(runDir: string, manifest: RunManifest, keys: readonly string[]): void {
  const dir = path.join(runDir, 'history', 'invalidated')
  for (const key of keys) {
    const entry = manifest.artifacts.find((a) => a.key === key)
    const rel = entry?.file ?? DEFAULT_ARTIFACT_FILES[key]
    if (rel) {
      const file = path.join(runDir, rel)
      if (fs.existsSync(file)) {
        ensureDir(dir)
        const stamp = `${Date.now()}-${manifest.manifestVersion}`
        fs.renameSync(file, path.join(dir, `${stamp}-${key}-${path.basename(rel)}`))
      }
    }
    manifest.artifacts = manifest.artifacts.filter((a) => a.key !== key)
  }
}

// ---------------------------------------------------------------------------
// context
// ---------------------------------------------------------------------------

export interface CreateRunOptions {
  runsRoot: string
  runDirName?: string
  runId?: string
  /** Optional display name; defaults to the brief's project name. */
  name?: string
  briefMarkdown: string
  planText: string
  planFile?: string
  targetPlanIdentity?: string
  briefLabel?: string
  budgetPolicy?: BudgetPolicy
  /** Optional overrides for byte-size resource limits (defaults/env otherwise). */
  limits?: Partial<ResourceLimits>
}

export interface CreateRunResult {
  runDir: string
  manifest: RunManifest
  context: ContextSnapshot
  briefMarkdown: string
}

export function createRunContext(options: CreateRunOptions): CreateRunResult {
  const briefMarkdown = options.briefMarkdown
  if (typeof briefMarkdown !== 'string' || briefMarkdown.trim() === '') throw new ValidationError('brief markdown is required', undefined, 'BRIEF_REQUIRED')
  const limits = resolveResourceLimits(options.limits ?? {})
  assertTextWithinLimit(briefMarkdown, 'brief markdown', limits.maxBriefBytes, 'INPUT_TOO_LARGE')
  if (typeof options.planText !== 'string') throw new ValidationError('plan text must be a string', undefined, 'PLAN_TEXT_REQUIRED')
  assertTextWithinLimit(options.planText, 'plan text', limits.maxPlanBytes, 'INPUT_TOO_LARGE')
  assertNoSecrets(briefMarkdown, 'brief')
  assertNoSecrets(options.planText, 'plan')
  const parsed = parseBriefMarkdown(briefMarkdown)
  const { runDir, manifest: initial } = initRun({
    runsRoot: options.runsRoot,
    ...(options.runDirName ? { runDirName: options.runDirName } : {}),
    ...(options.runId ? { runId: options.runId } : {}),
    name: options.name?.trim() || parsed.name,
    budgetPolicy: options.budgetPolicy ?? defaultBudgetPolicy(),
  })
  const release = acquireRunLock(runDir)
  try {
    let manifest = initial
    // Keep the original plan as the only source for previews and trusted apply; engine stages never write the target.
    atomicWriteFile(path.join(runDir, 'plan.base.md'), options.planText)
    const { snapshot, briefMarkdown: storedBrief } = createContextDraft({
      runId: manifest.runId,
      brief: parsed,
      briefMarkdown,
      briefLabel: options.briefLabel ?? 'brief.md',
      planText: options.planText,
      ...(options.planFile ? { planFile: options.planFile } : {}),
      ...(options.targetPlanIdentity ? { targetPlanIdentity: options.targetPlanIdentity } : {}),
    })
    manifest = writeArtifact(runDir, manifest, { key: 'context', file: 'context.json', artifactType: 'ContextSnapshot', artifact: snapshot, artifactHash: snapshot.artifactHash })
    manifest.contextHash = snapshot.contextHash
    manifest.contextStatus = 'draft'
    manifest.planHash = snapshot.plan.planHash
    manifest.planPath = snapshot.plan.planPath
    manifest.targetPlanIdentity = snapshot.plan.targetPlanIdentity
    manifest.status = 'awaiting_context_confirmation'
    setStage(manifest, 'context', 'completed', `draft with ${snapshot.facts.length} facts, ${snapshot.hardConstraints.length} hard / ${snapshot.softConstraints.length} soft constraints`)
    const log = audit(runDir, manifest, 'context_drafted', { contextHash: snapshot.contextHash, counts: { facts: snapshot.facts.length, hardConstraints: snapshot.hardConstraints.length, softConstraints: snapshot.softConstraints.length, assumptions: snapshot.assumptions.length, unknowns: snapshot.unknowns.length }, resourceLimits: limits })
    checkpoint(runDir, manifest, log)
    manifest = saveManifest(runDir, manifest)
    writeResults(runDir, manifest)
    return { runDir, manifest, context: snapshot, briefMarkdown: storedBrief }
  } finally {
    release()
  }
}

export const ConfirmRunInputSchema = z.object({
  confirmedBy: z.string().trim().min(1),
  approveAll: z.boolean().optional(),
  rejectFactIds: z.array(z.string()).optional(),
  rejectConstraintIds: z.array(z.string()).optional(),
  confirmFactIds: z.array(z.string()).optional(),
  confirmHardConstraintIds: z.array(z.string()).optional(),
  confirmSoftConstraintIds: z.array(z.string()).optional(),
  statement: z.string().optional(),
    channel: z.enum(['cli', 'host-human', 'manual', 'eval-fixture']).optional(),
})
export type ConfirmRunInput = z.infer<typeof ConfirmRunInputSchema>

export function confirmRunContext(runDirInput: string, raw: ConfirmRunInput, options: { runsRoot?: string } = {}): { runDir: string; manifest: RunManifest; context: ContextSnapshot } {
  const input = ConfirmRunInputSchema.parse(raw)
  const { runDir, manifest: opened } = openRun(runDirInput, options.runsRoot ? { runsRoot: options.runsRoot } : {})
  const release = acquireRunLock(runDir)
  try {
    let manifest = opened
    const rawSnapshot = readRunArtifact<unknown>(runDir, 'context.json')
    const snapshot = ContextSnapshotSchema.parse(rawSnapshot)
    if (snapshot.status !== 'draft') throw new ConflictError('CONTEXT_ALREADY_FROZEN', 'context is already frozen; a new context snapshot must be created instead of mutating this one')
    if (manifest.contextHash !== snapshot.contextHash) throw new ConflictError('CONTEXT_HASH_MISMATCH', 'manifest contextHash does not match the draft context')
    const confirmed = confirmContext(snapshot, {
      confirmedBy: input.confirmedBy,
      approveAll: input.approveAll ?? true,
      channel: input.channel ?? 'cli',
      ...(input.rejectFactIds ? { decisions: {
        ...(input.rejectFactIds ? { rejectFactIds: input.rejectFactIds } : {}),
        ...(input.rejectConstraintIds ? { rejectConstraintIds: input.rejectConstraintIds } : {}),
        ...(input.confirmFactIds ? { confirmFactIds: input.confirmFactIds } : {}),
        ...(input.confirmHardConstraintIds ? { confirmHardConstraintIds: input.confirmHardConstraintIds } : {}),
        ...(input.confirmSoftConstraintIds ? { confirmSoftConstraintIds: input.confirmSoftConstraintIds } : {}),
      } } : {}),
      ...(input.statement ? { statement: input.statement } : {}),
    })
    manifest = writeArtifact(runDir, manifest, { key: 'context', file: 'context.json', artifactType: 'ContextSnapshot', artifact: confirmed, artifactHash: confirmed.artifactHash })
    manifest.contextHash = confirmed.contextHash
    manifest.contextStatus = 'frozen'
    manifest.planHash = confirmed.plan.planHash
    manifest.status = 'in_progress'
    setStage(manifest, 'confirm', 'completed', `confirmed by ${confirmed.confirmation?.confirmedBy ?? input.confirmedBy}`)
    const log = audit(runDir, manifest, 'context_confirmed', { confirmedBy: confirmed.confirmation?.confirmedBy, contextHash: confirmed.contextHash, facts: confirmed.facts.length, hardConstraints: confirmed.hardConstraints.length, softConstraints: confirmed.softConstraints.length })
    checkpoint(runDir, manifest, log)
    manifest = saveManifest(runDir, manifest)
    writeResults(runDir, manifest)
    return { runDir, manifest, context: confirmed }
  } finally {
    release()
  }
}

// ---------------------------------------------------------------------------
// explore
// ---------------------------------------------------------------------------

export interface ModelStageOptions {
  provider: ProviderSelector
  allowReal?: boolean
  model?: string
  baseUrl?: string
  /** Overrides for tests / embeddings; production callers leave these unset. */
  client?: LLMClient
  clientInfo?: Pick<ClientBuildOptions, 'pricing' | 'maxOutputTokens' | 'supportsTemperature' | 'supportsSeed' | 'supportsJsonObject'>
  seed?: number
  temperature?: number
  signal?: AbortSignal
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
}

export interface ExploreOptions extends ModelStageOptions {
  runsRoot?: string
  force?: boolean
  repairAttempts?: number
  minValidPerStrategy?: number
}

export interface ExploreResult {
  runDir: string
  manifest: RunManifest
  candidateSet: CandidateSet
  raw: RawCandidateLog
}

function resolveClient(options: ModelStageOptions): { client: LLMClient; providerName: string; model: string; real: boolean; authorization: 'mock' | 'explicit-human-flag' | 'host-authorized' } {
  if (options.client) {
    return {
      client: options.client,
      providerName: options.client.provider,
      model: options.model ?? 'injected-model',
      real: options.client.provider !== 'mock',
      authorization: options.client.provider === 'mock' ? 'mock' : 'host-authorized',
    }
  }
  const built = buildClient({
    provider: options.provider,
    ...(options.allowReal === undefined ? {} : { allowReal: options.allowReal }),
    ...(options.model ? { model: options.model } : {}),
    ...(options.baseUrl ? { baseUrl: options.baseUrl } : {}),
    ...(options.clientInfo ?? {}),
    ...(options.env ? { env: options.env } : {}),
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
  })
  return { client: built.client, providerName: built.providerName, model: built.model, real: built.real, authorization: built.authorization }
}

export async function exploreRun(runDirInput: string, options: ExploreOptions): Promise<ExploreResult> {
  const { runDir, manifest: opened } = openRun(runDirInput, options.runsRoot ? { runsRoot: options.runsRoot } : {})
  const release = acquireRunLock(runDir)
  try {
    let manifest = opened
    const context = requireFrozenContext(runDir, manifest)
    const planText = readTextFile(path.join(runDir, context.plan.basePlanFile))
    const existingPath = path.join(runDir, 'candidates.json')
    if (fs.existsSync(existingPath)) {
      let existing: CandidateSet | null = null
      try {
        existing = CandidateSetSchema.parse(readRunArtifact<unknown>(runDir, 'candidates.json'))
      } catch {
        existing = null
      }
      if (existing && existing.status === 'complete' && !options.force) {
        throw new ConflictError('ALREADY_EXPLORED', 'this run already has a complete candidate set; re-exploring would invalidate downstream reviews. Start a new run or pass force=true.')
      }
    }
    const resolved = resolveClient(options)
    if (manifest.budget.policy.maxRequests <= manifest.budget.totals.requests && manifest.budget.totals.requests > 0 && !options.force) {
      throw new BudgetExceededError('REQUEST_BUDGET_EXHAUSTED', 'run request budget is already exhausted')
    }
    const budget = new BudgetManager(manifest.budget.policy, options.force ? undefined : manifest.budget.totals)
    if (options.force) {
      // Budget policy stays; totals restart for a forced re-explore.
      manifest.budget.totals = budget.snapshot()
    }
    const promptData = buildPromptContext(context, planText)
    const seed = options.seed ?? defaultSeedFor(manifest.runId, 'explore')
    const logStart = audit(runDir, manifest, 'explore_started', { provider: resolved.providerName, model: resolved.model, realCalls: resolved.real, authorization: resolved.authorization, seed })
    void logStart
    const diverged = await runDivergence({
      runId: manifest.runId,
      contextHash: context.contextHash,
      promptData,
      client: resolved.client,
      model: resolved.model,
      budget,
      seed,
      ...(options.temperature === undefined ? {} : { temperature: options.temperature }),
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.repairAttempts === undefined ? {} : { repairAttempts: options.repairAttempts }),
      ...(options.minValidPerStrategy === undefined ? {} : { minValidPerStrategy: options.minValidPerStrategy }),
      contextArtifactHash: context.artifactHash,
    })
    const raw = diverged.artifact
    const candidateSet = normalizeCandidates({ raw, context })
    // Re-exploration invalidates every artifact derived from the previous candidate set.
    invalidateActiveArtifacts(runDir, manifest, ['reviews', 'selection', 'delta', 'proposedPlan', 'diff', 'approvalRequest'])
    manifest = writeArtifact(runDir, manifest, { key: 'candidates.raw', file: 'candidates.raw.json', artifactType: raw.artifactType, artifact: raw, artifactHash: raw.artifactHash })
    manifest = writeArtifact(runDir, manifest, { key: 'candidates', file: 'candidates.json', artifactType: candidateSet.artifactType, artifact: candidateSet, artifactHash: candidateSet.artifactHash })
    manifest.candidateSetHash = candidateSet.artifactHash
    manifest.candidateSetStatus = candidateSet.status
    manifest.budget.totals = budget.snapshot()
    manifest.provider = { name: resolved.providerName, model: candidateSet.provenance.model, realCallsAuthorized: resolved.real }
    clearDownstream(manifest, 'reviews')
    for (const stage of ['review', 'select', 'merge'] as const) setStage(manifest, stage, 'pending')
    const allStrategiesOk = candidateSet.strategyRuns.every((s) => s.status === 'ok')
    setStage(manifest, 'explore', allStrategiesOk ? 'completed' : 'incomplete', `${candidateSet.strategyRuns.map((s) => `${s.strategyId}:${s.status}(${s.rawCandidateCount})`).join(', ')}`)
    setStage(manifest, 'normalize', candidateSet.status === 'complete' ? 'completed' : 'incomplete', `${candidateSet.counts.accepted} accepted, ${candidateSet.counts.duplicates} duplicates, ${candidateSet.counts.rejected} rejected`)
    manifest.status = candidateSet.status === 'complete' ? 'explored' : 'incomplete'
    const log = audit(runDir, manifest, 'explore_finished', {
      status: candidateSet.status, counts: candidateSet.counts, candidateSetHash: candidateSet.artifactHash,
      strategies: candidateSet.strategyRuns.map((s) => ({ strategyId: s.strategyId, status: s.status, attempts: s.attempts, rawCandidateCount: s.rawCandidateCount, error: s.error })),
      usage: manifest.budget.totals,
    })
    checkpoint(runDir, manifest, log)
    manifest = saveManifest(runDir, manifest)
    writeResults(runDir, manifest)
    return { runDir, manifest, candidateSet, raw }
  } finally {
    release()
  }
}

// ---------------------------------------------------------------------------
// review
// ---------------------------------------------------------------------------

export interface ReviewOptions extends ModelStageOptions {
  runsRoot?: string
  withFeedback?: boolean
  /** With withFeedback: re-review every candidate instead of only feedback-affected ones. */
  fullReview?: boolean
  force?: boolean
  /** Maximum validation-repair calls after the initial review call (default 1, capped at 4). */
  repairAttempts?: number
}

export interface ReviewResult {
  runDir: string
  manifest: RunManifest
  reviewSet: ReviewSet
  selection: Selection | null
}

export async function reviewRun(runDirInput: string, options: ReviewOptions): Promise<ReviewResult> {
  const { runDir, manifest: opened } = openRun(runDirInput, options.runsRoot ? { runsRoot: options.runsRoot } : {})
  const release = acquireRunLock(runDir)
  try {
    let manifest = opened
    const context = requireFrozenContext(runDir, manifest)
    const planText = readTextFile(path.join(runDir, context.plan.basePlanFile))
    const { candidateSet } = readVerifiedCandidateSet(runDir, manifest, context)
    const promptData = buildPromptContext(context, planText)
    const reviewsPath = path.join(runDir, 'reviews.json')
    let previousReview: ReviewSet | null = null
    if (fs.existsSync(reviewsPath)) {
      try {
        previousReview = ReviewSetSchema.parse(readRunArtifact<unknown>(runDir, 'reviews.json'))
        if (previousReview.runId !== manifest.runId) previousReview = null
      } catch {
        previousReview = null
      }
    }
    let feedback: FeedbackRecord[] = []
    if (options.withFeedback) {
      const all = loadFeedbackRecords(runDir).filter((f) => f.contextHash === context.contextHash)
      feedback = all
      if (feedback.length === 0) throw new ValidationError('no human-recorded feedback found for this run/context; record feedback before re-reviewing with feedback', undefined, 'NO_FEEDBACK')
    } else if (previousReview && !options.force) {
      // A plain review re-run is only allowed when it is a feedback-triggered re-review or explicit force.
      throw new ConflictError('ALREADY_REVIEWED', 'this run already has reviews; use --with-feedback to re-review after recording human feedback, or force=true to re-review without it')
    }
    // Only concrete feedback (non-pending, or explicitly linked to a review) triggers re-review.
    const concreteFeedback = options.withFeedback ? affectedFeedback(feedback) : []
    if (options.withFeedback && concreteFeedback.length === 0) {
      throw new ValidationError('feedback records are all pending with no review linkage; nothing to re-evaluate', undefined, 'NO_CONCRETE_FEEDBACK')
    }
    const previousReviewUsable = previousReview !== null && previousReview.status === 'complete'
      && previousReview.contextHash === context.contextHash && previousReview.candidateSetHash === candidateSet.artifactHash
      && verifyReviewSet(previousReview, context, candidateSet).ok
    const affectedCandidateIds = [...new Set(concreteFeedback.map((f) => f.candidateId))]
      .filter((id) => candidateSet.candidates.some((c) => c.candidateId === id))
    const incremental = options.withFeedback === true && options.fullReview !== true && previousReviewUsable && affectedCandidateIds.length > 0
    if (options.withFeedback && affectedCandidateIds.length === 0) {
      throw new ValidationError('feedback does not reference any candidate in the current candidate set', undefined, 'NO_CONCRETE_FEEDBACK')
    }
    const resolved = resolveClient(options)
    const budget = new BudgetManager(manifest.budget.policy, manifest.budget.totals)
    const seed = options.seed ?? defaultSeedFor(manifest.runId, `review:v${previousReview ? previousReview.version + 1 : 1}:${feedback.map((f) => f.feedbackId).join(',')}`)
    const reviewSet = await runReview({
      runId: manifest.runId,
      context,
      candidateSet,
      promptData,
      client: resolved.client,
      model: resolved.model,
      budget,
      seed,
      feedback: options.withFeedback ? concreteFeedback : [],
      previousReviewSet: previousReview,
      ...(incremental ? { affectedCandidateIds } : {}),
      ...(options.repairAttempts === undefined ? {} : { repairAttempts: options.repairAttempts }),
      ...(options.signal ? { signal: options.signal } : {}),
    })
    // A new review set invalidates the previous delta and any stale approval material.
    invalidateActiveArtifacts(runDir, manifest, reviewSet.status === 'complete' ? ['delta', 'proposedPlan', 'diff', 'approvalRequest'] : ['selection', 'delta', 'proposedPlan', 'diff', 'approvalRequest'])
    manifest = writeArtifact(runDir, manifest, { key: 'reviews', file: 'reviews.json', artifactType: reviewSet.artifactType, artifact: reviewSet, artifactHash: reviewSet.artifactHash, version: reviewSet.version, keepHistory: true })
    manifest.reviewSetHash = reviewSet.artifactHash
    manifest.reviewStatus = reviewSet.status
    manifest.reviewVersion = reviewSet.version
    manifest.budget.totals = budget.snapshot()
    manifest.provider = { name: resolved.providerName, model: reviewSet.provenance.model, realCallsAuthorized: resolved.real }
    const reReviewedCount = reviewSet.reReviewedCandidateIds?.length ?? candidateSet.candidates.length
    setStage(
      manifest, 'review', reviewSet.status === 'complete' ? 'completed' : 'incomplete',
      `version ${reviewSet.version}; ${reviewSet.reviewMode === 'affected_only' ? `affected-only: ${reReviewedCount} re-reviewed, ${candidateSet.candidates.length - reReviewedCount} carried forward` : 'full review'}; ${reviewSet.reviews.length}/${candidateSet.candidates.length} covered${concreteFeedback.length > 0 ? `; feedback ${concreteFeedback.length}` : ''}`,
    )
    // The delta is always invalidated by a new review set.
    manifest.deltaHash = null
    manifest.previewHash = null
    manifest.deltaStatus = 'missing'
    manifest.approvalRequestId = null
    setStage(manifest, 'merge', 'pending')

    let selection: Selection | null = null
    if (reviewSet.status === 'complete') {
      let previousSelection: Selection | null = null
      if (fs.existsSync(path.join(runDir, 'selection.json'))) {
        try {
          const prev = SelectionSchema.parse(readRunArtifact<unknown>(runDir, 'selection.json'))
          const check = verifySelection(prev, candidateSet, previousReview ?? undefined)
          if (check.ok) previousSelection = prev
        } catch {
          previousSelection = null
        }
      }
      selection = selectPortfolio({ runId: manifest.runId, context, candidateSet, reviewSet, previousSelection })
      manifest = writeArtifact(runDir, manifest, { key: 'selection', file: 'selection.json', artifactType: selection.artifactType, artifact: selection, artifactHash: selection.artifactHash, version: selection.version, keepHistory: true })
      manifest.selectionHash = selection.selectionHash
      manifest.selectionVersion = selection.version
      setStage(manifest, 'select', 'completed', `${selection.recommendations.length} recommendation(s); ${selection.recommendationStatus}`)
      manifest.status = 'reviewed'
    } else {
      manifest.selectionHash = null
      manifest.selectionVersion = 0
      setStage(manifest, 'select', 'incomplete', `review set partial; missing ${reviewSet.missingCandidateIds.join(', ')}`)
      manifest.status = 'incomplete'
    }
    const log = audit(runDir, manifest, 'review_finished', {
      reviewSetHash: reviewSet.artifactHash, version: reviewSet.version, status: reviewSet.status, missing: reviewSet.missingCandidateIds,
      reviewMode: reviewSet.reviewMode ?? 'full', reReviewedCandidateIds: reviewSet.reReviewedCandidateIds ?? reviewSet.reviewOrder,
      feedbackIds: reviewSet.feedbackIds, selectionHash: manifest.selectionHash, verdicts: reviewSet.reviews.map((r) => ({ candidateId: r.candidateId, verdict: r.verdict, weightedScore: r.weightedScore })), usage: manifest.budget.totals,
    })
    checkpoint(runDir, manifest, log)
    manifest = saveManifest(runDir, manifest)
    writeResults(runDir, manifest)
    return { runDir, manifest, reviewSet, selection }
  } finally {
    release()
  }
}

// ---------------------------------------------------------------------------
// merge
// ---------------------------------------------------------------------------

export interface MergeResult {
  runDir: string
  manifest: RunManifest
  delta: PlanDelta
  approvalRequest: ApprovalRequest | null
}

export function mergeRun(runDirInput: string, raw: { select: string[]; runsRoot?: string }, options: { throwOnBlocked?: boolean } = {}): MergeResult {
  const { runDir, manifest: opened } = openRun(runDirInput, raw.runsRoot ? { runsRoot: raw.runsRoot } : {})
  const release = acquireRunLock(runDir)
  try {
    let manifest = opened
    const context = requireFrozenContext(runDir, manifest)
    const planText = readTextFile(path.join(runDir, context.plan.basePlanFile))
    const { candidateSet } = readVerifiedCandidateSet(runDir, manifest, context)
    if (!fs.existsSync(path.join(runDir, 'reviews.json')) || !fs.existsSync(path.join(runDir, 'selection.json'))) {
      throw new ConflictError('REVIEW_OR_SELECTION_MISSING', 'review and portfolio selection must be completed before merging')
    }
    const reviewSet = ReviewSetSchema.parse(readRunArtifact<unknown>(runDir, 'reviews.json'))
    const revCheck = verifyReviewSet(reviewSet, context, candidateSet)
    if (!revCheck.ok) throw new ValidationError('review set failed verification', revCheck.problems, 'REVIEW_SET_TAMPERED')
    if (manifest.reviewSetHash !== reviewSet.artifactHash) throw new ConflictError('REVIEW_SET_STALE', 'manifest reviewSetHash does not match reviews.json')
    if (reviewSet.status !== 'complete') throw new ConflictError('REVIEW_INCOMPLETE', 'cannot merge with a partial review set')
    const selection = SelectionSchema.parse(readRunArtifact<unknown>(runDir, 'selection.json'))
    const selCheck = verifySelection(selection, candidateSet, reviewSet)
    if (!selCheck.ok) throw new ValidationError('selection failed verification', selCheck.problems, 'SELECTION_TAMPERED')
    if (manifest.selectionHash !== selection.selectionHash) throw new ConflictError('SELECTION_STALE', 'manifest selectionHash does not match selection.json')
    if (selection.contextHash !== context.contextHash) throw new ConflictError('SELECTION_STALE', 'selection belongs to a different context')

    const delta = mergePlan({ runId: manifest.runId, context, planText, candidateSet, reviewSet, selection, humanSelectedIds: raw.select })
    const verified = verifyDeltaArtifact(delta, planText)
    if (!verified.ok) throw new ValidationError('generated delta failed self-verification', verified.problems, 'DELTA_INVALID')
    manifest = writeArtifact(runDir, manifest, { key: 'delta', file: 'plan.delta.json', artifactType: delta.artifactType, artifact: delta, artifactHash: delta.artifactHash })
    manifest.deltaHash = delta.deltaHash
    manifest.previewHash = delta.previewHash

    if (delta.status === 'ready') {
      manifest = writeTextArtifact(runDir, manifest, 'proposedPlan', 'plan.proposed.md', composeProposed(planText, delta.appendix), 'ProposedPlan')
      manifest = writeTextArtifact(runDir, manifest, 'diff', 'plan.diff', delta.renderedDiff, 'PlanDiff')
      const approvalRequest = buildApprovalRequest(delta)
      manifest = writeArtifact(runDir, manifest, { key: 'approvalRequest', file: 'approval-request.json', artifactType: approvalRequest.artifactType, artifact: approvalRequest, artifactHash: approvalRequest.artifactHash })
      manifest.approvalRequestId = approvalRequest.approvalRequestId
      manifest.deltaStatus = 'ready'
      manifest.status = 'delta_ready'
      setStage(manifest, 'merge', 'completed', `${delta.humanSelectedCandidateIds.join(', ')} → ${delta.sections.length} section(s); previewHash ${delta.previewHash.slice(0, 12)}…`)
      const log = audit(runDir, manifest, 'delta_ready', { deltaHash: delta.deltaHash, previewHash: delta.previewHash, selected: delta.humanSelectedCandidateIds, approvalRequestId: approvalRequest.approvalRequestId })
      checkpoint(runDir, manifest, log)
      manifest = saveManifest(runDir, manifest)
      writeResults(runDir, manifest)
      return { runDir, manifest, delta, approvalRequest }
    }

    // Blocked delta: never leave a stale approval request next to it.
    invalidateActiveArtifacts(runDir, manifest, ['approvalRequest', 'proposedPlan', 'diff'])
    manifest.approvalRequestId = null
    manifest.deltaStatus = 'blocked'
    manifest.status = 'blocked'
    setStage(manifest, 'merge', 'blocked', delta.conflicts.map((c) => `${c.code}: ${c.description}`).join(' | '))
    const log = audit(runDir, manifest, 'delta_blocked', { deltaHash: delta.deltaHash, conflicts: delta.conflicts })
    checkpoint(runDir, manifest, log)
    manifest = saveManifest(runDir, manifest)
    writeResults(runDir, manifest)
    if (options.throwOnBlocked !== false) {
      throw new ConflictError('MERGE_BLOCKED', `PlanDelta blocked: ${delta.conflicts.map((c) => `${c.code}: ${c.description}`).join('; ')}`, { deltaHash: delta.deltaHash, conflicts: delta.conflicts })
    }
    return { runDir, manifest, delta, approvalRequest: null }
  } finally {
    release()
  }
}

function composeProposed(basePlan: string, appendix: string): string {
  if (appendix === '') return basePlan
  if (basePlan === '') return appendix
  const separator = basePlan.endsWith('\n\n') ? '' : basePlan.endsWith('\n') ? '\n' : '\n\n'
  return `${basePlan}${separator}${appendix}`
}

// ---------------------------------------------------------------------------
// feedback
// ---------------------------------------------------------------------------

export interface RecordFeedbackOptions {
  input: unknown
  channel?: 'cli' | 'host-human' | 'manual'
  runsRoot?: string
}

export function recordFeedbackRun(runDirInput: string, options: RecordFeedbackOptions): { runDir: string; manifest: RunManifest; record: FeedbackRecord; records: FeedbackRecord[] } {
  const { runDir, manifest: opened } = openRun(runDirInput, options.runsRoot ? { runsRoot: options.runsRoot } : {})
  const release = acquireRunLock(runDir)
  try {
    let manifest = opened
    const context = requireFrozenContext(runDir, manifest)
    const parsedInput = FeedbackInputSchema.parse(options.input)
    const candidateSet = fs.existsSync(path.join(runDir, 'candidates.json')) ? CandidateSetSchema.parse(readRunArtifact<unknown>(runDir, 'candidates.json')) : undefined
    let reviewSet: ReviewSet | undefined
    if (parsedInput.reviewId && fs.existsSync(path.join(runDir, 'reviews.json'))) {
      reviewSet = ReviewSetSchema.parse(readRunArtifact<unknown>(runDir, 'reviews.json'))
      if (!reviewSet.reviews.some((r) => r.reviewId === parsedInput.reviewId)) throw new ValidationError(`feedback references unknown reviewId: ${parsedInput.reviewId}`, undefined, 'FEEDBACK_UNKNOWN_REVIEW')
    }
    const record = createFeedbackRecord({
      ...parsedInput, runId: manifest.runId, contextHash: context.contextHash,
      channel: options.channel ?? 'cli',
      ...(candidateSet ? { candidateSet } : {}), context,
    })
    appendFeedbackRecord(runDir, record)
    const records = loadFeedbackRecords(runDir).filter((r) => r.contextHash === context.contextHash)
    const batch = buildFeedbackBatch(records, manifest.runId, context.contextHash)
    manifest.feedbackCount = records.length
    manifest.feedbackHash = batch.feedbackHash
    setStage(manifest, 'feedback', 'completed', `${records.length} human-recorded item(s); latest ${record.feedbackId} (${record.status})`)
    const log = audit(runDir, manifest, 'feedback_recorded', { feedbackId: record.feedbackId, candidateId: record.candidateId, assumptionId: record.assumptionId, status: record.status, recordedBy: record.recordedBy, promotesToFact: false })
    checkpoint(runDir, manifest, log)
    manifest = saveManifest(runDir, manifest)
    writeResults(runDir, manifest)
    return { runDir, manifest, record, records }
  } finally {
    release()
  }
}

// ---------------------------------------------------------------------------
// status / export
// ---------------------------------------------------------------------------

export interface RunStatusView {
  runId: string
  name: string
  status: RunManifest['status']
  runDir: string
  contextStatus: RunManifest['contextStatus']
  candidateSetStatus: RunManifest['candidateSetStatus']
  reviewStatus: RunManifest['reviewStatus']
  deltaStatus: RunManifest['deltaStatus']
  counts: { candidates: number; accepted: number; reviews: number; recommendations: number; feedback: number }
  stages: RunManifest['stages']
  budget: RunManifest['budget']
  provider: RunManifest['provider']
  audit: { ok: boolean; problems: string[] }
  nextActions: string[]
  integrity: { ok: boolean; problems: string[] }
}

export function getRunStatus(runDirInput: string, options: { runsRoot?: string } = {}): RunStatusView {
  const { runDir, manifest } = openRun(runDirInput, options.runsRoot ? { runsRoot: options.runsRoot } : {})
  const integrity: string[] = []
  let candidateSet: CandidateSet | null = null
  let reviewSet: ReviewSet | null = null
  let selection: Selection | null = null
  let context: ContextSnapshot | null = null
  try {
    if (fs.existsSync(path.join(runDir, 'context.json'))) {
      context = ContextSnapshotSchema.parse(readRunArtifact<unknown>(runDir, 'context.json'))
      const v = verifyContextSnapshot(context)
      if (!v.ok) integrity.push(...v.problems.map((p) => `context: ${p}`))
      if (manifest.contextHash !== context.contextHash) integrity.push('context hash differs from manifest')
    }
    if (fs.existsSync(path.join(runDir, 'candidates.json'))) {
      candidateSet = CandidateSetSchema.parse(readRunArtifact<unknown>(runDir, 'candidates.json'))
      const v = verifyCandidateSet(candidateSet, context ?? undefined)
      if (!v.ok) integrity.push(...v.problems.map((p) => `candidates: ${p}`))
      if (manifest.candidateSetHash !== candidateSet.artifactHash) integrity.push('candidate set hash differs from manifest')
    }
    if (fs.existsSync(path.join(runDir, 'reviews.json'))) {
      reviewSet = ReviewSetSchema.parse(readRunArtifact<unknown>(runDir, 'reviews.json'))
      const v = verifyReviewSet(reviewSet, context ?? undefined, candidateSet ?? undefined)
      if (!v.ok) integrity.push(...v.problems.map((p) => `reviews: ${p}`))
      if (manifest.reviewSetHash !== reviewSet.artifactHash) integrity.push('review set hash differs from manifest')
    }
    if (fs.existsSync(path.join(runDir, 'selection.json'))) {
      selection = SelectionSchema.parse(readRunArtifact<unknown>(runDir, 'selection.json'))
      const v = verifySelection(selection, candidateSet ?? undefined, reviewSet ?? undefined)
      if (!v.ok) integrity.push(...v.problems.map((p) => `selection: ${p}`))
      if (manifest.selectionHash !== selection.selectionHash) integrity.push('selection hash differs from manifest')
    }
    if (fs.existsSync(path.join(runDir, 'plan.delta.json'))) {
      const delta = PlanDeltaSchema.parse(readRunArtifact<unknown>(runDir, 'plan.delta.json'))
      if (manifest.deltaStatus === 'ready' && fs.existsSync(path.join(runDir, 'plan.base.md'))) {
        const v = verifyDeltaArtifact(delta, fs.readFileSync(path.join(runDir, 'plan.base.md'), 'utf8'))
        if (!v.ok) integrity.push(...v.problems.map((p) => `delta: ${p}`))
      }
      if (manifest.deltaHash !== delta.deltaHash) integrity.push('delta hash differs from manifest')
    }
    if (fs.existsSync(path.join(runDir, 'approval-request.json'))) {
      const req = ApprovalRequestSchema.parse(readRunArtifact<unknown>(runDir, 'approval-request.json'))
      if (manifest.approvalRequestId !== req.approvalRequestId) integrity.push('approval request id differs from manifest')
    }
  } catch (error) {
    integrity.push(`artifact check failed: ${(error as Error).message}`)
  }
  const cp = readAuditCheckpoint(path.join(runDir, 'audit.checkpoint.json'))
  const auditCheck = verifyAuditLog(path.join(runDir, 'events.jsonl'), cp ?? undefined)
  const nextActions: string[] = []
  if (manifest.contextStatus === 'draft') nextActions.push('由人工执行 confirm-context 确认并冻结上下文')
  else if (manifest.contextStatus === 'missing') nextActions.push('执行 context 创建待确认上下文')
  if (manifest.contextStatus === 'frozen' && manifest.candidateSetStatus === 'missing') nextActions.push('执行 explore（模型发散与归一化）')
  if (manifest.candidateSetStatus === 'complete' && manifest.reviewStatus === 'missing') nextActions.push('执行 review（独立评审与组合选择）')
  if (manifest.candidateSetStatus === 'incomplete') nextActions.push('候选不足：标记为 incomplete；可检查失败策略后重试或新建运行')
  if (manifest.reviewStatus === 'complete' && manifest.deltaStatus === 'missing') nextActions.push('人工选择候选后执行 merge（只生成建议计划与 Diff，不写入正式计划）')
  if (manifest.deltaStatus === 'ready') nextActions.push('由人在独立环境审阅 plan.proposed.md 与 plan.diff；本工具不提供自动应用能力')
  if (manifest.deltaStatus === 'blocked') nextActions.push('增量被阻断：处理冲突后重新运行相关阶段')
  if (manifest.feedbackCount === 0 && manifest.reviewStatus === 'complete') nextActions.push('完成人工验证后可执行 feedback 记录结果，并用 review --with-feedback 重新评审')
  return {
    runId: manifest.runId, name: manifest.name, status: manifest.status, runDir,
    contextStatus: manifest.contextStatus, candidateSetStatus: manifest.candidateSetStatus, reviewStatus: manifest.reviewStatus, deltaStatus: manifest.deltaStatus,
    counts: {
      candidates: candidateSet?.counts.raw ?? 0, accepted: candidateSet?.candidates.length ?? 0, reviews: reviewSet?.reviews.length ?? 0,
      recommendations: selection?.recommendations.length ?? 0, feedback: manifest.feedbackCount,
    },
    stages: manifest.stages, budget: manifest.budget, provider: manifest.provider,
    audit: { ok: auditCheck.ok, problems: auditCheck.problems },
    nextActions,
    integrity: { ok: integrity.length === 0, problems: integrity },
  }
}

/** Redacted diagnostic export (P1): manifest, artifacts, audit chain; no credentials are ever persisted in a run. */
export function exportRunDiagnostics(runDirInput: string, options: { runsRoot?: string } = {}): Record<string, unknown> {
  const { runDir, manifest } = openRun(runDirInput, options.runsRoot ? { runsRoot: options.runsRoot } : {})
  const artifacts: Record<string, unknown> = {}
  for (const entry of manifest.artifacts) {
    const file = path.join(runDir, entry.file)
    if (!fs.existsSync(file)) continue
    try {
      artifacts[entry.key] = entry.file.endsWith('.json') ? JSON.parse(fs.readFileSync(file, 'utf8')) : fs.readFileSync(file, 'utf8')
    } catch {
      artifacts[entry.key] = '<unreadable artifact>'
    }
  }
  const auditLog = fs.existsSync(path.join(runDir, 'events.jsonl'))
    ? fs.readFileSync(path.join(runDir, 'events.jsonl'), 'utf8').split(/\r?\n/).filter((l) => l.trim() !== '').map((l) => JSON.parse(l) as unknown)
    : []
  const feedback = fs.existsSync(path.join(runDir, 'feedback.jsonl'))
    ? fs.readFileSync(path.join(runDir, 'feedback.jsonl'), 'utf8').split(/\r?\n/).filter((l) => l.trim() !== '').map((l) => JSON.parse(l) as unknown)
    : []
  const status = getRunStatus(runDir, options.runsRoot ? { runsRoot: options.runsRoot } : {})
  const exported = {
    exportFormat: 'plan-divergence-run-export/v1',
    exportedAt: nowIso(),
    manifest,
    status,
    artifacts,
    feedback,
    audit: auditLog,
  }
  assertTextWithinLimit(JSON.stringify(exported), 'diagnostics export', resolveResourceLimits().maxExportBytes, 'EXPORT_TOO_LARGE')
  return exported
}

export { bootstrapRunsRoot, ensureDir, readJsonFile, nowIso, NotFoundError, IncompleteError, ProviderError, zodVersionInfo }

function bootstrapRunsRoot(root: string): string {
  const resolved = path.resolve(root)
  ensureDir(resolved)
  return resolved
}

const zodVersionInfo = { major: 4 as const }

export type { LLMClient }
export { resolveInsideRoot }
