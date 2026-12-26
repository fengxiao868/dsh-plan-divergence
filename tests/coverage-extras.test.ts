import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { MockLLMClient, type PromptContextData } from '../src/gateway/mock.js'
import type { LLMRequest } from '../src/gateway/types.js'
import { parseBriefMarkdown, renderBriefMarkdown } from '../src/domain/context/brief-parser.js'
import { renderCandidateSection } from '../src/domain/merge/renderer.js'
import { confirmRunContext, exploreRun, recordFeedbackRun, reviewRun, createRunContext } from '../src/orchestration/pipeline.js'
import { exampleBrief, examplePlan, tempDir, createExploredRun, createExampleRun } from './helpers.js'
import type { Candidate } from '../src/domain/contracts/candidate.js'
import type { ContextSnapshot } from '../src/domain/contracts/context.js'
import type { Review } from '../src/domain/contracts/review.js'

function req(metadata: Record<string, unknown>, task = 'eval:plan_a'): LLMRequest {
  return { requestId: 'r', runId: 'run', task, model: 'm', promptId: 'p', promptVersion: '1', promptHash: 'a'.repeat(64), system: 's', user: 'u', maxOutputTokens: 1000, timeoutMs: 1000, json: true, metadata }
}

const context: PromptContextData = {
  project: { name: '测试项目', brief: '摘要', nonGoals: ['不做多余的事'] },
  planExcerpt: '原计划', facts: [{ factId: 'F1', text: '事实一' }], hardConstraints: [{ constraintId: 'H1', text: '硬约束一' }], softConstraints: [{ constraintId: 'S1', text: '软约束一' }],
  assumptions: [{ assumptionId: 'A1', text: '假设一', status: 'unverified' }], unknowns: [{ unknownId: 'U1', text: '未知一' }], sources: [],
}

