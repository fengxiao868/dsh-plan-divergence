import type { Candidate } from '../contracts/candidate.js'
import type { ContextSnapshot } from '../contracts/context.js'
import type { Review } from '../contracts/review.js'
import type { DeltaSection, DeltaSource } from '../contracts/delta.js'
import { CLAIM_KIND_LABELS } from '../contracts/candidate.js'

export const PLAN_BLOCK_BEGIN = '<!-- PLAN-DIVERGENCE:BEGIN'
export const PLAN_BLOCK_END = '<!-- PLAN-DIVERGENCE:END'

function bullets(items: readonly string[], empty = '- （无）'): string {
  return items.length === 0 ? empty : items.map((item) => `- ${item}`).join('\n')
}

/**
 * Render one candidate delta as a self-contained appended markdown section.
 * Project facts are only ever rendered as verbatim quotations from the frozen
 * snapshot with their IDs; every other statement is explicitly labelled as a
 * suggestion, inference, assumption or pending validation.
 */
export function renderCandidateSection(input: {
  deltaHashSeed: string
  candidate: Candidate
  review: Review
  context: ContextSnapshot
  source: DeltaSource
}): DeltaSection {
  const { candidate, review, context, source } = input
  const factById = new Map(context.facts.map((f) => [f.factId, f]))
  const constraintById = new Map([...context.hardConstraints, ...context.softConstraints].map((c) => [c.constraintId, c]))
  const isExperiment = review.verdict === 'experiment'
  const titleKind = isExperiment ? '实验提案（待验证，不是已批准的实施任务）' : '规划建议增量（待人工批准）'
  const heading = `## PlanDivergence ${titleKind}：${candidate.candidateId} ${candidate.title}`
  const usedFactIds = [...new Set([
    ...candidate.factRefs,
    ...candidate.claims.flatMap((c) => c.factRefs),
  ])].filter((id) => factById.has(id))
  const usedConstraintIds = [...new Set(candidate.constraintRefs)].filter((id) => constraintById.has(id))
  const factLines = usedFactIds.map((id) => {
    const fact = factById.get(id)!
    return `[${id}] ${fact.text}（来源：${fact.sourceRefs.map((r) => `${r.sourceId}@${r.locator}`).join('；')}；确认人：${fact.confirmedBy ?? '未知'}）`
  })
  const constraintLines = usedConstraintIds.map((id) => {
    const c = constraintById.get(id)!
    return `[${id}·${c.classification === 'hard' ? '硬约束' : '软约束'}] ${c.text}`
  })
  const assumptionLines = candidate.assumptions.map((a) => `[${a.assumptionId}] ${a.text}${a.validationAction ? `（验证动作：${a.validationAction}）` : ''}`)
  const inferences = candidate.claims.filter((c) => c.kind === 'inference').map((c) => `${c.text}${c.conditions && c.conditions.length > 0 ? `（适用条件：${c.conditions.join('；')}）` : ''}`)
  const pendingAssertions = review.unsupportedClaims.map((u) => `断言：「${u.claim}」—— 问题：${u.reason}（不得作为项目事实，只能作为待验证假设）`)
  const verificationItems = review.verificationItems.length > 0
    ? review.verificationItems.map((v) => `- 待验证前提：${v.item}；动作：${v.action}；通过判据：${v.passCriteria}`).join('\n')
    : '- （评审未单列验证项，以下以候选的最小实验为准）'
  const sourceLine = `> 来源：候选 ${candidate.candidateId} ｜ 评审 ${review.reviewId} ｜ verdict=${review.verdict} ｜ 机制组 ${source.mechanismGroup ?? candidate.normalizationGroup ?? '未分组'} ｜ 槽位：${source.slot}`
  const blocks: string[] = [
    `${PLAN_BLOCK_BEGIN} candidate=${candidate.candidateId} review=${review.reviewId} -->`,
    heading,
    '',
    sourceLine,
    '> 性质：以下为程序确定性生成的规划建议增量，尚未获得人工批准，不是正式计划的一部分，也不是执行授权。',
    '> 断言边界：只有「已确认依据」中带 ID 的逐字引用是项目事实；其余内容均为建议、推断、假设、风险提示或待验证事项。',
    '',
    '### 方案说明（模型建议，非项目事实）',
    `**核心机制**：${candidate.mechanism}`,
    '',
    `**为什么可能成立（推断，尚未证实）**：${candidate.rationale}`,
    '',
    '### 已确认依据（逐字引用自冻结上下文）',
    '**已确认事实**',
    bullets(factLines),
    '',
    '**约束**',
    bullets(constraintLines),
    '',
    '### 假设（尚未证实）',
    bullets(assumptionLines),
  ]
  if (inferences.length > 0) blocks.push('', '### 推断与理由（尚未验证）', bullets(inferences))
  if (pendingAssertions.length > 0) blocks.push('', '### 待核对的断言（不得作为事实）', bullets(pendingAssertions))
  blocks.push(
    '',
    isExperiment ? '### 受控验证任务（待验证；仅在人工批准验证计划后执行）' : '### 最小验证动作（待执行；通过判据与放弃信号如下）',
    `- 最小验证动作：${candidate.firstExperiment}`,
    `- 预期证据：${candidate.expectedEvidence.join('；')}`,
    `- 通过判据：${candidate.passCriteria.join('；')}`,
    `- 放弃信号：${candidate.stopSignal.join('；')}`,
    verificationItems,
    '',
    '### 预期收益、取舍与风险（模型评估，非项目事实）',
    `- 预期收益：${candidate.expectedBenefit.join('；')}`,
    `- 取舍与代价：${candidate.tradeoffs.join('；')}`,
    `- 风险与控制：${candidate.riskNotes.join('；')}`,
    '',
    `### 断言清单（来源绑定：候选 ${candidate.candidateId} ／ 评审 ${review.reviewId}）`,
    candidate.claims.map((c) => `- [${c.claimId}·${CLAIM_KIND_LABELS[c.kind]}] ${c.text}`).join('\n'),
    '',
    `${PLAN_BLOCK_END} candidate=${candidate.candidateId} -->`,
    '',
  )
  const markdown = blocks.join('\n')
  return {
    sectionId: `sec_${candidate.candidateId}_${review.reviewId}`,
    candidateId: candidate.candidateId,
    reviewId: review.reviewId,
    heading,
    markdown,
  }
}

export function renderAppendix(sections: readonly DeltaSection[]): string {
  if (sections.length === 0) return ''
  return sections.map((s) => s.markdown.trimEnd()).join('\n\n') + '\n'
}

/** Append-only composition: the original plan text is preserved byte-for-byte as a prefix. */
export function composeProposedPlan(basePlan: string, appendix: string): string {
  if (appendix === '') return basePlan
  if (basePlan === '') return appendix
  const separator = basePlan.endsWith('\n\n') ? '' : basePlan.endsWith('\n') ? '\n' : '\n\n'
  return `${basePlan}${separator}${appendix}`
}
