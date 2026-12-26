import path from 'node:path'
import { PlanDeltaSchema, ApprovalRequestSchema, type ApprovalRequest, type DeltaConflict, type DeltaSection, type DeltaSource, type PlanDelta, type PlanDeltaClaim, type PlanDeltaCore, type VerificationTask } from '../contracts/delta.js'
import type { Candidate, CandidateSet } from '../contracts/candidate.js'
import type { ContextSnapshot } from '../contracts/context.js'
import type { Review, ReviewSet } from '../contracts/review.js'
import type { Selection } from '../contracts/selection.js'
import { SCHEMA_VERSION } from '../contracts/primitives.js'
import { hashArtifact, hashText, sha256Hex } from '../shared/canonical.js'
import { nowIso } from '../shared/ids.js'
import { ValidationError } from '../shared/errors.js'
import { verifyContextSnapshot } from '../context/service.js'
import { verifyCandidateSet } from '../normalize/service.js'
import { verifyReviewSet } from '../evaluate/service.js'
import { verifySelection } from '../select/service.js'
import { unifiedDiff } from './diff.js'
import { composeProposedPlan, PLAN_BLOCK_BEGIN, PLAN_BLOCK_END, renderAppendix, renderCandidateSection } from './renderer.js'

export interface MergeOptions {
  runId: string
  context: ContextSnapshot
  planText: string
  candidateSet: CandidateSet
  reviewSet: ReviewSet
  selection: Selection
  /** Candidate IDs explicitly chosen by the human. */
  humanSelectedIds: string[]
}

const MERGER_PROVENANCE = {
  merger: 'PlanDivergence deterministic merger',
  mergerVersion: '1.0.0',
  note: 'Rendered by program from frozen artifacts. No model call, no write access to the target plan; original plan text is preserved as a prefix.',
} as const

function coreWithoutDerived(delta: PlanDelta): PlanDeltaCore {
  const {
    deltaId: _deltaId, createdAt: _createdAt, appendix: _appendix, proposedPlanFile: _ppf, diffFile: _df, approvalRequestFile: _arf,
    renderedDiff: _diff, previewHash: _ph, deltaHash: _dh, artifactHash: _ah, ...core
  } = delta
  return core
}

function sourceSlot(selection: Selection, candidateId: string): DeltaSource['slot'] {
  return selection.recommendations.find((r) => r.candidateId === candidateId)?.slot ?? 'human_selected'
}

export function composeDeltaArtifact(core: PlanDeltaCore, basePlanText: string): PlanDelta {
  const deltaHash = hashArtifact(core as unknown as Record<string, unknown>)
  const appendix = core.status === 'ready' ? renderAppendix(core.sections) : ''
  const proposedPlan = composeProposedPlan(basePlanText, appendix)
  const previewHash = sha256Hex(proposedPlan)
  const baseName = core.planPath ? path.basename(core.planPath) : 'plan.md'
  const renderedDiff = core.status === 'ready' ? unifiedDiff(basePlanText, proposedPlan, { fileName: baseName }) : ''
  const fullWithoutHash = {
    ...core,
    deltaId: `delta_${deltaHash.slice(0, 16)}`,
    createdAt: nowIso(),
    appendix,
    proposedPlanFile: 'plan.proposed.md' as const,
    diffFile: 'plan.diff' as const,
    approvalRequestFile: 'approval-request.json' as const,
    renderedDiff,
    previewHash,
    deltaHash,
  }
  const artifact: PlanDelta = { ...fullWithoutHash, artifactHash: hashArtifact(fullWithoutHash as unknown as Record<string, unknown>) }
  return PlanDeltaSchema.parse(artifact)
}

