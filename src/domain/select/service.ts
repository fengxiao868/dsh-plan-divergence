import { SelectionSchema, SLOT_LABELS, type Recommendation, type Selection, type SelectionSlot } from '../contracts/selection.js'
import type { Candidate, CandidateSet } from '../contracts/candidate.js'
import type { ContextSnapshot } from '../contracts/context.js'
import type { Review, ReviewSet } from '../contracts/review.js'
import { SCHEMA_VERSION } from '../contracts/primitives.js'
import { hashArtifact } from '../shared/canonical.js'
import { nowIso } from '../shared/ids.js'
import { ValidationError } from '../shared/errors.js'
import { verifyCandidateSet } from '../normalize/service.js'
import { verifyReviewSet } from '../evaluate/service.js'

export interface SelectOptions {
  runId: string
  context: ContextSnapshot
  candidateSet: CandidateSet
  reviewSet: ReviewSet
  previousSelection?: Selection | null
}

export interface SelectionCore {
  contextHash: string
  candidateSetHash: string
  reviewSetHash: string
  recommendations: Recommendation[]
  selectedCandidateIds: string[]
  mechanismGroups: Record<string, string>
  selectionReasons: Array<{ candidateId: string; reason: string }>
  deferred: Array<{ candidateId: string; reason: string }>
  rejected: Array<{ candidateId: string; reason: string }>
  recommendationStatus: Selection['recommendationStatus']
  blockingIssues: string[]
}

function hasBlocking(review: Review): boolean {
  return review.blockingIssues.some((b) => b.severity === 'blocking')
}

function isAdoptEligible(review: Review): boolean {
  return review.verdict === 'adopt'
    && review.weightedScore !== null
    && review.hardConstraintViolations.length === 0
    && review.unsupportedClaims.length === 0
    && !hasBlocking(review)
}

function isExperimentEligible(review: Review): boolean {
  if (review.verdict !== 'experiment') return false
  if (review.hardConstraintViolations.length > 0 || hasBlocking(review)) return false
  const goal = review.scores.goalAlignment.score
  const risk = review.scores.riskControl.score
  return typeof goal === 'number' && goal >= 2 && typeof risk === 'number' && risk >= 2
}

function num(score: number | 'unknown'): number {
  return score === 'unknown' ? -1 : score
}

/**
 * Deterministic portfolio selection. It is not "top three by score": slots are
 * typed, mechanism groups must differ, adopt and experiment candidates are
 * treated differently, and an empty portfolio is a valid outcome.
 */
