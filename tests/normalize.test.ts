import { describe, expect, it } from 'vitest'
import { runDivergence } from '../src/domain/divergence/service.js'
import { normalizeCandidates, verifyCandidateSet, NORMALIZATION_POLICY } from '../src/domain/normalize/service.js'
import { buildPromptContext, confirmContext, createContextDraft } from '../src/domain/context/service.js'
import { parseBriefMarkdown } from '../src/domain/context/brief-parser.js'
import { MockLLMClient } from '../src/gateway/mock.js'
import { BudgetManager } from '../src/orchestration/budget.js'
import { defaultBudgetPolicy } from '../src/domain/contracts/budget.js'
import { ContextSnapshotSchema } from '../src/domain/contracts/context.js'
import { CandidateDraftSchema, RawCandidateLogSchema, type RawCandidateLog } from '../src/domain/contracts/candidate.js'
import { hashArtifact } from '../src/domain/shared/canonical.js'
import { exampleBrief, examplePlan, failingClient } from './helpers.js'

async function explored() {
  const brief = parseBriefMarkdown(exampleBrief())
  const draft = createContextDraft({ runId: 'run_norm', brief, briefMarkdown: exampleBrief(), planText: examplePlan() }).snapshot
  const context = confirmContext(draft, { confirmedBy: '确认人', approveAll: true })
  const promptData = buildPromptContext(context, examplePlan())
  const client = new MockLLMClient()
  const budget = new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 20, maxTotalTokens: 500000 })
  const raw = (await runDivergence({ runId: 'run_norm', contextHash: context.contextHash, promptData, client, model: 'mock', budget, seed: 7, contextArtifactHash: context.artifactHash })).artifact
  return { context, promptData, raw, budget, client }
}

function validDraft(title = '新候选', mechanism = '一个完全不同的机制：用事件溯源重放所有状态变更并校验一致性') {
  return {
    title, mechanism, rationale: '因为可以回放并核对，所以可能减少状态不一致。',
    claims: [
      { kind: 'fact', text: '引用事实', factRefs: ['F1'], assumptionRefs: [], evidenceRefs: ['F1'] },
      { kind: 'assumption', text: '一个假设', factRefs: [], assumptionRefs: ['A1'], evidenceRefs: [] },
      { kind: 'validation', text: '待验证', factRefs: [], assumptionRefs: [], evidenceRefs: [] },
    ],
    factRefs: ['F1'], constraintRefs: ['H1', 'S1'],
    assumptions: [{ assumptionId: 'A1', text: '关键前提可验证', validationAction: '做一个小实验' }],
    firstExperiment: '执行一周的最小实验并记录指标', expectedEvidence: ['实验记录'], passCriteria: ['指标达到阈值'], stopSignal: ['出现不可接受风险'],
    expectedBenefit: ['收益'], tradeoffs: ['代价'], riskNotes: ['风险与缓解'],
  }
}

function rawWith(candidates: unknown[], summaryOverrides: Partial<RawCandidateLog['strategies'][number]['summary']> = {}): RawCandidateLog {
  const base = {
    schemaVersion: '1.0.0', artifactType: 'RawCandidateLog', artifactId: 'raw_x', runId: 'run_norm', contextHash: 'a'.repeat(64), createdAt: new Date().toISOString(),
    provider: 'mock', model: 'm', seed: 1,
    strategies: [{ summary: { strategyId: 'contrarian' as const, status: 'ok' as const, attempts: 1, promptId: 'p', promptVersion: '1', promptHash: 'b'.repeat(64), rawCandidateCount: candidates.length, validCount: candidates.length, ...summaryOverrides }, candidates }],
    usage: [],
  }
  return RawCandidateLogSchema.parse({ ...base, artifactHash: hashArtifact(base) })
}