describe('mock provider branch coverage: plans and reviews', () => {
  it('serves A/B/B-synthesis plan prompts with deterministic, differing run indexes and dedupe in synthesis', async () => {
    const mock = new MockLLMClient()
    const a = await mock.generate(req({ kind: 'eval_plan_a', context }, 'eval:eval_plan_a'))
    expect(a.status).toBe('ok')
    const aData = JSON.parse(a.rawText as string) as { planMarkdown: string; alternatives: unknown[] }
    expect(aData.alternatives.length).toBe(3)
    expect(aData.planMarkdown).toContain('A 组普通单次规划')
    const b0 = JSON.parse((await mock.generate(req({ kind: 'eval_plan_b', context, runIndex: 0, INDEX: '1', TOTAL: '30' }, 'eval:eval_plan_b'))).rawText as string) as { planMarkdown: string; alternatives: unknown[] }
    const b1 = JSON.parse((await mock.generate(req({ kind: 'eval_plan_b', context, runIndex: 3, INDEX: '4', TOTAL: '30' }, 'eval:eval_plan_b'))).rawText as string) as { planMarkdown: string; alternatives: unknown[] }
    expect(b0.planMarkdown).toContain('B 组第 1 次独立普通规划')
    expect(b1.planMarkdown).toContain('B 组第 4 次独立普通规划')
    expect(b0.alternatives.map((x) => (x as { title: string }).title)).not.toEqual(b1.alternatives.map((x) => (x as { title: string }).title))
    const synth = JSON.parse((await mock.generate(req({ kind: 'eval_plan_b_synth', context, priorResults: [b0, b1] }, 'eval:eval_plan_b_synth'))).rawText as string) as { planMarkdown: string; alternatives: Array<{ title: string }> }
    expect(synth.planMarkdown).toContain('B 组综合')
    expect(synth.alternatives.length).toBe(6)
    expect(new Set(synth.alternatives.map((x) => x.title)).size).toBe(6)
    // empty prior results produce empty alternatives and no fabrication
    const empty = JSON.parse((await mock.generate(req({ kind: 'eval_plan_b_synth', context, priorResults: [] }, 'eval:eval_plan_b_synth'))).rawText as string) as { alternatives: unknown[] }
    expect(empty.alternatives).toEqual([])
    const noCtx = JSON.parse((await mock.generate(req({ kind: 'eval_plan_a' }, 'eval:eval_plan_a'))).rawText as string) as { planMarkdown: string; alternatives: unknown[] }
    expect(noCtx.planMarkdown).toContain('项目')
    expect(noCtx.alternatives).toEqual([])
    const noCtxEventB = JSON.parse((await mock.generate(req({ kind: 'eval_plan_b' }, 'eval:eval_plan_b'))).rawText as string) as { alternatives: unknown[] }
    expect(noCtxEventB.alternatives).toEqual([])
  })

  it('serves diverging strategy ids from task name and tolerates missing context in reviews', async () => {
    const mock = new MockLLMClient()
    for (const s of ['contrarian', 'analogy', 'premortem', 'unknown-strategy']) {
      const out = await mock.generate({ ...req({}, `diverge:${s}`), metadata: undefined, user: '项目资料：{"project":{"name":"P","brief":"B","nonGoals":[]},"facts":[{"factId":"F1","text":"x"}],"hardConstraints":[{"constraintId":"H1","text":"h"}],"softConstraints":[],"assumptions":[],"unknowns":[],"sources":[]}' })
      expect(out.status).toBe('ok')
      expect(JSON.parse(out.rawText as string).candidates.length).toBe(4)
    }
    const review = await mock.generate(req({ kind: 'review', candidates: [{ candidateId: 'C01', title: 't', strategyId: 'analogy', claims: [{ kind: 'inference', text: '推断' }], passCriteria: ['p'], stopSignal: ['s'], firstExperiment: 'e' }], feedback: [{ candidateId: 'C01', status: 'supported', feedbackId: 'fb1' }, { candidateId: 'C01', status: 'inconclusive' }, { candidateId: 'other', status: 'refuted' }] }, 'review'))
    expect(review.status).toBe('ok')
    const r = JSON.parse(review.rawText as string).reviews[0]
    expect(r.verdict).toBe('adopt')
    expect(r.scores.feasibility.score).toBe(4)
    expect(r.rationale).toContain('支持性验证反馈')
    expect(r.unsupportedClaims).toEqual([])
  })

  it('produces rejects for refuted feedback and for every seventh candidate, and flags unsupported claims', async () => {
    const mock = new MockLLMClient()
    const makeCandidates = (n: number) => Array.from({ length: n }, (_, i) => ({
      candidateId: `C${String(i + 1).padStart(2, '0')}`, title: `候选${i + 1}`, strategyId: i % 3 === 0 ? 'contrarian' : i % 3 === 1 ? 'analogy' : 'premortem',
      factRefs: ['F1'], constraintRefs: ['H1'], assumptions: [{ assumptionId: 'A1', text: '关键假设' }], firstExperiment: '做实验', expectedEvidence: ['e'], passCriteria: ['p1', 'p2'], stopSignal: ['s'],
      claims: [{ kind: 'inference', text: '收益推断' }], mechanism: 'm', rationale: 'r',
    }))
    const candidates = makeCandidates(7)
    // feedback refutes C02 → reject via feedback branch
    const out = JSON.parse((await mock.generate(req({ kind: 'review', context: { ...context, unknowns: [] }, candidates, feedback: [{ candidateId: 'C02', status: 'refuted', feedbackId: 'fb2' }] }, 'review'))).rawText as string) as { reviews: Array<{ candidateId: string; verdict: string; blockingIssues: Array<{ code?: string }>; unsupportedClaims: unknown[]; uncertainties: string[] }> }
    expect(out.reviews.length).toBe(7)
    const c2 = out.reviews.find((r) => r.candidateId === 'C02')!
    expect(c2.verdict).toBe('reject')
    expect(c2.blockingIssues.some((b) => b.code === 'FEEDBACK_REFUTED')).toBe(true)
    const c7 = out.reviews.find((r) => r.candidateId === 'C07')!
    expect(c7.verdict).toBe('reject')
    expect(c7.blockingIssues.some((b) => b.code === 'LOW_DIFFERENTIATION')).toBe(true)
    expect(c7.unsupportedClaims.length).toBe(1)
    // i%4===1 candidate (C02 is refuted, so use i=5 → C06) gets unsupported claim when experimenting
    const c6 = out.reviews.find((r) => r.candidateId === 'C06')!
    if (c6.verdict === 'experiment') expect(c6.unsupportedClaims.length).toBe(1)
    expect(out.reviews[0]!.uncertainties.join(' ')).toContain('外部条件')
    // alternate branch: one experiment candidate without feedback & without unknowns triggers the generic uncertainty text
    const alt = JSON.parse((await mock.generate(req({ kind: 'review', context: { ...context, unknowns: [{ unknownId: 'U1', text: '未决事项' }] }, candidates: [{ candidateId: 'X1', title: 'x', strategyId: 'analogy', passCriteria: ['one'], firstExperiment: 'e' }], feedback: [] }, 'review'))).rawText as string) as { reviews: Array<{ verdict: string; uncertainties: string[]; verificationItems: unknown[] }> }
    expect(alt.reviews[0]!.verdict).toBe('adopt')
    expect(alt.reviews[0]!.uncertainties.join(' ')).toContain('未决事项')
    expect(alt.reviews[0]!.verificationItems.length).toBe(1)
  })
})

