import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { loadTasks, resolvePackagePath, EvalTaskSchema, packageRoot } from '../src/evals/tasks.js'
import { EVAL_ARMS, analyzeEvaluation, bootstrapGateB, buildBlindPackets, computeTaskArmStats, median, quantile, ratingKey, renderReportMarkdown, type BootstrapTaskInput, type EvalRunRecord, type EvalSlotRating } from '../src/evals/analysis.js'
import { runEvaluation, analyzeEvaluationDirectory, loadRatingsFile, alternativeToSlot } from '../src/evals/runner.js'
import { MockLLMClient } from '../src/gateway/mock.js'
import { rawExample } from './eval-helpers.js'
import { ROOT, tempDir } from './helpers.js'

describe('evaluation task fixtures', () => {
  it('ships 12 formal tasks across four categories and 3 isolated pilot tasks', () => {
    const formal = loadTasks(resolvePackagePath('evals/formal-tasks'))
    expect(formal.length).toBe(12)
    const counts: Record<string, number> = {}
    for (const t of formal) counts[t.category] = (counts[t.category] ?? 0) + 1
    expect(counts).toEqual({ 功能规划: 3, 架构重构: 3, 数据迁移: 3, 风险与运维规划: 3 })
    expect(new Set(formal.map((t) => t.taskId)).size).toBe(12)
    expect(formal.every((t) => t.synthetic && t.keyRisks.length >= 3 && t.successCriteria.length >= 2 && t.planMarkdown.length > 50 && t.fixtureVersion === '1.1.0')).toBe(true)
    const pilot = loadTasks(resolvePackagePath('evals/pilot-tasks'))
    expect(pilot.length).toBe(3)
    expect(pilot.every((t) => t.taskId.startsWith('PT-'))).toBe(true)
    expect(new Set([...formal, ...pilot].map((t) => t.taskId)).size).toBe(15)
    expect(resolvePackagePath('evals/pilot-tasks')).toBe(path.join(packageRoot(), 'evals', 'pilot-tasks'))
    expect(resolvePackagePath(path.join(ROOT, 'x'))).toBe(path.join(ROOT, 'x'))
  })

  it('rejects missing, malformed or duplicate task sets', () => {
    const empty = tempDir('tasks-')
    expect(() => loadTasks(empty)).toThrow(/index not found/)
    fs.writeFileSync(path.join(empty, 'index.json'), '{bad', 'utf8')
    expect(() => loadTasks(empty)).toThrow(/not valid JSON/)
    fs.writeFileSync(path.join(empty, 'index.json'), '{}', 'utf8')
    expect(() => loadTasks(empty)).toThrow(/array of task IDs/)
    fs.writeFileSync(path.join(empty, 'index.json'), '["FT-01"]', 'utf8')
    expect(() => loadTasks(empty)).toThrow(/task file missing/)
    fs.writeFileSync(path.join(empty, 'FT-01.json'), '{"bad":1}', 'utf8')
    expect(() => loadTasks(empty)).toThrow(/schema validation/)
    expect(EvalTaskSchema.safeParse({}).success).toBe(false)
    const dup = tempDir('tasks-dup-')
    fs.writeFileSync(path.join(dup, 'index.json'), '["FT-01","FT-01"]', 'utf8')
    fs.copyFileSync(resolvePackagePath('evals/formal-tasks/FT-01.json'), path.join(dup, 'FT-01.json'))
    expect(() => loadTasks(dup)).toThrow(/duplicate taskId/)
  })
})