export function buildSelectionCore(candidateSet: CandidateSet, reviewSet: ReviewSet): SelectionCore {
  const candidates = candidateSet.candidates
  const byId = new Map(candidates.map((c) => [c.candidateId, c]))
  const reviewById = new Map(reviewSet.reviews.map((r) => [r.candidateId, r]))
  const mechanismGroups: Record<string, string> = {}
  for (const c of candidates) mechanismGroups[c.candidateId] = c.normalizationGroup ?? 'G-ungrouped'

  const rejected: Array<{ candidateId: string; reason: string }> = []
  const deferred: Array<{ candidateId: string; reason: string }> = []
  const eligibleAdopt: Candidate[] = []
  const eligibleExperiment: Candidate[] = []
  const blockingIssues: string[] = []

  for (const candidate of candidates) {
    const review = reviewById.get(candidate.candidateId)
    if (!review) {
      deferred.push({ candidateId: candidate.candidateId, reason: '缺少独立评审结果，不能进入推荐；等待评审补齐' })
      continue
    }
    const issues = [...review.blockingIssues.filter((b) => b.severity === 'blocking').map((b) => b.description), ...review.hardConstraintViolations.map((v) => `违反硬约束 ${v}`)]
    if (issues.length > 0) blockingIssues.push(`${candidate.candidateId}: ${issues.join('；')}`)
    if (review.verdict === 'reject') {
      rejected.push({ candidateId: candidate.candidateId, reason: review.blockingIssues.find((b) => b.severity === 'blocking')?.description ?? review.rationale })
      continue
    }
    if (review.hardConstraintViolations.length > 0 || hasBlocking(review)) {
      rejected.push({ candidateId: candidate.candidateId, reason: '存在未解决的阻断问题或硬约束冲突' })
      continue
    }
    if (review.verdict === 'adopt') {
      if (isAdoptEligible(review)) eligibleAdopt.push(candidate)
      else {
        rejected.push({ candidateId: candidate.candidateId, reason: 'adopt 判定不满足准入条件（缺少完整评分、存在无支持断言或阻断项）' })
      }
    } else if (isExperimentEligible(review)) {
      eligibleExperiment.push(candidate)
    } else {
      rejected.push({ candidateId: candidate.candidateId, reason: 'experiment 判定缺少受控验证条件（目标一致性与风险可控性须为可评分数值且 ≥2）' })
    }
  }

  const recommendations: Recommendation[] = []
  const usedGroups = new Set<string>()
  const usedIds = new Set<string>()
  const selectionReasons: Array<{ candidateId: string; reason: string }> = []

  // Slot 1: safe adopt — best weighted score among adopt-eligible, tie-break feasibility, risk control, goal alignment, then id.
  const safePool = [...eligibleAdopt].sort((a, b) => {
    const ra = reviewById.get(a.candidateId) as Review
    const rb = reviewById.get(b.candidateId) as Review
    return (rb.weightedScore ?? -1) - (ra.weightedScore ?? -1)
      || num(rb.scores.feasibility.score) - num(ra.scores.feasibility.score)
      || num(rb.scores.riskControl.score) - num(ra.scores.riskControl.score)
      || num(rb.scores.goalAlignment.score) - num(ra.scores.goalAlignment.score)
      || a.candidateId.localeCompare(b.candidateId)
  })
  const safe = safePool[0]
  if (safe) {
    const r = reviewById.get(safe.candidateId) as Review
    const group = mechanismGroups[safe.candidateId] as string
    const rec: Recommendation = {
      slot: 'safe_adopt',
      label: SLOT_LABELS.safe_adopt,
      candidateId: safe.candidateId,
      mechanismGroup: group,
      selectionBasis: `adopt 候选中加权评分最高（${r.weightedScore}），可行性 ${r.scores.feasibility.score}/4、风险可控性 ${r.scores.riskControl.score}/4；属于机制组 ${group}。`,
      differences: [`核心机制：${safe.mechanism}`],
      requiredApprovals: ['进入正式计划前，必须由计划授权人审阅具体 PlanDelta、目标文件与 Diff 并明确批准；本推荐不是执行授权。'],
      conditions: ['若计划或上下文发生变化，须重新构建快照、重新评审与合并。'],
    }
    recommendations.push(rec)
    usedGroups.add(group)
    usedIds.add(safe.candidateId)
    selectionReasons.push({ candidateId: safe.candidateId, reason: rec.selectionBasis })
  }

  // Slot 2: innovative explore — highest novelty among remaining adopt-eligible in a different mechanism group, novelty >= 3.
  const innovativePool = eligibleAdopt
    .filter((c) => !usedIds.has(c.candidateId) && !usedGroups.has(mechanismGroups[c.candidateId] as string))
    .filter((c) => num((reviewById.get(c.candidateId) as Review).scores.novelty.score) >= 3)
    .sort((a, b) => {
      const ra = reviewById.get(a.candidateId) as Review
      const rb = reviewById.get(b.candidateId) as Review
      return num(rb.scores.novelty.score) - num(ra.scores.novelty.score)
        || (rb.weightedScore ?? -1) - (ra.weightedScore ?? -1)
        || num(rb.scores.verifiability.score) - num(ra.scores.verifiability.score)
        || a.candidateId.localeCompare(b.candidateId)
    })
  const innovative = innovativePool[0]
  if (innovative) {
    const r = reviewById.get(innovative.candidateId) as Review
    const group = mechanismGroups[innovative.candidateId] as string
    const baseGroup = safe ? mechanismGroups[safe.candidateId] : null
    const rec: Recommendation = {
      slot: 'innovative_explore',
      label: SLOT_LABELS.innovative_explore,
      candidateId: innovative.candidateId,
      mechanismGroup: group,
      selectionBasis: `adopt 候选中新颖度最高（${r.scores.novelty.score}/4）且与已选机制组不同（${group}${baseGroup ? ` ≠ ${baseGroup}` : ''}），加权评分 ${r.weightedScore}。`,
      differences: [`与稳妥采用型（${safe?.candidateId ?? '无'}）分属不同机制组`, `核心机制：${innovative.mechanism}`],
      requiredApprovals: ['进入正式计划前，必须由计划授权人审阅具体 PlanDelta、目标文件与 Diff 并明确批准；本推荐不是执行授权。'],
      conditions: ['先按最小验证动作收集证据；机制差异是否带来真实收益需由验证结果判断。'],
    }
    recommendations.push(rec)
    usedGroups.add(group)
    usedIds.add(innovative.candidateId)
    selectionReasons.push({ candidateId: innovative.candidateId, reason: rec.selectionBasis })
  }

  // Slot 3: experiment validate — experiment-eligible in a different mechanism group; only for controlled validation, never an implementation task.
  const experimentPool = eligibleExperiment
    .filter((c) => !usedIds.has(c.candidateId) && !usedGroups.has(mechanismGroups[c.candidateId] as string))
    .sort((a, b) => {
      const ra = reviewById.get(a.candidateId) as Review
      const rb = reviewById.get(b.candidateId) as Review
      return (rb.weightedScore ?? -1) - (ra.weightedScore ?? -1)
        || num(rb.scores.verifiability.score) - num(ra.scores.verifiability.score)
        || num(rb.scores.feasibility.score) - num(ra.scores.feasibility.score)
        || a.candidateId.localeCompare(b.candidateId)
    })
  const experiment = experimentPool[0]
  if (experiment) {
    const r = reviewById.get(experiment.candidateId) as Review
    const group = mechanismGroups[experiment.candidateId] as string
    const rec: Recommendation = {
      slot: 'experiment_validate',
      label: SLOT_LABELS.experiment_validate,
      candidateId: experiment.candidateId,
      mechanismGroup: group,
      selectionBasis: `experiment 候选中排序最高（加权评分 ${r.weightedScore ?? '不完整'}，可验证性 ${r.scores.verifiability.score}/4）且属于新的机制组 ${group}；仅进入待验证事项。`,
      differences: [`与已选推荐分属不同机制组（${group}）`, `核心机制：${experiment.mechanism}`],
      requiredApprovals: ['不得进入已批准的实际实施任务；仅在人工批准受控验证计划后，按 firstExperiment 执行最小验证。'],
      conditions: [`通过判据：${experiment.passCriteria.join('；')}`, `放弃信号：${experiment.stopSignal.join('；')}`, '实验完成并录入人工反馈后，必须重新评审；证据不会自动成为项目事实。'],
    }
    recommendations.push(rec)
    usedGroups.add(group)
    usedIds.add(experiment.candidateId)
    selectionReasons.push({ candidateId: experiment.candidateId, reason: rec.selectionBasis })
  }

  // Explain non-selections transparently.
  for (const candidate of candidates) {
    if (usedIds.has(candidate.candidateId)) continue
    const review = reviewById.get(candidate.candidateId)
    if (!review) continue
    if (review.verdict === 'reject' || review.hardConstraintViolations.length > 0 || hasBlocking(review)) continue // already rejected
    if (eligibleAdopt.includes(candidate)) {
      const group = mechanismGroups[candidate.candidateId] as string
      const reason = usedGroups.has(group)
        ? `与已选推荐同属机制组 ${group}，优先保留机制覆盖而非重复推荐`
        : review.verdict === 'adopt'
          ? (num(review.scores.novelty.score) < 3 ? `新颖度 ${review.scores.novelty.score}/4 未达到创新探索门槛（≥3）` : '综合排序低于同槽位已选候选')
          : '综合排序低于同槽位已选候选'
      deferred.push({ candidateId: candidate.candidateId, reason })
    } else if (eligibleExperiment.includes(candidate)) {
      const group = mechanismGroups[candidate.candidateId] as string
      deferred.push({ candidateId: candidate.candidateId, reason: usedGroups.has(group) ? `与已选推荐同属机制组 ${group}，延后验证以免重复同一机制` : '实验验证槽位已选排序更高或机制更互补的候选，延后验证' })
    }
  }

  if (recommendations.length === 0) {
    blockingIssues.push('没有候选同时满足准入条件与机制差异化要求，本轮允许空推荐，不凑数。')
  }
  if (recommendations.length === 1 && eligibleAdopt.length === 0 && eligibleExperiment.length === 0) {
    blockingIssues.push('仅有个别类型存在合格候选，不强制每个槽位各选一个。')
  }
  const recommendationStatus: Selection['recommendationStatus'] = recommendations.length === 0 ? 'empty' : recommendations.length === 3 ? 'full' : 'partial'

  return {
    contextHash: candidateSet.contextHash,
    candidateSetHash: candidateSet.artifactHash,
    reviewSetHash: reviewSet.artifactHash,
    recommendations,
    selectedCandidateIds: recommendations.map((r) => r.candidateId),
    mechanismGroups,
    selectionReasons,
    deferred,
    rejected,
    recommendationStatus,
    blockingIssues,
  }
}

