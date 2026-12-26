import type { BudgetManager } from '../../orchestration/budget.js'
import type { LLMClient } from '../../gateway/types.js'
import type { PromptContextData } from '../../gateway/mock.js'
import { parseModelJson } from '../../gateway/factory.js'
import { REVIEW_PROMPT, renderTemplate, serializePromptData } from '../../prompts/index.js'
import { DIMENSION_KEYS, ReviewDraftSchema, ReviewSetSchema, RUBRIC_VERSION, type Review, type ReviewDraft, type ReviewSet } from '../contracts/review.js'
import type { Candidate, CandidateSet } from '../contracts/candidate.js'
import type { ContextSnapshot } from '../contracts/context.js'
import type { FeedbackRecord } from '../contracts/feedback.js'
import { SCHEMA_VERSION, issueSummary } from '../contracts/primitives.js'
import { canonicalize, hashArtifact, sha256Hex } from '../shared/canonical.js'
import { newId, nowIso } from '../shared/ids.js'
import { ProviderError, ValidationError } from '../shared/errors.js'
import { enforceReviewPolicy } from './rubric.js'

/** Deterministic PRNG (mulberry32) seeded from an arbitrary seed value. */
export function seededRandom(seed: number | string): () => number {
  const h = sha256Hex(String(seed))
  let a = parseInt(h.slice(0, 8), 16) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher–Yates shuffle using a recorded seed; returns a new array. */
export function seededShuffle<T>(items: readonly T[], seed: number | string): T[] {
  const out = [...items]
  const rand = seededRandom(seed)
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = out[i] as T
    out[i] = out[j] as T
    out[j] = tmp
  }
  return out
}

export interface RunReviewOptions {
  runId: string
  context: ContextSnapshot
  candidateSet: CandidateSet
  promptData: PromptContextData
  client: LLMClient
  model: string
  budget: BudgetManager
  seed: number | string
  feedback?: FeedbackRecord[]
  previousReviewSet?: ReviewSet | null
  /**
   * When provided, only these candidate IDs are re-reviewed (with their
   * feedback). Requires a verified, complete previousReviewSet for the same
   * context and candidate set; unaffected reviews are carried forward.
   */
  affectedCandidateIds?: string[]
  signal?: AbortSignal
}

/** Only the public fields a reviewer may see; strategyId and generator provenance are withheld to reduce bias. */
export function reviewerCandidateView(candidate: Candidate): Record<string, unknown> {
  return {
    candidateId: candidate.candidateId,
    title: candidate.title,
    mechanism: candidate.mechanism,
    rationale: candidate.rationale,
    claims: candidate.claims.map((c) => ({ kind: c.kind, text: c.text, factRefs: c.factRefs, assumptionRefs: c.assumptionRefs, evidenceRefs: c.evidenceRefs, ...(c.conditions ? { conditions: c.conditions } : {}) })),
    factRefs: candidate.factRefs,
    constraintRefs: candidate.constraintRefs,
    assumptions: candidate.assumptions,
    firstExperiment: candidate.firstExperiment,
    expectedEvidence: candidate.expectedEvidence,
    passCriteria: candidate.passCriteria,
    stopSignal: candidate.stopSignal,
    expectedBenefit: candidate.expectedBenefit,
    tradeoffs: candidate.tradeoffs,
    riskNotes: candidate.riskNotes,
  }
}

export function feedbackHashOf(feedback: readonly FeedbackRecord[]): string | null {
  if (feedback.length === 0) return null
  const sorted = [...feedback].sort((a, b) => a.feedbackId.localeCompare(b.feedbackId))
  return sha256Hex(`pd-feedback/v1\n${canonicalize(sorted)}`)
}