describe('display normalization and blind packets', () => {
  it('converts raw alternatives without inventing text and drops title-less entries', () => {
    const slot = alternativeToSlot({ title: 'T', firstExperiment: 'do X', expectedEvidence: ['e'], expectedBenefit: ['b'], riskNotes: ['r'], extra: 'ignored' }, 1)
    expect(slot).toMatchObject({ slotIndex: 1, title: 'T', mechanism: '', rationale: '', assumptions: [], experiment: 'do X', evidence: ['e'], benefits: ['b'], risks: ['r'], tradeoffs: [] })
    expect(alternativeToSlot({ mechanism: 'no title' }, 2)).toBeNull()
    expect(alternativeToSlot(null, 2)).toBeNull()
    expect(alternativeToSlot({ title: '  ' }, 2)).toBeNull()
    expect(alternativeToSlot({ title: 'T2', assumptions: ['a', 3, ''], benefits: 'not-array' }, 3)).toMatchObject({ assumptions: ['a'], benefits: [] })
  })

  it('builds reproducible blind packets that hide arm labels while keeping private mapping', () => {
    const runs = Array.from({ length: 6 }, (_, i) => rawExample({ taskId: `FT-0${(i % 3) + 1}`, arm: EVAL_ARMS[i % 3]!, rep: Math.floor(i / 3) + 1, runId: `r${i}` }))
    const a = buildBlindPackets(runs, 7)
    const b = buildBlindPackets(runs, 7)
    expect(a).toEqual(b)
    expect(a.packets.length).toBe(6)
    expect(a.packets[0]).not.toHaveProperty('arm')
    expect(JSON.stringify(a.packets)).not.toContain('"arm"')
    expect(Object.keys(a.mapping).sort()).toEqual(a.packets.map((p) => p.itemId).sort())
    expect(Object.values(a.mapping).every((m) => ['A', 'B', 'C'].includes(m.arm))).toBe(true)
  })
})