export function verifyDeltaArtifact(input: unknown, basePlanText: string): { ok: boolean; problems: string[]; delta?: PlanDelta } {
  const parsed = PlanDeltaSchema.safeParse(input)
  if (!parsed.success) return { ok: false, problems: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || 'root'}: ${i.message}`) }
  const delta = parsed.data
  const problems: string[] = []
  if (hashText(basePlanText) !== delta.planHash) problems.push('base plan text does not match planHash')
  const core = coreWithoutDerived(delta)
  const expectedDeltaHash = hashArtifact(core as unknown as Record<string, unknown>)
  if (expectedDeltaHash !== delta.deltaHash) problems.push('deltaHash does not match delta content')
  if (delta.deltaId !== `delta_${expectedDeltaHash.slice(0, 16)}`) problems.push('deltaId is not derived from deltaHash')
  const expectedAppendix = delta.status === 'ready' ? renderAppendix(delta.sections) : ''
  if (expectedAppendix !== delta.appendix) problems.push('appendix does not match sections')
  const proposed = composeProposedPlan(basePlanText, expectedAppendix)
  if (sha256Hex(proposed) !== delta.previewHash) problems.push('previewHash does not match composed proposed plan')
  const expectedDiff = delta.status === 'ready' ? unifiedDiff(basePlanText, proposed, { fileName: delta.planPath ? path.basename(delta.planPath) : 'plan.md' }) : ''
  if (expectedDiff !== delta.renderedDiff) problems.push('renderedDiff does not match the composed plan')
  if (hashArtifact({ ...(delta as unknown as Record<string, unknown>), artifactHash: undefined }) !== delta.artifactHash) problems.push('artifactHash mismatch')
  if (delta.status === 'ready' && delta.sections.length === 0) problems.push('ready delta has no sections')
  if (delta.status === 'blocked' && (delta.sections.length > 0 || delta.appendix !== '')) problems.push('blocked delta must not carry sections')
  return problems.length === 0 ? { ok: true, problems, delta } : { ok: false, problems, delta }
}

/**
 * Build a typed PlanDelta from human-selected candidates. Conflicts never get
 * silently dropped: a blocked delta carries only conflict details and no
 * sections, and no approval request may be issued for it.
 */
export function mergePlan(options: MergeOptions): PlanDelta {
  const { context, planText, candidateSet, reviewSet, selection, runId } = options
  if (context.status !== 'frozen') throw new ValidationError('merge requires a frozen context', undefined, 'CONTEXT_NOT_CONFIRMED')
  const ctxCheck = verifyContextSnapshot(context)
  if (!ctxCheck.ok) throw new ValidationError('context snapshot failed verification', ctxCheck.problems, 'CONTEXT_INVALID')
  const candCheck = verifyCandidateSet(candidateSet, context)
  if (!candCheck.ok) throw new ValidationError('candidate set failed verification', candCheck.problems, 'CANDIDATE_SET_INVALID')
  const revCheck = verifyReviewSet(reviewSet, context, candidateSet)
  if (!revCheck.ok) throw new ValidationError('review set failed verification', revCheck.problems, 'REVIEW_SET_INVALID')
  const selCheck = verifySelection(selection, candidateSet, reviewSet)
  if (!selCheck.ok) throw new ValidationError('selection failed verification', selCheck.problems, 'SELECTION_INVALID')

  const humanSelectedIds = [...new Set(options.humanSelectedIds.map((s) => s.trim()).filter(Boolean))]
  if (humanSelectedIds.length === 0) throw new ValidationError('at least one candidate must be selected for a PlanDelta', undefined, 'NO_SELECTION')
  if (humanSelectedIds.length > 3) throw new ValidationError('at most 3 candidates may enter one PlanDelta', { selected: humanSelectedIds }, 'TOO_MANY_SELECTIONS')

  const conflicts: DeltaConflict[] = []
  const blockingIssues: string[] = []
  if (selection.contextHash !== context.contextHash) conflicts.push({ code: 'SELECTION_CONTEXT_MISMATCH', description: 'Selection was produced for a different context snapshot; re-run review and selection.' })
  if (selection.reviewSetHash !== reviewSet.artifactHash) conflicts.push({ code: 'SELECTION_STALE', description: 'Selection is stale relative to the current review set; re-run selection before merging.' })
  if (selection.candidateSetHash !== candidateSet.artifactHash) conflicts.push({ code: 'SELECTION_STALE', description: 'Selection is stale relative to the current candidate set.' })
  if (hashText(planText) !== context.plan.planHash) conflicts.push({ code: 'PLAN_CHANGED', description: 'Current plan text no longer matches the frozen planHash; create a new context snapshot and re-run all stages.' })
  const beginCount = planText.split(PLAN_BLOCK_BEGIN).length - 1
  const endCount = planText.split(PLAN_BLOCK_END).length - 1
  if (beginCount !== endCount) conflicts.push({ code: 'PLAN_MARKER_CORRUPT', description: 'Target plan contains an unbalanced PlanDivergence block marker; repair manually before generating a delta.' })

  const candidateById = new Map(candidateSet.candidates.map((c) => [c.candidateId, c]))
  const reviewById = new Map(reviewSet.reviews.map((r) => [r.candidateId, r]))
  const eligible: Array<{ candidate: Candidate; review: Review; source: DeltaSource }> = []
  for (const id of humanSelectedIds) {
    const candidate = candidateById.get(id)
    const review = reviewById.get(id)
    if (!candidate) {
      conflicts.push({ code: 'CANDIDATE_NOT_FOUND', description: `selected candidate ${id} does not exist in the accepted candidate set`, candidateId: id })
      continue
    }
    if (!review) {
      conflicts.push({ code: 'REVIEW_MISSING', description: `selected candidate ${id} has no independent review`, candidateId: id })
      continue
    }
    if (planText.includes(`${PLAN_BLOCK_BEGIN} candidate=${id} `)) {
      conflicts.push({ code: 'ALREADY_PRESENT', description: `target plan already contains a PlanDivergence block for candidate ${id}`, candidateId: id })
      continue
    }
    if (review.contextHash !== context.contextHash) {
      conflicts.push({ code: 'REVIEW_CONTEXT_MISMATCH', description: `review for ${id} belongs to a different context`, candidateId: id })
      continue
    }
    const blocks = review.blockingIssues.filter((b) => b.severity === 'blocking')
    if (review.verdict === 'reject' || blocks.length > 0 || review.hardConstraintViolations.length > 0) {
      conflicts.push({ code: 'CANDIDATE_INELIGIBLE', description: `candidate ${id} is not eligible for a PlanDelta (verdict=${review.verdict}${blocks.length > 0 ? `; ${blocks.map((b) => b.description).join('；')}` : ''}${review.hardConstraintViolations.length > 0 ? `; violates ${review.hardConstraintViolations.join(',')}` : ''})`, candidateId: id })
      continue
    }
    if (review.verdict === 'adopt' && (review.weightedScore === null || review.unsupportedClaims.length > 0)) {
      conflicts.push({ code: 'CANDIDATE_INELIGIBLE', description: `adopt candidate ${id} has incomplete scores or unsupported claims and cannot enter a delta`, candidateId: id })
      continue
    }
    eligible.push({ candidate, review, source: { candidateId: id, reviewId: review.reviewId, verdict: review.verdict, slot: sourceSlot(selection, id), title: candidate.title, mechanismGroup: candidate.normalizationGroup } })
  }
  for (const c of conflicts) blockingIssues.push(`${c.code}: ${c.description}`)
  const ready = conflicts.length === 0 && eligible.length > 0
  const status: PlanDelta['status'] = ready ? 'ready' : 'blocked'

  // A deterministic seed for section identity; the final deltaHash is computed over the core including sections.
  const sections: DeltaSection[] = ready
    ? eligible.map(({ candidate, review, source }) => renderCandidateSection({ deltaHashSeed: 'pending', candidate, review, context, source }))
    : []
  const claims: PlanDeltaClaim[] = ready
    ? eligible.flatMap(({ candidate, review }) => candidate.claims.map((claim) => ({
      ...claim,
      sourceCandidateId: candidate.candidateId,
      reviewId: review.reviewId,
      ...(claim.kind === 'validation' || claim.kind === 'action' ? { verificationStatus: 'pending' as const } : {}),
    })))
    : []
  const verificationTasks: VerificationTask[] = ready
    ? eligible.map(({ candidate, review }) => ({
      taskId: `${candidate.candidateId}.T1`,
      candidateId: candidate.candidateId,
      reviewId: review.reviewId,
      kind: review.verdict === 'experiment' ? 'experiment_only' : 'first_experiment',
      status: review.verdict === 'experiment' ? 'pending_validation' : 'pending_human_approval',
      action: candidate.firstExperiment,
      expectedEvidence: candidate.expectedEvidence,
      passCriteria: candidate.passCriteria,
      stopSignal: candidate.stopSignal,
    }))
    : []

  const core: PlanDeltaCore = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'PlanDelta',
    runId,
    contextHash: context.contextHash,
    selectionHash: selection.selectionHash,
    candidateSetHash: candidateSet.artifactHash,
    reviewSetHash: reviewSet.artifactHash,
    status,
    targetPlanIdentity: context.plan.targetPlanIdentity,
    planPath: context.plan.planPath,
    planHash: context.plan.planHash,
    basePlanFile: 'plan.base.md',
    humanSelectedCandidateIds: humanSelectedIds,
    portfolioCandidateIds: selection.selectedCandidateIds,
    sources: eligible.map((e) => e.source),
    claims,
    sections,
    verificationTasks,
    conflicts,
    blockingIssues,
    provenance: { ...MERGER_PROVENANCE },
    upstream: [
      { artifactId: context.artifactId, artifactType: context.artifactType, artifactHash: context.artifactHash },
      { artifactId: candidateSet.artifactId, artifactType: candidateSet.artifactType, artifactHash: candidateSet.artifactHash },
      { artifactId: reviewSet.artifactId, artifactType: reviewSet.artifactType, artifactHash: reviewSet.artifactHash },
      { artifactId: selection.artifactId, artifactType: selection.artifactType, artifactHash: selection.artifactHash },
    ],
  }
  return composeDeltaArtifact(core, planText)
}

/** Only a ready delta can produce an approval request; the request is not an approval. */
export function buildApprovalRequest(delta: PlanDelta): ApprovalRequest {
  if (delta.status !== 'ready' || delta.sections.length === 0) {
    throw new ValidationError('a blocked or empty PlanDelta cannot produce an approval request', { conflicts: delta.conflicts }, 'DELTA_BLOCKED')
  }
  const warnings: string[] = []
  const experiments = delta.sources.filter((s) => s.verdict === 'experiment')
  if (experiments.length > 0) warnings.push(`包含 experiment 候选（${experiments.map((s) => s.candidateId).join(', ')}）：只能作为待验证事项，不得进入已批准的实际实施任务。`)
  const outsidePortfolio = delta.humanSelectedCandidateIds.filter((id) => !delta.portfolioCandidateIds.includes(id))
  if (outsidePortfolio.length > 0) warnings.push(`人工选择的候选不在自动推荐组合中：${outsidePortfolio.join(', ')}；请重点核查其评审 verdict 与无支持断言。`)
  if (delta.sources.some((s) => s.verdict === 'adopt')) warnings.push('adopt 仅表示评审建议采用，不等于执行授权；必须审阅具体增量与 Diff 后由计划授权人决定。')
  const base: Omit<ApprovalRequest, 'artifactHash'> = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'ApprovalRequest',
    approvalRequestId: `apreq_${delta.deltaHash.slice(0, 20)}`,
    runId: delta.runId,
    createdAt: nowIso(),
    state: 'pending_human_approval',
    targetPlanIdentity: delta.targetPlanIdentity,
    planPath: delta.planPath,
    planHash: delta.planHash,
    contextHash: delta.contextHash,
    selectionHash: delta.selectionHash,
    deltaHash: delta.deltaHash,
    previewHash: delta.previewHash,
    proposedPlanFile: 'plan.proposed.md',
    basePlanFile: 'plan.base.md',
    deltaFile: 'plan.delta.json',
    diffFile: 'plan.diff',
    requiredActorRole: 'plan_owner',
    requestedApprovals: delta.sources.map((s) => `${s.candidateId}《${s.title}》 verdict=${s.verdict} review=${s.reviewId}`),
    warnings,
    instructions: [
      '由真实计划授权人逐项检查 plan.proposed.md、plan.diff、目标计划路径与全部哈希；不要仅凭本文件或对话摘要批准。',
      '生成引擎、普通 CLI 与 DSH 插件工具均没有写入正式计划的权限。本请求只是待审批材料，不是批准。',
      '本机同一系统账号下的终端确认不足以证明操作者一定是人类；无人值守或智能体可触发的路径不得用于正式应用。',
      '宿主无法提供可信人类批准或可靠写入隔离时，请由人工手动合并 plan.proposed.md，不要开放自动应用。',
      '只有独立 trusted-apply 边界收到具有可信 assurance 的人工批准后才可应用；应用前会重新校验全部哈希、目标路径、文件身份与一次性批准状态。',
    ],
  }
  const withHash = { ...base, artifactHash: hashArtifact(base as unknown as Record<string, unknown>) }
  return ApprovalRequestSchema.parse(withHash)
}

export function verifyApprovalRequest(request: ApprovalRequest): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  const expected = hashArtifact({ ...(request as unknown as Record<string, unknown>), artifactHash: undefined })
  if (expected !== request.artifactHash) problems.push('approval request artifactHash mismatch')
  if (request.state !== 'pending_human_approval') problems.push('approval request has an unexpected state')
  return { ok: problems.length === 0, problems }
}

/** Every hash-bound field of an approval request must match the delta it names. */
export function approvalRequestMatchesDelta(request: ApprovalRequest, delta: PlanDelta): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  if (request.deltaHash !== delta.deltaHash) problems.push('deltaHash mismatch')
  if (request.previewHash !== delta.previewHash) problems.push('previewHash mismatch')
  if (request.planHash !== delta.planHash) problems.push('planHash mismatch')
  if (request.contextHash !== delta.contextHash) problems.push('contextHash mismatch')
  if (request.selectionHash !== delta.selectionHash) problems.push('selectionHash mismatch')
  if (request.targetPlanIdentity !== delta.targetPlanIdentity) problems.push('targetPlanIdentity mismatch')
  if (request.planPath !== delta.planPath) problems.push('planPath mismatch')
  if (request.runId !== delta.runId) problems.push('runId mismatch')
  return { ok: problems.length === 0, problems }
}

export { hashArtifact }