describe('brief parser and renderer edge branches', () => {
  it('parses aliases, star bullets and rationale extras, and renders all sections', () => {
    const md = `# 边界项目\n\n## 概述\n一段摘要\n\n## 非目标\n- 非目标甲\n\n## 事实\n* [F1] 星号事实\n\n## 硬性约束\n- [H1] 硬性 | 说明：写明理由\n\n## 软性约束\n- [S1] 软性\n\n## 假设\n- [A1] 假设 | 验证：做测试\n\n## 未知\n- [U1] 未知 | 影响：交付时间\n`
    const brief = parseBriefMarkdown(md)
    expect(brief.name).toBe('边界项目')
    expect(brief.facts[0]).toMatchObject({ factId: 'F1', text: '星号事实', sourceRefs: [{ locator: 'line:10' }] })
    expect(brief.hardConstraints[0]).toMatchObject({ constraintId: 'H1', text: '硬性', rationale: '写明理由' })
    expect(brief.hardConstraints[0]?.text).toBe('硬性')
    expect(brief.assumptions[0]).toMatchObject({ assumptionId: 'A1', validationAction: '做测试' })
    expect(brief.unknowns[0]).toMatchObject({ unknownId: 'U1', neededEvidence: '交付时间' })
    const rendered = renderBriefMarkdown(brief)
    expect(rendered).toContain('## 非目标')
    expect(rendered).toContain('- 非目标甲')
    expect(rendered).toContain('- [F1] 星号事实')
    expect(rendered).toContain('- [H1] 硬性 | 写明理由')
    expect(rendered).toContain('- [A1] 假设 | 验证：做测试')
    expect(rendered).toContain('- [U1] 未知 | 交付时间')
    expect(parseBriefMarkdown(rendered).assumptions[0]?.validationAction).toBe('做测试')
    expect(() => parseBriefMarkdown('# T\n\n## 摘要\ns\n\n## 非目标\n-  ')).not.toThrow()
  })

  it('renders section variants: pending assertions, review verification items and missing inferences', async () => {
    const run = await createExploredRun()
    const context = JSON.parse(fs.readFileSync(path.join(run.runDir, 'context.json'), 'utf8')) as ContextSnapshot
    const cs = JSON.parse(fs.readFileSync(path.join(run.runDir, 'candidates.json'), 'utf8')) as { candidates: Candidate[] }
    const candidate: Candidate = { ...cs.candidates[0]!, claims: [cs.candidates[0]!.claims[0]!], assumptions: [], normalizationGroup: null }
    const review: Review = {
      reviewId: 'rev_x', candidateId: candidate.candidateId, contextHash: context.contextHash, rubricVersion: '1.0.0',
      scores: { goalAlignment: { score: 4, rationale: 'r', evidenceRefs: [] }, novelty: { score: 3, rationale: 'r', evidenceRefs: [] }, feasibility: { score: 3, rationale: 'r', evidenceRefs: [] }, verifiability: { score: 3, rationale: 'r', evidenceRefs: [] }, riskControl: { score: 3, rationale: 'r', evidenceRefs: [] } },
      weightedScore: 85, verdict: 'experiment', rationale: 'needs validation', evidenceRefs: [], unsupportedClaims: [{ claim: 'unsupported claim', reason: 'no evidence' }],
      verificationItems: [{ item: 'premise', action: 'act', passCriteria: 'pass' }], blockingIssues: [], hardConstraintViolations: [], uncertainties: [], policyAdjustments: [],
    }
    const section = renderCandidateSection({ deltaHashSeed: 'x', candidate, review, context, source: { candidateId: candidate.candidateId, reviewId: review.reviewId, verdict: 'experiment', slot: 'human_selected', title: candidate.title, mechanismGroup: null } })
    expect(section.markdown).toContain('待核对的断言（不得作为事实）')
    expect(section.markdown).toContain('unsupported claim')
    expect(section.markdown).toContain('待验证前提：premise')
    expect(section.markdown).not.toContain('### 推断与理由')
    expect(section.markdown).toContain('机制组 未分组')
    expect(section.markdown).toContain('假设（尚未证实）\n- （无）')
  })
})