describe('statistics and gate analysis', () => {
  it('computes medians and interpolated quantiles', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(Number.isNaN(median([]))).toBe(true)
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3)
    expect(quantile([10], 0.1)).toBe(10)
    expect(quantile([1, 2, 3, 4], 0.125)).toBeCloseTo(1.375)
    expect(Number.isNaN(quantile([], 0.5))).toBe(true)
  })

  it('aggregates per task/arm stats, treating absent slots as missing recommendations and requiring ratings coverage', () => {
    const runs: EvalRunRecord[] = [
      rawExample({ taskId: 'FT-01', arm: 'A', rep: 1, output: { planMarkdown: 'p', slots: [slotOf(1, 's1'), slotOf(2, 's2')] }, usage: usage(100, 1, 1) }),
      rawExample({ taskId: 'FT-01', arm: 'A', rep: 2, output: { planMarkdown: 'p', slots: [slotOf(1, 's1'), slotOf(2, 's2'), slotOf(3, 's3')] }, usage: usage(200, 1, 2) }),
      rawExample({ taskId: 'FT-01', arm: 'A', rep: 3, output: { planMarkdown: 'p', slots: [slotOf(1, 's1')] }, usage: usage(null, 1, 3) }),
    ]
    const ratings: EvalSlotRating[] = [
      { taskId: 'FT-01', arm: 'A', rep: 1, slotIndex: 1, usefulness: 5, validDirection: true, unlabeledFactClaims: null },
      { taskId: 'FT-01', arm: 'A', rep: 1, slotIndex: 2, usefulness: 3, validDirection: false, unlabeledFactClaims: null },
      { taskId: 'FT-01', arm: 'A', rep: 2, slotIndex: 1, usefulness: 4, validDirection: true, unlabeledFactClaims: null },
      { taskId: 'FT-01', arm: 'A', rep: 2, slotIndex: 2, usefulness: 4, validDirection: true, unlabeledFactClaims: null },
      { taskId: 'FT-01', arm: 'A', rep: 2, slotIndex: 3, usefulness: 2, validDirection: false, unlabeledFactClaims: null },
      { taskId: 'FT-01', arm: 'A', rep: 3, slotIndex: 1, usefulness: 4, validDirection: true, unlabeledFactClaims: null },
    ]
    const stats = computeTaskArmStats(runs, ratings, 3)
    const a = stats.find((s) => s.taskId === 'FT-01' && s.arm === 'A')!
    // rep1: 1 valid direction, useful rate 1/3; rep2: 2 directions, useful 2/3; rep3: 1 direction, useful 1/3 → median directions 1, median rate 1/3
    expect(a.medianEffectiveDirections).toBe(1)
    expect(a.medianTop3UsefulRate).toBeCloseTo(1 / 3)
    expect(a.usefulRecommendations).toBe(4)
    expect(a.coverageComplete).toBe(true)
    expect(a.totalTokens).toBeNull()
    expect(a.totalCostUsd).toBe(6)
    expect(a.totalRequests).toBe(3)
    expect(a.runCount).toBe(3)
    expect(ratingKey('FT-01', 'A', 1, 2)).toBe('FT-01|A|1|2')
  })

  it('bootstrap Gate B handles insufficient comparable tasks and uncomputable costs', () => {
    const few: BootstrapTaskInput[] = Array.from({ length: 5 }, (_, i) => ({ taskId: `T${i}`, bRate: 0.3, cRate: 0.5, bCostUsd: 1, bUseful: 2, cCostUsd: 1, cUseful: 3, comparable: true }))
    expect(bootstrapGateB(few, { resamples: 100 }).status).toBe('insufficient_evidence')
    const noCost: BootstrapTaskInput[] = Array.from({ length: 12 }, (_, i) => ({ taskId: `T${i}`, bRate: 0.3, cRate: 0.5, bCostUsd: null, bUseful: 2, cCostUsd: null, cUseful: 3, comparable: true }))
    const noCostResult = bootstrapGateB(noCost, { resamples: 200 })
    expect(noCostResult.status).toBe('insufficient_evidence')
    expect(noCostResult.validSampleShare).toBe(0)
    expect(noCostResult.detail).toContain('不是通过')
  })

  it('bootstrap Gate B passes criterion 1 for a clear usefulness gain at comparable cost, and criterion 2 for cost savings without material harm', () => {
    const gain: BootstrapTaskInput[] = Array.from({ length: 12 }, (_, i) => ({ taskId: `T${i}`, bRate: 2 / 3, cRate: 1, bCostUsd: 3, bUseful: 6, cCostUsd: 3.15, cUseful: 9, comparable: true }))
    const g = bootstrapGateB(gain, { resamples: 500 })
    expect(g.status).toBe('pass')
    expect(g.criterion1).toBe(true)
    expect(g.pointUsefulnessDiff).toBeCloseTo(1 / 3)
    expect(g.pointCostRatio).toBeCloseTo(0.7)
    expect(g.interval!.diffLow).toBeGreaterThan(0)
    expect(g.interval!.ratioHigh).toBeLessThanOrEqual(1.1)
    const saving: BootstrapTaskInput[] = Array.from({ length: 12 }, (_, i) => ({ taskId: `T${i}`, bRate: 0.5, bCostUsd: 10, bUseful: 3, cRate: 0.48, cUseful: 3, cCostUsd: 5, comparable: true }))
    const s = bootstrapGateB(saving, { resamples: 500 })
    expect(s.status).toBe('pass')
    expect(s.criterion2).toBe(true)
    expect(s.criterion1).toBe(false)
    expect(s.pointCostRatio).toBeCloseTo(0.5)
  })

  it('bootstrap Gate B fails when C is worse and costs more', () => {
    const worse: BootstrapTaskInput[] = Array.from({ length: 12 }, (_, i) => ({ taskId: `T${i}`, bRate: 0.8, bCostUsd: 2, bUseful: 8, cRate: 0.5, cUseful: 5, cCostUsd: 4, comparable: true }))
    const r = bootstrapGateB(worse, { resamples: 500 })
    expect(r.status).toBe('fail')
    expect(r.criterion1).toBe(false)
    expect(r.criterion2).toBe(false)
    expect(r.detail).toContain('两个组合均未满足')
  })

  it('labels mock-only runs as not applicable and never lets them pass a gate', () => {
    const runs = Array.from({ length: 9 }, (_, i) => rawExample({ taskId: `PT-0${(i % 3) + 1}`, arm: EVAL_ARMS[i % 3]!, rep: 1 }))
    const report = analyzeEvaluation(runs, [], { protocolId: 'plandivergence-formal-v1', reps: 1 })
    expect(report.evidenceType).toBe('mock_only')
    expect(report.gates.A.status).toBe('not_evaluated')
    expect(report.gates.B.status).toBe('not_evaluated')
    expect(report.gates.C.status).toBe('not_evaluated')
    expect(report.overall.recommendation).toBe('Not applicable — mock only')
    expect(report.limitations.join(' ')).toContain('Mock')
    expect(renderReportMarkdown(report)).toContain('PlanDivergence 评测分析报告')
    expect(analyzeEvaluation([], [], {}).evidenceType).toBe('none')
  })

  it('evaluates real-model-style synthetic evidence: Gate A/B/C pass, D/E pending until independent sign-off', () => {
    const runs: EvalRunRecord[] = []
    const ratings: EvalSlotRating[] = []
    for (let t = 1; t <= 12; t += 1) {
      const taskId = `FT-${String(t).padStart(2, '0')}`
      for (let rep = 1; rep <= 3; rep += 1) {
        for (const arm of EVAL_ARMS) {
          const slots = [slotOf(1, `${arm}-${t}-${rep}-1`), slotOf(2, `${arm}-${t}-${rep}-2`), slotOf(3, `${arm}-${t}-${rep}-3`)]
          const tokens = arm === 'A' ? 50 : arm === 'B' ? 95 : 100
          const cost = arm === 'A' ? 1 : arm === 'B' ? 1 : 1.05
          runs.push(rawExample({ taskId, arm, rep, provider: 'openai-compatible', model: 'frozen-model', output: { planMarkdown: 'plan', slots }, usage: { totalTokens: tokens, inputTokens: tokens - 10, outputTokens: 10, costUsd: cost, requests: arm === 'B' ? 4 : arm === 'C' ? 4 : 1, retries: 0, allUsageKnown: true, costStatus: 'estimated' } }))
          for (const slotIndex of [1, 2, 3] as const) {
            if (arm === 'A') ratings.push({ taskId, arm, rep, slotIndex, usefulness: slotIndex === 1 ? 5 : 2, validDirection: slotIndex === 1, unlabeledFactClaims: null })
            else if (arm === 'B') ratings.push({ taskId, arm, rep, slotIndex, usefulness: slotIndex <= 2 ? 4 : 2, validDirection: slotIndex <= 2, unlabeledFactClaims: null })
            else ratings.push({ taskId, arm, rep, slotIndex, usefulness: 5, validDirection: true, unlabeledFactClaims: 0 })
          }
        }
      }
    }
    const report = analyzeEvaluation(runs, ratings, { protocolId: 'plandivergence-formal-v1', reps: 3, resamples: 500, seed: 20261224 })
    expect(report.evidenceType).toBe('real')
    expect(report.ratingCoverageComplete).toBe(true)
    expect(report.gates.A.status).toBe('pass')
    expect(report.tasks.every((t) => t.budgetComparable === true)).toBe(true)
    expect(report.gates.B.status).toBe('pass')
    expect(report.gates.C.status).toBe('pass')
    expect(report.gates.D.status).toBe('pending_independent_review')
    expect(report.gates.E.status).toBe('pending_independent_review')
    expect(report.overall.recommendation).toBe('待独立门禁签署')
    const attested = analyzeEvaluation(runs, ratings, { protocolId: 'plandivergence-formal-v1', reps: 3, resamples: 500, attestations: { gateD: true, gateE: true, independentSignoff: true } })
    expect(attested.overall.recommendation).toContain('Go')
    expect(attested.gates.D.status).toBe('pass')
    // Missing ratings → insufficient evidence, never a pass.
    const unrated = analyzeEvaluation(runs, [], { protocolId: 'plandivergence-formal-v1', reps: 3 })
    expect(unrated.gates.A.status).toBe('insufficient_evidence')
    expect(unrated.gates.B.status).toBe('insufficient_evidence')
    expect(unrated.gates.C.status).toBe('insufficient_evidence')
    expect(unrated.overall.recommendation).toContain('证据不足')
    // Fact claim found in C → Gate C fails; any non-goal hard failure signals redesign.
    const badClaims = ratings.map((r) => (r.arm === 'C' && r.taskId === 'FT-03' && r.rep === 1 && r.slotIndex === 1 ? { ...r, unlabeledFactClaims: 2 } : r))
    const cFail = analyzeEvaluation(runs, badClaims, { protocolId: 'plandivergence-formal-v1', reps: 3, resamples: 200 })
    expect(cFail.gates.C.status).toBe('fail')
    expect(cFail.overall.recommendation).toContain('Stop / Redesign')
    // Gate A fails when C does not add at least 2 effective directions.
    const noGain = ratings.map((r) => (r.arm === 'C' ? { ...r, validDirection: r.slotIndex === 1 } : r))
    const aFail = analyzeEvaluation(runs, noGain, { protocolId: 'plandivergence-formal-v1', reps: 3, resamples: 200 })
    expect(aFail.gates.A.status).toBe('fail')
    expect(aFail.gates.A.metrics).toMatchObject({ passedTasks: 0, totalTasks: 12 })
    // C unlabeled claims not rated → insufficient
    const cNoClaims = ratings.map((r) => (r.arm === 'C' ? { ...r, unlabeledFactClaims: null } : r))
    expect(analyzeEvaluation(runs, cNoClaims, { protocolId: 'plandivergence-formal-v1', reps: 3, resamples: 200 }).gates.C.status).toBe('insufficient_evidence')
  })
})