describe('divergence service with the deterministic mock', () => {
  it('produces 12 valid candidates from three independent strategy calls', async () => {
    const { context, raw, budget } = await explored()
    expect(raw.strategies.map((s) => s.summary.strategyId)).toEqual(['contrarian', 'analogy', 'premortem'])
    expect(raw.strategies.every((s) => s.summary.status === 'ok' && s.summary.attempts === 1 && s.candidates.length === 4)).toBe(true)
    expect(raw.strategies.map((s) => s.summary.promptId)).toEqual(['diverge.contrarian', 'diverge.analogy', 'diverge.premortem'])
    expect(raw.seed).toBe(7)
    expect(budget.snapshot().requests).toBe(3)
    const set = normalizeCandidates({ raw, context })
    expect(set.status).toBe('complete')
    expect(set.candidates.length).toBe(12)
    expect(set.counts).toMatchObject({ raw: 12, accepted: 12, duplicates: 0, rejected: 0 })
    expect(set.candidates.map((c) => c.candidateId)).toEqual(Array.from({ length: 12 }, (_, i) => `C${String(i + 1).padStart(2, '0')}`))
    expect(set.candidates.every((c) => c.normalizationGroup !== null && c.claims.every((k) => k.sourceCandidateId === c.candidateId))).toBe(true)
    expect(verifyCandidateSet(set, context)).toEqual({ ok: true, problems: [] })
    expect(set.provenance.prompts.length).toBe(3)
    expect(NORMALIZATION_POLICY.version).toBe('1.0.0')
    // deterministic mock: same request twice gives the same candidate titles
    const brief = parseBriefMarkdown(exampleBrief())
    const ctx2 = confirmContext(createContextDraft({ runId: 'r2', brief, planText: examplePlan() }).snapshot, { confirmedBy: 'x', approveAll: true })
    const raw2 = (await runDivergence({ runId: 'r2', contextHash: ctx2.contextHash, promptData: buildPromptContext(ctx2, examplePlan()), client: new MockLLMClient(), model: 'mock', budget: new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 10 }), seed: 3, contextArtifactHash: ctx2.artifactHash })).artifact
    expect(raw2.strategies[0]?.candidates.map((c) => (c as { title: string }).title)).toEqual(raw.strategies[0]?.candidates.map((c) => (c as { title: string }).title))
  })

  it('marks incomplete and records errors when strategies fail or return malformed/truncated output', async () => {
    const brief = parseBriefMarkdown(exampleBrief())
    const ctx = confirmContext(createContextDraft({ runId: 'r', brief, planText: examplePlan() }).snapshot, { confirmedBy: 'x', approveAll: true })
    const broken = failingClient({ rawText: '{"candidates":[{"title":"缺字段"', status: 'ok' })
    const raw = (await runDivergence({ runId: 'r', contextHash: ctx.contextHash, promptData: buildPromptContext(ctx, examplePlan()), client: broken, model: 'x', budget: new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 20, maxRetries: 0 }), seed: 1, repairAttempts: 1, contextArtifactHash: ctx.artifactHash })).artifact
    expect(raw.strategies.every((s) => s.summary.status === 'invalid_output' && s.summary.attempts === 2)).toBe(true)
    expect(raw.strategies.every((s) => s.summary.error?.includes('not valid JSON') || s.summary.error?.includes('no candidates'))).toBe(true)
    const set = normalizeCandidates({ raw, context: ctx })
    expect(set.status).toBe('incomplete')
    expect(set.candidates.length).toBe(0)
    expect(set.incompleteReason).toContain('不虚构')
    expect(set.rejected).toEqual([])
  })

  it('handles provider error statuses, envelopes with wrong shape, zero candidates and non-object outputs', async () => {
    const brief = parseBriefMarkdown(exampleBrief())
    const ctx = confirmContext(createContextDraft({ runId: 'r', brief, planText: examplePlan() }).snapshot, { confirmedBy: 'x', approveAll: true })
    const promptData = buildPromptContext(ctx, examplePlan())
    const errRaw = (await runDivergence({ runId: 'r', contextHash: ctx.contextHash, promptData, client: failingClient({ status: 'error', rawText: null, error: { code: 'X', message: 'boom', retryable: false } }), model: 'x', budget: new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 5, maxRetries: 0 }), seed: 1, repairAttempts: 0, contextArtifactHash: ctx.artifactHash })).artifact
    expect(errRaw.strategies.every((s) => s.summary.status === 'failed' && s.summary.error?.includes('X: boom'))).toBe(true)
    const wrongEnvelope = (await runDivergence({ runId: 'r', contextHash: ctx.contextHash, promptData, client: failingClient({ rawText: '{"items":[]}' }), model: 'x', budget: new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 5, maxRetries: 0 }), seed: 1, repairAttempts: 0, contextArtifactHash: ctx.artifactHash })).artifact
    expect(wrongEnvelope.strategies.every((s) => s.summary.status === 'invalid_output' && s.summary.error?.includes('"candidates" array'))).toBe(true)
    const partial = (await runDivergence({ runId: 'r', contextHash: ctx.contextHash, promptData, client: failingClient({ rawText: JSON.stringify({ candidates: [validDraft(), 'junk'] }) }), model: 'x', budget: new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 20, maxRetries: 0 }), seed: 1, repairAttempts: 1, contextArtifactHash: ctx.artifactHash })).artifact
    expect(partial.strategies[0]?.summary.status).toBe('ok')
    expect(partial.strategies[0]?.summary.rawCandidateCount).toBe(4)
    const cancelled = (await runDivergence({ runId: 'r', contextHash: ctx.contextHash, promptData, client: failingClient({ status: 'cancelled', rawText: null, error: { code: 'CANCELLED', message: 'cancelled', retryable: false } }), model: 'x', budget: new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 5, maxRetries: 0 }), seed: 1, repairAttempts: 1, contextArtifactHash: ctx.artifactHash })).artifact
    expect(cancelled.strategies.every((s) => s.summary.status === 'failed' && s.summary.attempts === 1)).toBe(true)
    // cancelled before any call via AbortSignal
    const controller = new AbortController(); controller.abort()
    const aborted = (await runDivergence({ runId: 'r', contextHash: ctx.contextHash, promptData, client: new MockLLMClient(), model: 'x', budget: new BudgetManager({ ...defaultBudgetPolicy(), maxRequests: 5 }), seed: 1, signal: controller.signal, contextArtifactHash: ctx.artifactHash })).artifact
    expect(aborted.strategies.every((s) => s.summary.attempts === 0 && s.candidates.length === 0)).toBe(true)
  })
})