export function verifyReviewSet(set: ReviewSet, context?: ContextSnapshot, candidateSet?: CandidateSet): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  const expected = hashArtifact({ ...(set as unknown as Record<string, unknown>), artifactHash: undefined })
  if (expected !== set.artifactHash) problems.push('artifactHash mismatch')
  if (context && set.contextHash !== context.contextHash) problems.push('reviewSet contextHash does not match the frozen context')
  if (candidateSet && set.candidateSetHash !== candidateSet.artifactHash) problems.push('reviewSet candidateSetHash does not match the candidate set')
  const ids = new Set(set.reviews.map((r) => r.candidateId))
  if (ids.size !== set.reviews.length) problems.push('duplicate reviews for the same candidate')
  for (const r of set.reviews) {
    if (r.contextHash !== set.contextHash) problems.push(`review ${r.reviewId} contextHash mismatch`)
    if (r.rubricVersion !== set.rubricVersion) problems.push(`review ${r.reviewId} rubricVersion mismatch`)
  }
  if (set.reviewMode === 'affected_only') {
    if (!set.previousReviewSetHash) problems.push('affected_only review set has no previousReviewSetHash')
    if (!set.reReviewedCandidateIds || set.reReviewedCandidateIds.length === 0) problems.push('affected_only review set must list reReviewedCandidateIds')
    if (set.reReviewedCandidateIds && new Set(set.reReviewedCandidateIds).size !== set.reReviewedCandidateIds.length) problems.push('duplicate reReviewedCandidateIds')
    if (set.reReviewedCandidateIds && set.reviewOrder.length !== set.reReviewedCandidateIds.length) problems.push('reviewOrder and reReviewedCandidateIds differ in length')
    if (set.reReviewedCandidateIds && [...set.reviewOrder].sort().join(',') !== [...set.reReviewedCandidateIds].sort().join(',')) problems.push('reviewOrder and reReviewedCandidateIds do not match')
  }
  if ((set.reviewMode === 'full' || set.reviewMode === undefined) && set.reReviewedCandidateIds) {
    if ([...set.reviewOrder].sort().join(',') !== [...set.reReviewedCandidateIds].sort().join(',')) problems.push('full review reReviewedCandidateIds do not match reviewOrder')
  }
  if (set.status === 'complete' && set.missingCandidateIds.length > 0) problems.push('complete review set lists missingCandidateIds')
  if (candidateSet) {
    const known = new Map(candidateSet.candidates.map((c) => [c.candidateId, c]))
    for (const r of set.reviews) if (!known.has(r.candidateId)) problems.push(`review references unknown candidate ${r.candidateId}`)
    for (const id of set.missingCandidateIds) if (!known.has(id)) problems.push(`missingCandidateIds references unknown candidate ${id}`)
    if (set.missingCandidateIds.length !== new Set(set.missingCandidateIds).size) problems.push('duplicate missingCandidateIds')
    if (set.reviews.length + set.missingCandidateIds.length !== candidateSet.candidates.length) problems.push('reviews and missingCandidateIds do not cover every candidate exactly once')
    for (const c of candidateSet.candidates) {
      const reviewed = ids.has(c.candidateId)
      const missing = set.missingCandidateIds.includes(c.candidateId)
      if (!reviewed && !missing) problems.push(`candidate ${c.candidateId} is neither reviewed nor listed as missing`)
      if (reviewed && missing) problems.push(`candidate ${c.candidateId} is both reviewed and listed as missing`)
    }
    if (set.reviewMode === 'full' || set.reviewMode === undefined) {
      const ordered = [...set.reviewOrder].sort().join(',')
      const expected = candidateSet.candidates.map((c) => c.candidateId).sort().join(',')
      if (ordered !== expected) problems.push('full review order does not cover every candidate exactly once')
    }
    if (set.reReviewedCandidateIds) {
      for (const id of set.reReviewedCandidateIds) if (!known.has(id)) problems.push(`reReviewedCandidateIds references unknown candidate ${id}`)
    }
  }
  return { ok: problems.length === 0, problems }
}

/**
 * Independent review: a separate model request over the accepted candidates in
 * seeded shuffled order, with the frozen rubric and optional human-recorded
 * feedback. Output is strictly validated and passed through the deterministic
 * admission policy; reviewer self-reported totals are ignored (recomputed).
 */