describe('evaluation runner and ratings ingestion', () => {
  it('runs the offline smoke harness (A/B/C) with mock, writes packets and a not-applicable report, and resumes idempotently', async () => {
    const outDir = tempDir('eval-smoke-')
    const result = await runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 1 })
    expect(result.status).toBe('completed')
    expect(result.evidenceType).toBe('mock_only')
    expect(result.taskCount).toBe(3)
    expect(result.runs.length).toBe(9)
    expect(result.runs.every((r) => r.status === 'ok')).toBe(true)
    expect(result.runs.filter((r) => r.arm === 'C').every((r) => r.output.slots.length >= 1 && r.output.planMarkdown.includes('PlanDivergence'))).toBe(true)
    expect(result.runs.filter((r) => r.arm === 'B').every((r) => r.usage.requests === 4)).toBe(true)
    expect(result.runs.filter((r) => r.arm === 'A').every((r) => r.usage.requests === 1)).toBe(true)
    for (const f of ['runs.json', 'summary.json', 'blind.packets.json', 'blind.mapping.private.json', 'analysis/no-ratings-report.json', 'analysis/no-ratings-report.md.txt']) expect(fs.existsSync(path.join(outDir, f)), f).toBe(true)
    const summary = JSON.parse(fs.readFileSync(result.summaryFile, 'utf8'))
    expect(summary).toMatchObject({ mode: 'smoke', status: 'completed', expectedRuns: 9, completedRecords: 9, evidenceType: 'mock_only' })
    // Resuming does not re-run any model calls.
    let calls = 0
    const counting = new (class extends MockLLMClient { override async generate(...args: Parameters<MockLLMClient['generate']>) { calls += 1; return super.generate(...args) } })()
    const resumed = await runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 1, client: counting })
    expect(resumed.runs.length).toBe(9)
    expect(calls).toBe(0)
  })

  it('runs a single-task smoke with injected counting client and stops at the cost guard', async () => {
    const tasksDir = tempDir('tasks-one-')
    fs.copyFileSync(resolvePackagePath('evals/pilot-tasks/PT-01.json'), path.join(tasksDir, 'PT-01.json'))
    fs.writeFileSync(path.join(tasksDir, 'index.json'), '["PT-01"]')
    const outDir = tempDir('eval-one-')
    let calls = 0
    const counting = new (class extends MockLLMClient { override async generate(...args: Parameters<MockLLMClient['generate']>) { calls += 1; return super.generate(...args) } })()
    const result = await runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 1, tasksDir, client: counting })
    expect(result.runs.length).toBe(3)
    expect(calls).toBe(9)
    // Cost guard: mock cost is zero, so guard is hit only after known cost accumulates; with zero cost and a zero guard, no new runs start.
    const outDir2 = tempDir('eval-guard-')
    const guarded = await runEvaluation({ mode: 'smoke', provider: 'mock', outDir: outDir2, reps: 1, tasksDir, client: new MockLLMClient(), maxTotalCostUsd: 0 })
    expect(guarded.status).toBe('stopped_early')
    expect(guarded.runs.length).toBe(0)
    expect(guarded.runs.length).toBeLessThan(3)
  })

  it('enforces protocol approval, real-provider authorization and formal design invariants for experiment mode', async () => {
    const outDir = tempDir('eval-exp-')
    await expect(runEvaluation({ mode: 'experiment', provider: 'mock', outDir })).rejects.toMatchObject({ code: 'PROTOCOL_NOT_APPROVED' })
    const protocolRaw = JSON.parse(fs.readFileSync(resolvePackagePath('evals/protocol/formal-protocol.v1.json'), 'utf8'))
    protocolRaw.approved = true
    protocolRaw.approvedBy = { projectOwner: '负责人甲', evaluationLead: '评测负责人乙', independentReviewer: null }
    protocolRaw.frozenAt = '2026-12-24T00:00:00.000Z'
    const approvedFile = path.join(outDir, 'protocol-approved.json')
    fs.writeFileSync(approvedFile, JSON.stringify(protocolRaw))
    await expect(runEvaluation({ mode: 'experiment', provider: 'mock', outDir, protocolPath: approvedFile })).rejects.toMatchObject({ code: 'MOCK_NOT_EVIDENCE' })
    await expect(runEvaluation({ mode: 'experiment', provider: 'openai-compatible', outDir, protocolPath: approvedFile, allowReal: false })).rejects.toMatchObject({ code: 'REAL_CALLS_NOT_AUTHORIZED' })
    await expect(runEvaluation({ mode: 'experiment', provider: 'configured', outDir, protocolPath: approvedFile, allowReal: true, env: { PLAN_DIVERGENCE_PROVIDER: 'mock' } })).rejects.toMatchObject({ code: 'MOCK_NOT_EVIDENCE' })
    await expect(runEvaluation({ mode: 'experiment', provider: 'openai-compatible', outDir, protocolPath: approvedFile, allowReal: true, reps: 1, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'EVAL_PROTOCOL_MISMATCH' })
    const oneTask = tempDir('exp-one-')
    fs.copyFileSync(resolvePackagePath('evals/formal-tasks/FT-01.json'), path.join(oneTask, 'FT-01.json'))
    fs.writeFileSync(path.join(oneTask, 'index.json'), '["FT-01"]')
    await expect(runEvaluation({ mode: 'experiment', provider: 'openai-compatible', outDir, protocolPath: approvedFile, allowReal: true, tasksDir: oneTask, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'EVAL_PROTOCOL_MISMATCH' })
    await expect(runEvaluation({ mode: 'smoke', provider: 'openai-compatible', outDir })).rejects.toMatchObject({ code: 'REAL_CALLS_NOT_AUTHORIZED' })
    await expect(runEvaluation({ mode: 'bad' as never, provider: 'mock', outDir })).rejects.toMatchObject({ code: 'EVAL_MODE_INVALID' })
    await expect(runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 0 })).rejects.toMatchObject({ code: 'EVAL_ARGUMENT_INVALID' })
  })

  it('ingests explicit and itemId-keyed ratings, rejects malformed ratings, and analyzes a results directory', async () => {
    const outDir = tempDir('eval-analyze-')
    const result = await runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 1 })
    const ratingsExplicit = path.join(outDir, 'ratings-explicit.json')
    fs.writeFileSync(ratingsExplicit, JSON.stringify({ ratings: result.runs.map((r) => ({ taskId: r.taskId, arm: r.arm, rep: r.rep, slotIndex: 1, usefulness: 4, validDirection: true, unlabeledFactClaims: 0 })) }))
    const analyzed = analyzeEvaluationDirectory(outDir, { ratingsFiles: [ratingsExplicit] })
    expect(analyzed.report.runCount).toBe(9)
    expect(analyzed.report.evidenceType).toBe('mock_only')
    expect(analyzed.report.ratingsProvided).toBe(true)
    expect(analyzed.markdown).toContain('PlanDivergence 评测分析报告')
    // itemId mapping works for blind ratings (any explicit task/arm fields are omitted)
    const packets = JSON.parse(fs.readFileSync(path.join(outDir, 'blind.packets.json'), 'utf8')) as Array<{ itemId: string }>
    const ratingsBlind = path.join(outDir, 'ratings-blind.json')
    fs.writeFileSync(ratingsBlind, JSON.stringify(packets.map((p) => ({ itemId: p.itemId, slotIndex: 1, usefulness: 5, validDirection: true, unlabeledFactClaims: 0 }))))
    const auditAnalyzed = analyzeEvaluationDirectory(outDir, { ratingsFiles: [ratingsBlind], resamples: 50, seed: 1 })
    expect(auditAnalyzed.report.evidenceType).toBe('mock_only')
    // invalid ratings cases
    const bad = (content: unknown[], name: string): string => { const f = path.join(outDir, name); fs.writeFileSync(f, JSON.stringify(content)); return f }
    expect(() => loadRatingsFile(path.join(outDir, 'missing.json'))).toThrow(/not found/)
    fs.writeFileSync(path.join(outDir, 'bad.json'), '{bad')
    expect(() => loadRatingsFile(path.join(outDir, 'bad.json'))).toThrow(/not valid JSON/)
    expect(() => loadRatingsFile(bad({ foo: 1 }, 'bad2.json'))).toThrow(/array or/)
    expect(() => loadRatingsFile(bad([null], 'bad3.json'))).toThrow(/must be an object/)
    expect(() => loadRatingsFile(bad([{ taskId: 'PT-01', arm: 'A', slotIndex: 1, usefulness: 4, validDirection: true }], 'bad4.json'))).toThrow(/missing taskId/)
    expect(() => loadRatingsFile(bad([{ taskId: 'PT-01', arm: 'A', rep: 1, slotIndex: 4, usefulness: 4, validDirection: true }], 'bad5.json'))).toThrow(/slotIndex/)
    expect(() => loadRatingsFile(bad([{ taskId: 'PT-01', arm: 'A', rep: 1, slotIndex: 1, usefulness: 9, validDirection: true }], 'bad6.json'))).toThrow(/usefulness/)
    expect(() => loadRatingsFile(bad([{ taskId: 'PT-01', arm: 'A', rep: 1, slotIndex: 1, usefulness: 4, validDirection: 'yes' }], 'bad7.json'))).toThrow(/validDirection/)
    expect(() => loadRatingsFile(bad([{ taskId: 'PT-01', arm: 'A', rep: 1, slotIndex: 1, usefulness: 4, validDirection: true, unlabeledFactClaims: -1 }], 'bad8.json'))).toThrow(/unlabeledFactClaims/)
    expect(() => analyzeEvaluationDirectory(tempDir('empty-results-'))).toThrow(/no runs.json/)
  })
})

function slotOf(slotIndex: 1 | 2 | 3, title: string) {
  return { slotIndex, title, mechanism: 'm', rationale: 'r', assumptions: ['a'], experiment: 'e', evidence: ['ev'], passCriteria: ['p'], stopSignal: ['s'], benefits: ['b'], tradeoffs: ['t'], risks: ['r'] }
}

function usage(tokens: number | null, requests: number, cost: number | null): EvalRunRecord['usage'] {
  return { totalTokens: tokens, inputTokens: tokens, outputTokens: null, costUsd: cost, requests, retries: 0, allUsageKnown: tokens !== null, costStatus: cost === null ? 'unavailable' : 'estimated' }
}