export function computeSelectionHash(core: SelectionCore): string {
  return hashArtifact({
    artifactType: 'Selection',
    contextHash: core.contextHash,
    candidateSetHash: core.candidateSetHash,
    reviewSetHash: core.reviewSetHash,
    recommendations: core.recommendations,
    selectedCandidateIds: core.selectedCandidateIds,
    mechanismGroups: core.mechanismGroups,
    selectionReasons: core.selectionReasons,
    deferred: core.deferred,
    rejected: core.rejected,
    recommendationStatus: core.recommendationStatus,
    blockingIssues: core.blockingIssues,
  })
}

export function selectPortfolio(options: SelectOptions): Selection {
  const { context, candidateSet, reviewSet, runId } = options
  if (context.status !== 'frozen') throw new ValidationError('selection requires a frozen context', undefined, 'CONTEXT_NOT_CONFIRMED')
  const candCheck = verifyCandidateSet(candidateSet, context)
  if (!candCheck.ok) throw new ValidationError('candidate set failed verification', candCheck.problems, 'CANDIDATE_SET_INVALID')
  const revCheck = verifyReviewSet(reviewSet, context, candidateSet)
  if (!revCheck.ok) throw new ValidationError('review set failed verification', revCheck.problems, 'REVIEW_SET_INVALID')
  if (reviewSet.status !== 'complete') throw new ValidationError('review set is partial; complete the missing reviews before portfolio selection', { missing: reviewSet.missingCandidateIds }, 'REVIEW_INCOMPLETE')

  const core = buildSelectionCore(candidateSet, reviewSet)
  const selectionHash = computeSelectionHash(core)
  const prev = options.previousSelection ?? null
  const base: Omit<Selection, 'artifactHash'> = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'Selection',
    artifactId: `selart_${selectionHash.slice(0, 20)}`,
    selectionId: `sel_${selectionHash.slice(0, 20)}`,
    runId,
    ...core,
    createdAt: nowIso(),
    version: prev ? prev.version + 1 : 1,
    previousSelectionHash: prev ? prev.selectionHash : null,
    selectionHash,
    upstream: [
      { artifactId: context.artifactId, artifactType: context.artifactType, artifactHash: context.artifactHash },
      { artifactId: candidateSet.artifactId, artifactType: candidateSet.artifactType, artifactHash: candidateSet.artifactHash },
      { artifactId: reviewSet.artifactId, artifactType: reviewSet.artifactType, artifactHash: reviewSet.artifactHash },
    ],
  }
  const artifact: Selection = { ...base, artifactHash: hashArtifact(base as unknown as Record<string, unknown>) }
  return SelectionSchema.parse(artifact)
}