describe('pipeline extra branches', () => {
  it('supports confirm decisions, rejects pending-only feedback re-review, and handles force/reject flows', async () => {
    const { runsRoot, runDir } = createExampleRun()
    // already frozen run is rejected again
    expect(() => confirmRunContext(runDir, { confirmedBy: '二次' })).toThrow(/already frozen/)
    // fresh draft with explicit decisions
    const created = createRunContext({ runsRoot: tempDir('confirm-'), runDirName: 'd', briefMarkdown: exampleBrief(), planText: examplePlan() })
    const facts = JSON.parse(fs.readFileSync(path.join(created.runDir, 'context.json'), 'utf8')) as ContextSnapshot
    const fd = facts.facts.map((f) => f.factId); const hd = facts.hardConstraints.map((c) => c.constraintId); const sd = facts.softConstraints.map((c) => c.constraintId)
    const confirmed = confirmRunContext(created.runDir, { confirmedBy: '决定人', approveAll: false, rejectFactIds: [fd[0]!], rejectConstraintIds: [sd[1]!], confirmFactIds: fd.slice(1), confirmHardConstraintIds: hd, confirmSoftConstraintIds: [sd[0]!], statement: '部分确认' })
    expect(confirmed.context.facts.length).toBe(3)
    expect(confirmed.context.softConstraints.length).toBe(1)

    // pending feedback only cannot trigger a re-review
    const explored = await createExploredRun()
    recordFeedbackRun(explored.runDir, { runsRoot: explored.runsRoot, input: { candidateId: 'C01', verificationAction: 'a', actualResult: 'b', status: 'pending', evidenceRefs: [{ source: 'manual' }], recordedBy: '人' } })
    await expect(reviewRun(explored.runDir, { provider: 'mock', runsRoot: explored.runsRoot, withFeedback: true })).rejects.toMatchObject({ code: 'NO_CONCRETE_FEEDBACK' })
    // review with feedback force allowed
    await exploreRun(explored.runDir, { provider: 'mock', runsRoot: explored.runsRoot, force: true, seed: 5 })
    const first = await reviewRun(explored.runDir, { provider: 'mock', runsRoot: explored.runsRoot, seed: 5 })
    expect(first.reviewSet.status).toBe('complete')
    const forcedAgain = await reviewRun(explored.runDir, { provider: 'mock', runsRoot: explored.runsRoot, force: true, seed: 6 })
    expect(forcedAgain.reviewSet.version).toBe(2)
    expect(forcedAgain.reviewSet.previousReviewSetHash).toBe(first.reviewSet.artifactHash)
  })
})