describe('normalizer validation, deduplication and grouping', () => {
  it('rejects invalid candidates with explicit reasons and keeps originals for audit', async () => {
    const brief = parseBriefMarkdown(exampleBrief())
    const context = confirmContext(createContextDraft({ runId: 'run_norm', brief, planText: examplePlan() }).snapshot, { confirmedBy: 'x', approveAll: true })
    const cases: Array<[string, unknown, RegExp]> = [
      ['missing fields', { title: 'x' }, /title|mechanism/],
      ['unknown fact', { ...validDraft(), factRefs: ['F999'] }, /unknown or unconfirmed fact: F999/],
      ['unknown constraint', { ...validDraft(), constraintRefs: ['H1', 'Z9'] }, /unknown constraint: Z9/],
      ['no hard constraint acknowledged', { ...validDraft(), constraintRefs: ['S1'] }, /does not acknowledge any confirmed hard constraint/],
      ['fact claim without refs', { ...validDraft(), claims: [{ kind: 'fact', text: 'x', factRefs: [], assumptionRefs: [], evidenceRefs: [] }] }, /must cite at least one confirmed factId/],
      ['assumption claim without refs', { ...validDraft(), claims: [{ kind: 'assumption', text: 'x', factRefs: [], assumptionRefs: [], evidenceRefs: [] }] }, /must reference an assumption/],
      ['unknown assumption ref', { ...validDraft(), claims: [{ kind: 'inference', text: 'x', factRefs: [], assumptionRefs: ['NOPE'], evidenceRefs: [] }] }, /unknown assumption: NOPE/],
      ['unknown evidence ref', { ...validDraft(), claims: [{ kind: 'risk', text: 'x', factRefs: [], assumptionRefs: [], evidenceRefs: ['NOPE'] }] }, /unknown evidence\/source id: NOPE/],
      ['duplicate candidate assumption ids', { ...validDraft(), assumptions: [{ assumptionId: 'A1', text: 'a' }, { assumptionId: 'A1', text: 'b' }] }, /duplicate candidate assumption id: A1/],
    ]
    for (const [label, candidate, pattern] of cases) {
      const raw = rawWith([candidate])
      const set = normalizeCandidates({ raw, context })
      expect(set.status, label).toBe('incomplete')
      expect(set.candidates.length, label).toBe(0)
      expect(set.rejected.length, label).toBe(1)
      expect(set.rejected[0]!.reasons.join(' '), label).toMatch(pattern)
    }
    // Schema validation inside CandidateDraftSchema accepts valid drafts (all fields required).
    expect(CandidateDraftSchema.safeParse(validDraft()).success).toBe(true)
  })

  it('deduplicates near-identical candidates while keeping distinct mechanisms and groups similar ones', () => {
    const brief = parseBriefMarkdown(exampleBrief())
    const context = confirmContext(createContextDraft({ runId: 'run_norm', brief, planText: examplePlan() }).snapshot, { confirmedBy: 'x', approveAll: true })
    const a = validDraft('方案甲：事件日志', '用只追加的事件日志保存每次变更，并用重放来校验状态。')
    const exactCopy = JSON.parse(JSON.stringify(a)) as ReturnType<typeof validDraft>
    const similar = validDraft('方案甲：事件日志（改写）', '用只追加的事件日志保存每次变更，并通过重放校验状态。')
    const related = {
      ...validDraft('方案乙：快照校验', '用只追加的事件日志保存每次变更，并用定期快照校验状态。'),
      rationale: '定期生成状态快照，出现异常时从最近快照恢复并核对校验和。',
    }
    const different = validDraft('方案丙：端到端金丝雀发布', '把发布拆成小批次，用金丝雀指标自动决定继续或回滚。')
    const set = normalizeCandidates({ raw: rawWith([a, exactCopy, similar, related, different]), context })
    expect(set.counts).toMatchObject({ raw: 5, validStructure: 5, accepted: 3, duplicates: 2 })
    expect(set.duplicates.every((d) => d.duplicateOf === 'C01' && d.similarity === 1 || d.similarity > 0.6)).toBe(true)
    expect(set.duplicates[0]).toMatchObject({ candidateId: 'R02', duplicateOf: 'C01', similarity: 1 })
    expect(set.candidates.map((c) => c.title)).toEqual(['方案甲：事件日志', '方案乙：快照校验', '方案丙：端到端金丝雀发布'])
    // related mechanism (threshold 0.5) should share a group with C01
    expect(set.candidates[0]!.normalizationGroup).toBe(set.candidates[1]!.normalizationGroup)
    expect(set.candidates[2]!.normalizationGroup).not.toBe(set.candidates[0]!.normalizationGroup)
    expect(set.groups.length).toBe(2)
    expect(set.groups[0]!.candidateIds.length).toBe(2)
    expect(set.groups[0]!.representativeMechanism).toContain('事件日志')
    // Lower threshold accepts more; custom thresholds are reflected in the artifact policy.
    const strict = normalizeCandidates({ raw: rawWith([a, related]), context, similarityThreshold: 0.99, groupingThreshold: 0.99 })
    expect(strict.normalizationPolicy.similarityThreshold).toBe(0.99)
    expect(strict.candidates.length).toBe(2)
    expect(strict.groups.length).toBe(2)
  })

  it('can reach complete status when enough valid candidates are present and detects tampered sets', () => {
    const brief = parseBriefMarkdown(exampleBrief())
    const context = confirmContext(createContextDraft({ runId: 'run_norm', brief, planText: examplePlan() }).snapshot, { confirmedBy: 'x', approveAll: true })
    const themes = ['事件回放核对', '金丝雀灰度', '影子流量比对', '消费者契约验证', '按时间分片归档', '双写一致性核对', '只读副本压测', '功能开关回滚']
    const many = themes.map((theme, i) => ({
      ...validDraft(`独立方案${i}：${theme}`, `${theme}机制：通过${theme}的独特步骤改变默认路径，重点解决编号${i}场景。`),
      rationale: `${theme}的因果推理：若前提成立，编号${i}的瓶颈会被缓解。`,
    }))
    const set = normalizeCandidates({ raw: rawWith(many), context, similarityThreshold: 0.99 })
    expect(set.status).toBe('complete')
    expect(set.candidates.length).toBe(8)
    expect(verifyCandidateSet({ ...set, candidates: [] }).ok).toBe(false)
    expect(verifyCandidateSet({ ...set, contextHash: '0'.repeat(64) }, context).problems.join(' ')).toContain('contextHash')
  })
})
