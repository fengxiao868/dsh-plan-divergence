import { DIMENSION_KEYS, type DimensionKey, type ReviewDraft, type Score, type Scores, type UnsupportedClaim, type VerificationItem, type BlockingIssue, type Verdict } from '../contracts/review.js'
import type { Candidate } from '../contracts/candidate.js'
import type { ContextSnapshot } from '../contracts/context.js'
import { RUBRIC_VERSION } from '../contracts/primitives.js'

export interface DimensionSpec {
  key: DimensionKey
  label: string
  weight: number
  anchors: { zero: string; two: string; four: string }
}

/** Frozen rubric v1.0.0. Changing weights or anchors requires a new rubric version and RFC/ADR. */
export const RUBRIC: readonly DimensionSpec[] = [
  { key: 'goalAlignment', label: '目标一致性', weight: 0.30, anchors: { zero: '偏离目标', two: '部分满足', four: '直接满足核心目标' } },
  { key: 'novelty', label: '新颖度及差异性', weight: 0.25, anchors: { zero: '实质重复或默认方案', two: '存在局部差异', four: '核心机制明显不同' } },
  { key: 'feasibility', label: '可行性', weight: 0.20, anchors: { zero: '已知不可行', two: '关键前提待验证', four: '现有证据充分支持' } },
  { key: 'verifiability', label: '可验证性', weight: 0.15, anchors: { zero: '无有效验证', two: '有动作但判据薄弱', four: '可执行、有可观察证据及退出条件' } },
  { key: 'riskControl', label: '风险可控性', weight: 0.10, anchors: { zero: '不可接受', two: '存在风险但可探索', four: '已识别且有合理控制方式' } },
]

export const DIMENSION_WEIGHTS: Record<DimensionKey, number> = Object.fromEntries(RUBRIC.map((d) => [d.key, d.weight])) as Record<DimensionKey, number>

/**
 * Weighted 0–100 auxiliary score. Returns null when ANY dimension is unknown:
 * a partial total would invite false precision and formal comparison on
 * missing information.
 */
export function computeWeightedScore(scores: Scores): number | null {
  let total = 0
  for (const key of DIMENSION_KEYS) {
    const score = scores[key].score
    if (score === 'unknown') return null
    total += (score / 4) * DIMENSION_WEIGHTS[key] * 100
  }
  return Math.round(total * 100) / 100
}

function numeric(score: Score): number | null {
  return score === 'unknown' ? null : score
}

function verdictIf(condition: boolean, from: Verdict, to: Verdict): Verdict {
  return condition ? to : from
}

export interface PolicyAdjusted {
  verdict: Verdict
  weightedScore: number | null
  unsupportedClaims: UnsupportedClaim[]
  verificationItems: VerificationItem[]
  blockingIssues: BlockingIssue[]
  hardConstraintViolations: string[]
  policyAdjustments: string[]
  rationale: string
}

/**
 * Deterministic admission policy layered on top of the model's judgement.
 * The reviewer can only ever be downgraded by this layer, never upgraded.
 * Unknown scores cannot yield adopt; hard constraint violations and blocking
 * issues cannot yield adopt or experiment.
 */
export function enforceReviewPolicy(draft: ReviewDraft, context: ContextSnapshot, candidate: Candidate): PolicyAdjusted {
  const adjustments: string[] = []
  const scores = draft.scores
  const weighted = computeWeightedScore(scores)
  let verdict: Verdict = draft.verdict
  const knownHard = new Set(context.hardConstraints.map((c) => c.constraintId))
  const hardViolations = [...new Set(draft.hardConstraintViolations)]
  for (const id of hardViolations) {
    if (!knownHard.has(id)) adjustments.push(`hardConstraintViolations 引用了不存在的硬约束 ID「${id}」，仍按阻断处理`)
  }
  const blocking = draft.blockingIssues.filter((b) => b.severity === 'blocking')
  const goal = numeric(scores.goalAlignment.score)
  const feasibility = numeric(scores.feasibility.score)
  const verifiability = numeric(scores.verifiability.score)
  const risk = numeric(scores.riskControl.score)
  const hasUnknown = DIMENSION_KEYS.some((k) => scores[k].score === 'unknown')

  const canExperiment =
    hardViolations.length === 0 &&
    blocking.length === 0 &&
    goal !== null && goal >= 2 &&
    feasibility !== null && feasibility >= 2 &&
    verifiability !== null && verifiability >= 2 &&
    risk !== null && risk >= 2

  if (verdict === 'reject') {
    // Never upgrade a reject produced by the independent reviewer.
    return {
      verdict: 'reject', weightedScore: weighted, unsupportedClaims: draft.unsupportedClaims, verificationItems: draft.verificationItems,
      blockingIssues: draft.blockingIssues, hardConstraintViolations: hardViolations, policyAdjustments: adjustments, rationale: draft.rationale,
    }
  }

  if (hardViolations.length > 0 || blocking.length > 0) {
    adjustments.push(`模型判定为 ${verdict}，但存在硬约束违反或阻断问题，策略层降级为 reject`)
    verdict = 'reject'
  } else if (verdict === 'adopt') {
    const reasons: string[] = []
    if (hasUnknown) reasons.push('存在 unknown 评分，不能采用')
    if (goal === null || goal < 3) reasons.push('目标一致性未达到 adopt 门槛（≥3）')
    if (feasibility === null || feasibility < 2) reasons.push('可行性不足以支持 adopt')
    if (verifiability === null || verifiability < 2) reasons.push('可验证性不足以支持 adopt')
    if (risk === null || risk < 2) reasons.push('风险可控性不足以支持 adopt')
    if (draft.unsupportedClaims.length > 0) reasons.push('存在关键无支持断言，不能 adopt')
    if (reasons.length > 0) {
      verdict = canExperiment ? 'experiment' : 'reject'
      adjustments.push(`模型判定为 adopt，但不满足准入条件（${reasons.join('；')}），策略层降级为 ${verdict}`)
    }
  } else if (verdict === 'experiment') {
    if (!canExperiment) {
      adjustments.push('模型判定为 experiment，但缺少受控验证条件或严重偏离目标/风险不可接受，策略层降级为 reject')
      verdict = 'reject'
    }
  }

  return {
    verdict, weightedScore: weighted, unsupportedClaims: draft.unsupportedClaims, verificationItems: draft.verificationItems,
    blockingIssues: draft.blockingIssues, hardConstraintViolations: hardViolations, policyAdjustments: adjustments, rationale: draft.rationale,
  }
}

export { RUBRIC_VERSION }
export type { Candidate }