export async function runReview(options: RunReviewOptions): Promise<ReviewSet> {
  const { context, candidateSet, client, budget, promptData, runId } = options
  if (context.status !== 'frozen') throw new ValidationError('review requires a frozen context', undefined, 'CONTEXT_NOT_CONFIRMED')
  if (candidateSet.contextHash !== context.contextHash) throw new ValidationError('candidate set belongs to a different context', undefined, 'CONTEXT_HASH_MISMATCH')
  if (candidateSet.status !== 'complete') throw new ValidationError('candidate set is incomplete and cannot enter review', undefined, 'CANDIDATES_INCOMPLETE')
  const prev = options.previousReviewSet ?? null
  const affectedRequested = options.affectedCandidateIds !== undefined
  let affectedSet: Set<string> | null = null
  if (affectedRequested) {
    if (!prev) throw new ValidationError('affected-only re-review requires a previous complete ReviewSet', undefined, 'PREVIOUS_REVIEW_UNAVAILABLE')
    if (prev.contextHash !== context.contextHash || prev.candidateSetHash !== candidateSet.artifactHash || prev.rubricVersion !== RUBRIC_VERSION) {
      throw new ValidationError('previous ReviewSet does not belong to this context/candidate set/rubric and cannot be carried forward', undefined, 'PREVIOUS_REVIEW_UNAVAILABLE')
    }
    const prevCheck = verifyReviewSet(prev, context, candidateSet)
    if (!prevCheck.ok) throw new ValidationError('previous ReviewSet failed integrity verification', prevCheck.problems, 'PREVIOUS_REVIEW_UNAVAILABLE')
    if (prev.status !== 'complete') throw new ValidationError('previous ReviewSet is partial; a complete baseline is required for affected-only re-review', undefined, 'PREVIOUS_REVIEW_UNAVAILABLE')
    const requested = options.affectedCandidateIds ?? []
    const known = new Set(candidateSet.candidates.map((c) => c.candidateId))
    if (requested.length === 0 || new Set(requested).size !== requested.length || requested.some((id) => !known.has(id))) {
      throw new ValidationError('affectedCandidateIds must be a non-empty list of unique known candidate IDs', { affectedCandidateIds: requested }, 'INVALID_AFFECTED_CANDIDATES')
    }
    affectedSet = new Set(requested)
  }
  const feedback = (options.feedback ?? []).filter((f) => candidateSet.candidates.some((c) => c.candidateId === f.candidateId) && (!affectedSet || affectedSet.has(f.candidateId)))
  const candidatesToReview = affectedSet ? candidateSet.candidates.filter((c) => affectedSet.has(c.candidateId)) : candidateSet.candidates
  const shuffled = seededShuffle(candidatesToReview, options.seed)
  const reviewOrder = shuffled.map((c) => c.candidateId)
  const feedbackPayload = feedback.map((f) => ({
    feedbackId: f.feedbackId, candidateId: f.candidateId, assumptionId: f.assumptionId, status: f.status,
    verificationAction: f.verificationAction, actualResult: f.actualResult, evidenceRefs: f.evidenceRefs, recordedBy: f.recordedBy, recordedAt: f.recordedAt,
  }))
  const realPromptData = {
    context: promptData,
    candidates: shuffled.map(reviewerCandidateView),
    feedback: feedbackPayload,
  }
  const user = renderTemplate(REVIEW_PROMPT.userTemplate, { DATA: serializePromptData(realPromptData) })
  const maxOutputTokens = Math.min(budget.policy.maxOutputTokensPerRequest, client.capabilities.maxOutputTokens)
  const request = {
    requestId: newId('req'), runId, task: 'review', model: options.model,
    promptId: REVIEW_PROMPT.id, promptVersion: REVIEW_PROMPT.version, promptHash: REVIEW_PROMPT.hash,
    system: REVIEW_PROMPT.system, user, maxOutputTokens, timeoutMs: budget.policy.requestTimeoutMs,
    ...(client.capabilities.supportsTemperature ? { temperature: 0.1 } : {}),
    ...(client.capabilities.supportsSeed ? { seed: options.seed } : {}),
    json: true,
    metadata: {
      kind: 'review', context: promptData,
      candidates: shuffled.map((c) => ({ ...c })),
      feedback: feedbackPayload,
    },
  }
  const { response } = await budget.callModel(client, request, { signal: options.signal })
  if (response.status !== 'ok' || response.rawText === null) {
    throw new ProviderError(
      response.status === 'timeout' ? 'REVIEW_TIMEOUT' : response.status === 'cancelled' ? 'REVIEW_CANCELLED' : 'REVIEW_CALL_FAILED',
      `independent review call ${response.status}: ${response.error?.message ?? 'no output'}`,
      { attempts: response.error?.code, retryable: response.error?.retryable ?? false },
    )
  }
  const parsed = parseModelJson(response.rawText, 'review output')
  if (!parsed.ok) {
    throw new ProviderError('REVIEW_OUTPUT_INVALID', parsed.error, { retryable: false })
  }
  const envelope = parsed.value as { reviews?: unknown } | null
  if (!envelope || typeof envelope !== 'object' || !Array.isArray(envelope.reviews)) {
    throw new ProviderError('REVIEW_OUTPUT_INVALID', 'review output must be a JSON object with a "reviews" array')
  }

  const knownEvidence = new Set<string>([
    ...context.facts.map((f) => f.factId),
    ...context.hardConstraints.map((c) => c.constraintId),
    ...context.softConstraints.map((c) => c.constraintId),
    ...context.assumptions.map((a) => a.assumptionId),
    ...context.unknowns.map((u) => u.unknownId),
    ...context.sources.map((s) => s.sourceId),
    ...feedback.map((f) => f.feedbackId),
  ])
  const candidateById = new Map(candidatesToReview.map((c) => [c.candidateId, c]))
  const parsedReviews = new Map<string, { draft?: ReviewDraft; problems?: string[] }>()
  for (const raw of envelope.reviews) {
    const id = raw && typeof raw === 'object' && typeof (raw as { candidateId?: unknown }).candidateId === 'string' ? (raw as { candidateId: string }).candidateId : null
    if (!id || !candidateById.has(id)) continue
    if (parsedReviews.has(id)) continue
    const result = ReviewDraftSchema.safeParse(raw)
    if (!result.success) {
      parsedReviews.set(id, { problems: issueSummary(result.error) })
      continue
    }
    const draft = result.data
    const unknownEvidence = new Set<string>()
    for (const key of DIMENSION_KEYS) {
      for (const ref of draft.scores[key].evidenceRefs) if (!knownEvidence.has(ref)) unknownEvidence.add(ref)
    }
    for (const ref of draft.evidenceRefs) if (!knownEvidence.has(ref)) unknownEvidence.add(ref)
    parsedReviews.set(id, { draft, ...(unknownEvidence.size > 0 ? { problems: [...unknownEvidence].map((r) => `unknown evidenceRef: ${r}`) } : {}) })
  }

  const reviews: Review[] = []
  const missing: string[] = []
  for (const candidate of shuffled) {
    const entry = parsedReviews.get(candidate.candidateId)
    if (!entry || !entry.draft) {
      missing.push(candidate.candidateId)
      continue
    }
    const draft = entry.draft
    // Filter evidence references to IDs that exist in the frozen context or feedback; record dropped ones.
    const preAdjustments: string[] = []
    const filterRefs = (refs: string[], label: string): string[] => {
      const kept = refs.filter((r) => knownEvidence.has(r))
      const dropped = refs.filter((r) => !knownEvidence.has(r))
      if (dropped.length > 0) preAdjustments.push(`${label} 引用了不存在的证据 ID，已移除：${[...new Set(dropped)].join(', ')}`)
      return [...new Set(kept)]
    }
    const evidenceRefs = filterRefs(draft.evidenceRefs, 'evidenceRefs')
    for (const key of DIMENSION_KEYS) {
      draft.scores[key].evidenceRefs = filterRefs(draft.scores[key].evidenceRefs, `scores.${key}.evidenceRefs`)
    }
    const adjusted = enforceReviewPolicy(draft, context, candidate)
    const review: Review = {
      reviewId: newId('rev'),
      candidateId: candidate.candidateId,
      contextHash: context.contextHash,
      rubricVersion: RUBRIC_VERSION,
      scores: draft.scores,
      weightedScore: adjusted.weightedScore,
      verdict: adjusted.verdict,
      rationale: adjusted.rationale,
      evidenceRefs,
      unsupportedClaims: adjusted.unsupportedClaims,
      verificationItems: adjusted.verificationItems,
      blockingIssues: adjusted.blockingIssues,
      hardConstraintViolations: adjusted.hardConstraintViolations,
      uncertainties: draft.uncertainties,
      policyAdjustments: [...preAdjustments, ...adjusted.policyAdjustments],
    }
    reviews.push(review)
  }

  let allReviews = reviews
  if (affectedSet && prev) {
    const newById = new Map(reviews.map((r) => [r.candidateId, r]))
    const prevById = new Map(prev.reviews.map((r) => [r.candidateId, r]))
    const ordered: Review[] = []
    for (const candidate of candidateSet.candidates) {
      const fresh = newById.get(candidate.candidateId)
      if (fresh) { ordered.push(fresh); continue }
      if (affectedSet.has(candidate.candidateId)) continue
      const old = prevById.get(candidate.candidateId)
      if (old) ordered.push(old)
    }
    allReviews = ordered
  }
  const status: ReviewSet['status'] = missing.length === 0 ? 'complete' : 'partial'
  const base: Omit<ReviewSet, 'artifactHash'> = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'ReviewSet',
    artifactId: newId('rset'),
    runId,
    contextHash: context.contextHash,
    candidateSetHash: candidateSet.artifactHash,
    createdAt: nowIso(),
    version: prev ? prev.version + 1 : 1,
    status,
    rubricVersion: RUBRIC_VERSION,
    reviews: allReviews,
    missingCandidateIds: missing,
    reviewMode: affectedSet ? 'affected_only' : 'full',
    reReviewedCandidateIds: reviewOrder,
    reviewOrder,
    reviewOrderSeed: options.seed,
    provenance: {
      provider: client.provider,
      model: response.model || options.model,
      promptId: REVIEW_PROMPT.id,
      promptVersion: REVIEW_PROMPT.version,
      promptHash: REVIEW_PROMPT.hash,
    },
    previousReviewSetHash: prev ? prev.artifactHash : null,
    feedbackIds: feedback.map((f) => f.feedbackId),
    feedbackHash: feedbackHashOf(feedback),
    upstream: [
      { artifactId: context.artifactId, artifactType: context.artifactType, artifactHash: context.artifactHash },
      { artifactId: candidateSet.artifactId, artifactType: candidateSet.artifactType, artifactHash: candidateSet.artifactHash },
      ...(prev ? [{ artifactId: prev.artifactId, artifactType: prev.artifactType, artifactHash: prev.artifactHash }] : []),
    ],
  }
  const artifact: ReviewSet = { ...base, artifactHash: hashArtifact(base as unknown as Record<string, unknown>) }
  return ReviewSetSchema.parse(artifact)
}