export function verifySelection(selection: Selection, candidateSet?: CandidateSet, reviewSet?: ReviewSet): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  const recomputedSelectionHash = computeSelectionHash({
    contextHash: selection.contextHash,
    candidateSetHash: selection.candidateSetHash,
    reviewSetHash: selection.reviewSetHash,
    recommendations: selection.recommendations,
    selectedCandidateIds: selection.selectedCandidateIds,
    mechanismGroups: selection.mechanismGroups,
    selectionReasons: selection.selectionReasons,
    deferred: selection.deferred,
    rejected: selection.rejected,
    recommendationStatus: selection.recommendationStatus,
    blockingIssues: selection.blockingIssues,
  })
  if (recomputedSelectionHash !== selection.selectionHash) problems.push('selectionHash mismatch')
  if (hashArtifact({ ...(selection as unknown as Record<string, unknown>), artifactHash: undefined }) !== selection.artifactHash) problems.push('artifactHash mismatch')
  if (selection.recommendations.length !== selection.selectedCandidateIds.length) problems.push('selectedCandidateIds does not match recommendations')
  if (candidateSet && selection.candidateSetHash !== candidateSet.artifactHash) problems.push('candidateSetHash mismatch')
  if (reviewSet && selection.reviewSetHash !== reviewSet.artifactHash) problems.push('reviewSetHash mismatch')
  const groups = new Set(selection.recommendations.map((r) => r.mechanismGroup))
  if (groups.size !== selection.recommendations.length) problems.push('recommendations are not from distinct mechanism groups')
  return { ok: problems.length === 0, problems }
}
