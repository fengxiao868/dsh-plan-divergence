import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { runReview, verifyReviewSet, feedbackHashOf } from '../src/domain/evaluate/service.js'
import { runDivergence } from '../src/domain/divergence/service.js'
import { normalizeCandidates } from '../src/domain/normalize/service.js'
import { buildPromptContext } from '../src/domain/context/service.js'
import { parseBriefMarkdown } from '../src/domain/context/brief-parser.js'
import { createContextDraft, verifyContextSnapshot } from '../src/domain/context/service.js'
import { createFeedbackRecord, appendFeedbackRecord, loadFeedbackRecords } from '../src/domain/feedback/service.js'
import { ContextSnapshotSchema } from '../src/domain/contracts/context.js'
import { CandidateSetSchema } from '../src/domain/contracts/candidate.js'
import { ReviewSetSchema, type FeedbackRecord } from '../src/domain/contracts/index.js'
import { MockLLMClient } from '../src/gateway/mock.js'
import { BudgetManager } from '../src/orchestration/budget.js'
import { defaultBudgetPolicy, type BudgetTotals } from '../src/domain/contracts/budget.js'
import { reviewRun, exploreRun, createRunContext, confirmRunContext, exportRunDiagnostics, getRunStatus } from '../src/orchestration/pipeline.js'
import { createExploredRun, createReviewedRun, failingClient, tempDir, exampleBrief, examplePlan } from './helpers.js'
import { resolveResourceLimits, DEFAULT_RESOURCE_LIMITS, RESOURCE_LIMIT_ENV, byteLengthOf } from '../src/security/limits.js'
import { writeArtifact, writeTextArtifact, readRunArtifact, initRun } from '../src/storage/run-store.js'
import { createFeedbackRecord as makeFeedback } from '../src/domain/feedback/service.js'
import { computeInterRaterAgreement, analyzeEvaluation, renderReportMarkdown, type EvalSlotRating } from '../src/evals/analysis.js'
import { runEvaluation, analyzeEvaluationDirectory, loadRatingsFile } from '../src/evals/runner.js'
import { rawExample } from './eval-helpers.js'
import { resolvePackagePath, loadTasks } from '../src/evals/tasks.js'
import { ValidationError, ConflictError, AuthorizationError } from '../src/domain/shared/errors.js'
import { hashArtifact } from '../src/domain/shared/canonical.js'

async function reviewedArtifacts() {
  const run = await createReviewedRun()
  const read = (f: string) => JSON.parse(fs.readFileSync(path.join(run.runDir, f), 'utf8'))
  return {
    run,
    context: ContextSnapshotSchema.parse(read('context.json')),
    candidateSet: CandidateSetSchema.parse(read('candidates.json')),
    reviewSet: ReviewSetSchema.parse(read('reviews.json')),
  }
}

function feedbackFor(runId: string, contextHash: string, candidateId: string, status: FeedbackRecord['status'], candidateSet: ReturnType<typeof CandidateSetSchema.parse>, context: ReturnType<typeof ContextSnapshotSchema.parse>): FeedbackRecord {
  return createFeedbackRecord({
    runId, contextHash, candidateId, assumptionId: null, reviewId: null,
    verificationAction: '人工最小验证动作', actualResult: status === 'supported' ? '结果符合通过判据' : status === 'refuted' ? '结果未达到判据' : '结果不明确',
    status, evidenceRefs: [{ evidenceId: `ev-${candidateId}`, source: '人工实验记录' }], recordedBy: '记录人', candidateSet, context,
  })
}

function reviewBudget(maxRequests = 20): BudgetManager {
  return new BudgetManager({ ...defaultBudgetPolicy(), maxRequests, maxTotalTokens: 800000 })
}

async function fullSet() {
  const artifacts = await reviewedArtifacts()
  return artifacts
}

describe('FR-08 incremental affected-only re-review', () => {
  it('re-reviews only candidates with concrete feedback, carries all others forward, and binds feedback/upstream', async () => {
    const { run, context, candidateSet, reviewSet } = await fullSet()
    const promptData = buildPromptContext(context, examplePlan())
    const ids = candidateSet.candidates.slice(0, 3).map((c) => c.candidateId)
    const fb1 = feedbackFor(run.runId, context.contextHash, ids[0]!, 'supported', candidateSet, context)
    const fb2 = feedbackFor(run.runId, context.contextHash, ids[1]!, 'refuted', candidateSet, context)
    const fb3 = feedbackFor(run.runId, context.contextHash, ids[2]!, 'inconclusive', candidateSet, context)
    const budget = reviewBudget()
    let captured: unknown = null
    const spy = new (class extends MockLLMClient { override async generate(request: Parameters<MockLLMClient['generate']>[0], options?: Parameters<MockLLMClient['generate']>[1]) { captured = request; return super.generate(request, options) } })()
    const next = await runReview({ runId: run.runId, context, candidateSet, promptData, client: spy, model: 'mock', budget, seed: 31, feedback: [fb1, fb2, fb3], previousReviewSet: reviewSet, affectedCandidateIds: [ids[0]!] })
    expect(next.version).toBe(2)
    expect(next.reviewMode).toBe('affected_only')
    expect(next.reReviewedCandidateIds).toEqual([ids[0]])
    expect(next.reviewOrder).toEqual([ids[0]])
    expect(next.status).toBe('complete')
    expect(next.missingCandidateIds).toEqual([])
    expect(next.reviews.length).toBe(candidateSet.candidates.length)
    // only one model call; request contained only the affected candidate and its feedback
    expect(budget.snapshot().requests).toBe(1)
    const req = captured as { metadata: { candidates: Array<{ candidateId: string }>; feedback: Array<{ feedbackId: string }> }; user: string }
    expect(req.metadata.candidates.map((c) => c.candidateId)).toEqual([ids[0]])
    expect(req.metadata.feedback.map((f) => f.feedbackId)).toEqual([fb1.feedbackId])
    expect(req.user).not.toContain(fb2.feedbackId)
    expect(next.feedbackIds).toEqual([fb1.feedbackId])
    expect(next.feedbackHash).toBe(feedbackHashOf([fb1]))
    expect(next.previousReviewSetHash).toBe(reviewSet.artifactHash)
    expect(next.upstream.map((u) => u.artifactHash)).toContain(reviewSet.artifactHash)
    const fresh = next.reviews.find((r) => r.candidateId === ids[0])!
    const priorFresh = reviewSet.reviews.find((r) => r.candidateId === ids[0])!
    expect(fresh.reviewId).not.toBe(priorFresh.reviewId)
    expect(fresh.verdict).toBe('adopt')
    for (const r of next.reviews) {
      if (r.candidateId === ids[0]) continue
      expect(r).toEqual(reviewSet.reviews.find((old) => old.candidateId === r.candidateId))
    }
    expect(verifyReviewSet(next, context, candidateSet)).toEqual({ ok: true, problems: [] })
  })

  it('marks an incremental review partial when the affected candidate output is missing, without losing carried reviews', async () => {
    const { run, context, candidateSet, reviewSet } = await fullSet()
    const id = candidateSet.candidates[0]!.candidateId
    const fb = feedbackFor(run.runId, context.contextHash, id, 'supported', candidateSet, context)
    const partial = await runReview({ runId: run.runId, context, candidateSet, promptData: buildPromptContext(context, examplePlan()), client: failingClient({ rawText: '{"reviews":[]}' }), model: 'x', budget: reviewBudget(), seed: 5, feedback: [fb], previousReviewSet: reviewSet, affectedCandidateIds: [id] })
    expect(partial.status).toBe('partial')
    expect(partial.missingCandidateIds).toEqual([id])
    expect(partial.reviews.length).toBe(candidateSet.candidates.length - 1)
    expect(partial.reviews.some((r) => r.candidateId === id)).toBe(false)
    expect(partial.reviewMode).toBe('affected_only')
    expect(verifyReviewSet(partial, context, candidateSet)).toEqual({ ok: true, problems: [] })
  })

  it('fails closed without a compatible complete previous review set or with invalid affected ids', async () => {
    const { run, context, candidateSet, reviewSet } = await fullSet()
    const base = { runId: run.runId, context, candidateSet, promptData: buildPromptContext(context, examplePlan()), client: new MockLLMClient(), model: 'mock', budget: reviewBudget(), seed: 1 }
    await expect(runReview({ ...base, affectedCandidateIds: ['C01'] })).rejects.toMatchObject({ code: 'PREVIOUS_REVIEW_UNAVAILABLE' })
    await expect(runReview({ ...base, previousReviewSet: reviewSet, affectedCandidateIds: ['C999'] })).rejects.toMatchObject({ code: 'INVALID_AFFECTED_CANDIDATES' })
    await expect(runReview({ ...base, previousReviewSet: reviewSet, affectedCandidateIds: [] })).rejects.toMatchObject({ code: 'INVALID_AFFECTED_CANDIDATES' })
    await expect(runReview({ ...base, previousReviewSet: reviewSet, affectedCandidateIds: ['C01', 'C01'] })).rejects.toMatchObject({ code: 'INVALID_AFFECTED_CANDIDATES' })
    await expect(runReview({ ...base, previousReviewSet: { ...reviewSet, status: 'partial' }, affectedCandidateIds: ['C01'] })).rejects.toMatchObject({ code: 'PREVIOUS_REVIEW_UNAVAILABLE' })
    await expect(runReview({ ...base, previousReviewSet: { ...reviewSet, candidateSetHash: '0'.repeat(64) }, affectedCandidateIds: ['C01'] })).rejects.toMatchObject({ code: 'PREVIOUS_REVIEW_UNAVAILABLE' })
    const tampered = { ...reviewSet, artifactHash: '0'.repeat(64) }
    await expect(runReview({ ...base, previousReviewSet: tampered, affectedCandidateIds: ['C01'] })).rejects.toMatchObject({ code: 'PREVIOUS_REVIEW_UNAVAILABLE' })
    const notComplete = { ...reviewSet, status: 'complete' as const, missingCandidateIds: ['C01'] }
    await expect(runReview({ ...base, previousReviewSet: notComplete, affectedCandidateIds: ['C01'] })).rejects.toMatchObject({ code: 'PREVIOUS_REVIEW_UNAVAILABLE' })
  })

  it('verifyReviewSet enforces coverage and affected-only invariants', async () => {
    const { context, candidateSet, reviewSet } = await fullSet()
    expect(verifyReviewSet(reviewSet, context, candidateSet).ok).toBe(true)
    expect(verifyReviewSet({ ...reviewSet, reviewMode: 'affected_only' }, context, candidateSet).problems.join(' ')).toContain('previousReviewSetHash')
    expect(verifyReviewSet({ ...reviewSet, reReviewedCandidateIds: ['C01'] }, context, candidateSet).problems.join(' ')).toContain('do not match')
    const bad = { ...reviewSet, reviews: reviewSet.reviews.slice(1), missingCandidateIds: [] }
    expect(verifyReviewSet(bad, context, candidateSet).problems.join(' ')).toContain('cover every candidate')
    const dupMissing = { ...reviewSet, reviews: reviewSet.reviews.slice(1), missingCandidateIds: [reviewSet.reviews[0]!.candidateId, reviewSet.reviews[0]!.candidateId] }
    expect(verifyReviewSet(dupMissing, context, candidateSet).problems.join(' ')).toContain('duplicate missingCandidateIds')
    const unknownReview = { ...reviewSet, reviews: [...reviewSet.reviews.slice(0, 11), { ...reviewSet.reviews[11]!, candidateId: 'C999' }] }
    expect(verifyReviewSet(unknownReview, context, candidateSet).problems.join(' ')).toContain('unknown candidate C999')
    const unknownMissing = { ...reviewSet, reviews: reviewSet.reviews.slice(0, 11), missingCandidateIds: [reviewSet.reviews[11]!.candidateId, 'C999'] }
    expect(verifyReviewSet(unknownMissing, context, candidateSet).problems.join(' ')).toContain('missingCandidateIds references unknown candidate C999')
    const unknownOrder = { ...reviewSet, reviewOrder: [...reviewSet.reviewOrder.slice(0, 11), 'C999'], reReviewedCandidateIds: [...reviewSet.reviewOrder.slice(0, 11), 'C999'] }
    expect(verifyReviewSet(unknownOrder, context, candidateSet).problems.join(' ')).toContain('full review order')
    expect(verifyReviewSet({ ...reviewSet, status: 'complete', missingCandidateIds: ['C01'] }, context, candidateSet).problems.join(' ')).toContain('complete review set lists missingCandidateIds')
    expect(verifyReviewSet({ ...reviewSet, reviewMode: 'affected_only', previousReviewSetHash: 'a'.repeat(64), reviewOrder: ['C01', 'C02'], reReviewedCandidateIds: ['C01'] }, context).problems.join(' ')).toContain('differ in length')
  })

  it('pipeline uses affected-only by default, supports fullReview opt-in, and falls back to full when the previous review is partial', async () => {
    const run = await createReviewedRun()
    const ids = ['C01', 'C02']
    for (const id of ids) {
      const cb = JSON.parse(fs.readFileSync(path.join(run.runDir, 'candidates.json'), 'utf8')) as { candidates: Array<{ candidateId: string; assumptions: Array<{ assumptionId: string }> }> }
      const ctx = JSON.parse(fs.readFileSync(path.join(run.runDir, 'context.json'), 'utf8')) as { contextHash: string }
      const result = (await import('../src/orchestration/pipeline.js')).recordFeedbackRun(run.runDir, { runsRoot: run.runsRoot, input: { candidateId: id, assumptionId: cb.candidates.find((c) => c.candidateId === id)?.assumptions[0]?.assumptionId ?? null, verificationAction: '人工实验', actualResult: id === 'C01' ? '达到判据' : '未达到判据', status: id === 'C01' ? 'supported' : 'refuted', evidenceRefs: [{ source: '人工记录' }], recordedBy: '人' } })
      expect(result.manifest.feedbackCount).toBeGreaterThan(0)
      void ctx
    }
    let calls = 0
    let lastMeta: { candidates?: Array<{ candidateId: string }> } = {}
    const spy = new (class extends MockLLMClient { override async generate(request: Parameters<MockLLMClient['generate']>[0], options?: Parameters<MockLLMClient['generate']>[1]) { calls += 1; lastMeta = (request.metadata ?? {}) as typeof lastMeta; return super.generate(request, options) } })()
    const affected = await reviewRun(run.runDir, { provider: 'mock', client: spy, runsRoot: run.runsRoot, withFeedback: true })
    expect(calls).toBe(1)
    expect(affected.reviewSet.reviewMode).toBe('affected_only')
    expect([...(affected.reviewSet.reReviewedCandidateIds ?? [])].sort()).toEqual(ids)
    expect(lastMeta.candidates?.map((c) => c.candidateId).sort()).toEqual(ids)
    expect(affected.reviewSet.version).toBe(2)
    expect(affected.selection?.version).toBe(2)
    // fullReview opt-in re-reviews all 12 candidates
    const full = await reviewRun(run.runDir, { provider: 'mock', runsRoot: run.runsRoot, withFeedback: true, fullReview: true })
    expect(full.reviewSet.reviewMode).toBe('full')
    expect(full.reviewSet.reReviewedCandidateIds?.length).toBe(12)
    expect(full.reviewSet.version).toBe(3)
    // partial previous review cannot be carried forward → full re-review fallback
    const explored = await createExploredRun()
    const partial = await reviewRun(explored.runDir, { provider: 'mock', client: failingClient({ rawText: '{"reviews":[]}' }) as never, runsRoot: explored.runsRoot })
    expect(partial.reviewSet.status).toBe('partial')
    const fb = makeFeedback({ runId: partial.manifest.runId, contextHash: partial.manifest.contextHash as string, candidateId: 'C01', assumptionId: null, reviewId: null, verificationAction: '人工实验', actualResult: '达到判据', status: 'supported', evidenceRefs: [{ source: '人工记录' }], recordedBy: '人' })
    appendFeedbackRecord(explored.runDir, fb)
    const recovered = await reviewRun(explored.runDir, { provider: 'mock', runsRoot: explored.runsRoot, withFeedback: true })
    expect(recovered.reviewSet.status).toBe('complete')
    expect(recovered.reviewSet.reviewMode).toBe('full')
    expect(recovered.reviewSet.version).toBe(2)
    expect(recovered.selection).not.toBeNull()
  })
})

describe('context source locators and resource limits (NFR-09)', () => {
  it('records line-number sourceRefs for parsed facts/constraints and validates custom refs', () => {
    const md = exampleBrief()
    const brief = parseBriefMarkdown(md)
    const lines = md.split('\n')
    const factLine = lines.findIndex((l) => l.includes('- [F1] ')) + 1
    const hardLine = lines.findIndex((l) => l.includes('- [H1] ')) + 1
    expect(brief.facts[0]!.sourceRefs).toEqual([{ locator: `line:${factLine}` }])
    expect(brief.hardConstraints[0]!.sourceRefs).toEqual([{ locator: `line:${hardLine}` }])
    const draft = createContextDraft({ runId: 'run_loc', brief, briefMarkdown: md, planText: examplePlan() }).snapshot
    expect(draft.facts[0]!.sourceRefs).toEqual([{ sourceId: 'SRC-brief', locator: `line:${factLine}` }])
    expect(draft.hardConstraints[0]!.sourceRefs?.[0]).toMatchObject({ sourceId: 'SRC-brief', locator: `line:${hardLine}` })
    expect(verifyContextSnapshot(draft).ok).toBe(true)
    const bad = parseBriefMarkdown(md)
    bad.hardConstraints[0] = { ...bad.hardConstraints[0]!, sourceRefs: [{ sourceId: 'SRC-nope', locator: 'line:1' }] }
    expect(() => createContextDraft({ runId: 'r', brief: bad, planText: examplePlan() })).toThrow(/unknown source/)
  })

  it('resolves limits from defaults/env/overrides and fails closed on invalid configuration', () => {
    expect(resolveResourceLimits({}, {})).toEqual(DEFAULT_RESOURCE_LIMITS)
    expect(resolveResourceLimits({ maxBriefBytes: 10 }, {})).toMatchObject({ maxBriefBytes: 10, maxPlanBytes: DEFAULT_RESOURCE_LIMITS.maxPlanBytes })
    expect(resolveResourceLimits({}, { [RESOURCE_LIMIT_ENV.maxPlanBytes]: '12345' }).maxPlanBytes).toBe(12345)
    expect(resolveResourceLimits({ maxBriefBytes: 5 }, { [RESOURCE_LIMIT_ENV.maxBriefBytes]: '999' }).maxBriefBytes).toBe(5)
    expect(() => resolveResourceLimits({}, { [RESOURCE_LIMIT_ENV.maxBriefBytes]: 'abc' })).toThrow(/invalid resource limit/)
    expect(() => resolveResourceLimits({}, { [RESOURCE_LIMIT_ENV.maxPlanBytes]: '0' })).toThrow(/positive integer/)
    expect(() => resolveResourceLimits({ maxArtifactBytes: 1.5 })).toThrow(/positive integer/)
    expect(() => resolveResourceLimits({ maxExportBytes: -1 })).toThrow(/positive integer/)
  })

  it('enforces input, artifact, feedback and export size limits without writing oversized data', async () => {
    const runsRoot = tempDir('limits-')
    const briefBytes = byteLengthOf(exampleBrief())
    const planBytes = byteLengthOf(examplePlan())
    expect(() => createRunContext({ runsRoot, briefMarkdown: exampleBrief(), planText: examplePlan(), limits: { maxBriefBytes: briefBytes - 1 } })).toThrow(/brief markdown exceeds/)
    expect(fs.readdirSync(runsRoot)).toEqual([])
    try {
      createRunContext({ runsRoot, briefMarkdown: exampleBrief(), planText: examplePlan(), limits: { maxPlanBytes: planBytes - 1 } })
      expect.unreachable('should reject oversize plan')
    } catch (error) {
      expect((error as ValidationError).code).toBe('INPUT_TOO_LARGE')
    }
    expect(fs.readdirSync(runsRoot)).toEqual([])
    const { runDir, manifest } = initRun({ runsRoot, runId: 'run_limits' })
    // Environment-configured limits apply to SDK/CLI storage helpers.
    const saved = process.env[RESOURCE_LIMIT_ENV.maxArtifactBytes]
    try {
      process.env[RESOURCE_LIMIT_ENV.maxArtifactBytes] = '60'
      expect(() => writeArtifact(runDir, manifest, { key: 'x', file: 'x.json', artifactType: 'X', artifact: { data: 'x'.repeat(100) }, artifactHash: 'a'.repeat(64) })).toThrow(/exceeds the configured size limit/)
      expect(fs.existsSync(path.join(runDir, 'x.json'))).toBe(false)
      expect(manifest.artifacts.length).toBe(0)
      const m2 = writeArtifact(runDir, manifest, { key: 'ok', file: 'ok.json', artifactType: 'X', artifact: { a: 1 }, artifactHash: 'a'.repeat(64) })
      expect(m2.artifacts.some((a) => a.key === 'ok')).toBe(true)
      fs.writeFileSync(path.join(runDir, 'big.json'), JSON.stringify({ data: 'y'.repeat(500) }), 'utf8')
      expect(() => readRunArtifact(runDir, 'big.json')).toThrow(/exceeds the configured artifact size limit/)
    } finally {
      if (saved === undefined) delete process.env[RESOURCE_LIMIT_ENV.maxArtifactBytes]
      else process.env[RESOURCE_LIMIT_ENV.maxArtifactBytes] = saved
    }
    const savedText = process.env[RESOURCE_LIMIT_ENV.maxTextArtifactBytes]
    try {
      process.env[RESOURCE_LIMIT_ENV.maxTextArtifactBytes] = '5'
      expect(() => writeTextArtifact(runDir, manifest, 't', 't.md', '123456', 'Text')).toThrow(/exceeds the configured size limit/)
      expect(fs.existsSync(path.join(runDir, 't.md'))).toBe(false)
    } finally {
      if (savedText === undefined) delete process.env[RESOURCE_LIMIT_ENV.maxTextArtifactBytes]
      else process.env[RESOURCE_LIMIT_ENV.maxTextArtifactBytes] = savedText
    }
    // Feedback record size limit (via env) and no partial write.
    const fbDir = tempDir('fb-limit-')
    const fb = makeFeedback({ runId: 'r', contextHash: 'a'.repeat(64), candidateId: 'C01', assumptionId: null, reviewId: null, verificationAction: 'v', actualResult: 'a', status: 'pending', evidenceRefs: [{ source: 's' }], recordedBy: 'r' })
    const savedFb = process.env[RESOURCE_LIMIT_ENV.maxFeedbackRecordBytes]
    try {
      process.env[RESOURCE_LIMIT_ENV.maxFeedbackRecordBytes] = '20'
      expect(() => appendFeedbackRecord(fbDir, fb)).toThrow(/feedback record exceeds/)
      expect(fs.existsSync(path.join(fbDir, 'feedback.jsonl'))).toBe(false)
    } finally {
      if (savedFb === undefined) delete process.env[RESOURCE_LIMIT_ENV.maxFeedbackRecordBytes]
      else process.env[RESOURCE_LIMIT_ENV.maxFeedbackRecordBytes] = savedFb
    }
    // Export size limit applies after assembling diagnostics without writing anything itself.
    const run = await createReviewedRun()
    const savedExport = process.env[RESOURCE_LIMIT_ENV.maxExportBytes]
    try {
      process.env[RESOURCE_LIMIT_ENV.maxExportBytes] = '100'
      expect(() => exportRunDiagnostics(run.runDir, { runsRoot: run.runsRoot })).toThrow(/diagnostics export exceeds/)
    } finally {
      if (savedExport === undefined) delete process.env[RESOURCE_LIMIT_ENV.maxExportBytes]
      else process.env[RESOURCE_LIMIT_ENV.maxExportBytes] = savedExport
    }
    expect(getRunStatus(run.runDir, { runsRoot: run.runsRoot }).integrity.ok).toBe(true)
  })
})

describe('evaluation completeness: success criteria, PoC mode, model comparability, inter-rater agreement', () => {
  it('ships a separate unapproved PoC protocol isolated from formal tasks', () => {
    const raw = JSON.parse(fs.readFileSync(resolvePackagePath('evals/protocol/poc-protocol.v1.json'), 'utf8'))
    expect(raw).toMatchObject({ protocolId: 'plandivergence-poc-v1', kind: 'poc', approved: false, status: 'draft_pending_human_approval', taskSet: 'evals/pilot-tasks', frozenAt: null })
    expect(raw.design).toMatchObject({ tasks: 3, repetitions: 2, totalTaskRuns: 18 })
    expect(raw.approvedBy).toEqual({ projectOwner: null, evaluationLead: null })
    const formal = JSON.parse(fs.readFileSync(resolvePackagePath('evals/protocol/formal-protocol.v1.json'), 'utf8'))
    expect(formal).toMatchObject({ protocolId: 'plandivergence-formal-v1', approved: false, frozenAt: null })
    expect(loadTasks(resolvePackagePath('evals/pilot-tasks')).every((t) => t.successCriteria.length >= 2)).toBe(true)
  })

  it('enforces PoC/formal protocol approval, frozenAt, mode-protocol matching, real evidence and design bounds', async () => {
    const outDir = tempDir('poc-guard-')
    const poc = JSON.parse(fs.readFileSync(resolvePackagePath('evals/protocol/poc-protocol.v1.json'), 'utf8'))
    await expect(runEvaluation({ mode: 'poc', provider: 'mock', outDir, protocolPath: resolvePackagePath('evals/protocol/poc-protocol.v1.json') })).rejects.toMatchObject({ code: 'PROTOCOL_NOT_APPROVED' })
    const approvedPoc = { ...poc, approved: true, approvedBy: { projectOwner: '负责人甲', evaluationLead: '评测乙' }, frozenAt: '2026-12-24T00:00:00.000Z' }
    const approvedFile = path.join(outDir, 'poc-approved.json')
    fs.writeFileSync(approvedFile, JSON.stringify(approvedPoc))
    await expect(runEvaluation({ mode: 'poc', provider: 'mock', outDir, protocolPath: approvedFile })).rejects.toMatchObject({ code: 'MOCK_NOT_EVIDENCE' })
    await expect(runEvaluation({ mode: 'poc', provider: 'openai-compatible', outDir, protocolPath: approvedFile, allowReal: false })).rejects.toMatchObject({ code: 'REAL_CALLS_NOT_AUTHORIZED' })
    await expect(runEvaluation({ mode: 'poc', provider: 'configured', outDir, protocolPath: approvedFile, allowReal: true, env: { PLAN_DIVERGENCE_PROVIDER: 'mock' } })).rejects.toMatchObject({ code: 'MOCK_NOT_EVIDENCE' })
    await expect(runEvaluation({ mode: 'poc', provider: 'openai-compatible', outDir, protocolPath: approvedFile, allowReal: true, reps: 1, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'EVAL_PROTOCOL_MISMATCH' })
    const approvedNoFreeze = { ...approvedPoc, frozenAt: null }
    const noFreezeFile = path.join(outDir, 'poc-no-freeze.json')
    fs.writeFileSync(noFreezeFile, JSON.stringify(approvedNoFreeze))
    await expect(runEvaluation({ mode: 'poc', provider: 'openai-compatible', outDir, protocolPath: noFreezeFile, allowReal: true, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'PROTOCOL_NOT_APPROVED' })
    // formal protocol cannot be used for --mode poc, and PoC protocol cannot drive formal experiment
    await expect(runEvaluation({ mode: 'poc', provider: 'openai-compatible', outDir, protocolPath: resolvePackagePath('evals/protocol/formal-protocol.v1.json'), allowReal: true, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'PROTOCOL_NOT_APPROVED' })
    await expect(runEvaluation({ mode: 'experiment', provider: 'openai-compatible', outDir, protocolPath: approvedFile, allowReal: true, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'EVAL_PROTOCOL_MISMATCH' })
    // PoC task count mismatch (formal 12 tasks supplied to PoC protocol)
    await expect(runEvaluation({ mode: 'poc', provider: 'openai-compatible', outDir, protocolPath: approvedFile, tasksDir: resolvePackagePath('evals/formal-tasks'), allowReal: true, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'EVAL_PROTOCOL_MISMATCH' })
    const formalApproved = { ...JSON.parse(fs.readFileSync(resolvePackagePath('evals/protocol/formal-protocol.v1.json'), 'utf8')), approved: true, approvedBy: { projectOwner: '负责人甲', evaluationLead: '评测乙' }, frozenAt: '2026-12-24T00:00:00.000Z' }
    const formalApprovedFile = path.join(outDir, 'formal-approved.json')
    fs.writeFileSync(formalApprovedFile, JSON.stringify(formalApproved))
    await expect(runEvaluation({ mode: 'poc', provider: 'openai-compatible', outDir, protocolPath: formalApprovedFile, allowReal: true, env: { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' } })).rejects.toMatchObject({ code: 'EVAL_PROTOCOL_MISMATCH' })
  })

  it('rejects malformed protocol budget policy and smoke with invalid mode/reps', async () => {
    const outDir = tempDir('protocol-bad-')
    const badProtocol = path.join(outDir, 'bad-protocol.json')
    fs.writeFileSync(badProtocol, JSON.stringify({ protocolId: 'plandivergence-formal-v1', budgetPolicy: { maxRequests: 0 } }))
    await expect(runEvaluation({ mode: 'smoke', provider: 'mock', outDir, protocolPath: badProtocol })).rejects.toMatchObject({ code: 'EVAL_PROTOCOL_INVALID' })
    await expect(runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 0 })).rejects.toMatchObject({ code: 'EVAL_ARGUMENT_INVALID' })
  })

  it('fixes B-group prompt progress denominators to bCalls × reps and preserves total usage accounting on C catch paths', async () => {
    const tasksDir = tempDir('tasks-b-')
    fs.copyFileSync(resolvePackagePath('evals/pilot-tasks/PT-01.json'), path.join(tasksDir, 'PT-01.json'))
    fs.writeFileSync(path.join(tasksDir, 'index.json'), '["PT-01"]')
    const outDir = tempDir('eval-b-')
    const seen: string[] = []
    const spy = new (class extends MockLLMClient { override async generate(request: Parameters<MockLLMClient['generate']>[0], options?: Parameters<MockLLMClient['generate']>[1]) { if (request.task === 'eval:eval_plan_b') seen.push(request.user); return super.generate(request, options) } })()
    const result = await runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 2, tasksDir, client: spy })
    expect(result.runs.length).toBe(6)
    expect(seen.length).toBe(6)
    expect(seen[0]).toContain('第 1 / 6 次')
    expect(seen[5]).toContain('第 6 / 6 次')
    expect(seen.every((u) => /第 \d \/ 6 次/.test(u))).toBe(true)
  })

  it('marks B/C model mismatch as non-comparable and computes inter-rater agreement metrics', () => {
    const runs = []
    for (let t = 1; t <= 12; t += 1) {
      const taskId = `FT-${String(t).padStart(2, '0')}`
      for (let rep = 1; rep <= 3; rep += 1) {
        for (const arm of ['A', 'B', 'C'] as const) {
          const tokens = arm === 'A' ? 50 : arm === 'B' ? 95 : 100
          const cost = arm === 'A' ? 1 : arm === 'B' ? 1 : 1.05
          const model = arm === 'C' ? 'model-c' : 'model-b'
          runs.push(rawExample({ taskId, arm, rep, provider: 'openai-compatible', model, usage: { totalTokens: tokens, inputTokens: tokens - 10, outputTokens: 10, costUsd: cost, requests: 4, retries: 0, allUsageKnown: true, costStatus: 'estimated' } }))
        }
      }
    }
    const ratings: EvalSlotRating[] = []
    for (let t = 1; t <= 12; t += 1) {
      const taskId = `FT-${String(t).padStart(2, '0')}`
      for (let rep = 1; rep <= 3; rep += 1) for (const arm of ['A', 'B', 'C'] as const) for (const slotIndex of [1, 2, 3] as const) {
        ratings.push({ taskId, arm, rep, slotIndex, usefulness: arm === 'A' ? 2 : arm === 'B' ? (slotIndex <= 2 ? 5 : 2) : 5, validDirection: arm !== 'A' || slotIndex === 1, unlabeledFactClaims: arm === 'C' ? 0 : null })
      }
    }
    const report = analyzeEvaluation(runs, ratings, { protocolId: 'plandivergence-formal-v1', protocolRole: 'formal', reps: 3, resamples: 200 })
    expect(report.tasks[0]!.modelComparable).toBe(false)
    expect(report.tasks[0]!.budgetComparable).toBe(false)
    expect(report.gates.B.status).toBe('insufficient_evidence')
    expect(report.bootstrapB?.comparableTasks).toBe(0)
    // PoC role: 3 tasks, threshold 2, never labelled as formal Go
    const pocRuns = runs.filter((r) => ['FT-01', 'FT-02', 'FT-03'].includes(r.taskId)).map((r) => ({ ...r, provider: 'openai-compatible', model: 'same-model' }))
    const pocRatings = ratings.filter((r) => ['FT-01', 'FT-02', 'FT-03'].includes(r.taskId))
    const pocReport = analyzeEvaluation(pocRuns, pocRatings, { protocolId: 'plandivergence-poc-v1', protocolRole: 'poc', reps: 3, resamples: 50, minComparableTasks: 2, attestations: { gateD: true, gateE: true, independentSignoff: true } })
    expect(pocReport.protocolRole).toBe('poc')
    expect(pocReport.gates.A.status).toBe('pass')
    expect(pocReport.gates.A.metrics).toMatchObject({ threshold: 2, passedTasks: 3, totalTasks: 3 })
    expect(pocReport.overall.recommendation).toContain('PoC')
    expect(pocReport.overall.recommendation).not.toBe('Go（满足冻结门禁）')
    expect(renderReportMarkdown(pocReport)).toContain('不替代正式 G4')
  })

  it('reports reviewer disagreement, missing keys and Cohen kappa; flags adjudication-required keys', () => {
    const base: EvalSlotRating = { taskId: 'PT-01', arm: 'C', rep: 1, slotIndex: 1, usefulness: 5, validDirection: true, unlabeledFactClaims: 0 }
    const second = { ...base, slotIndex: 2 as const }
    const third = { ...base, slotIndex: 3 as const }
    const r1: EvalSlotRating[] = [base, second, third, { ...base, slotIndex: 1, taskId: 'PT-01', rep: 2 }]
    const r2: EvalSlotRating[] = [
      base,
      { ...second, usefulness: 3 }, // crosses >=4 threshold
      { ...third, validDirection: false }, // direction disagreement
      { ...base, slotIndex: 1, taskId: 'PT-01', rep: 2, unlabeledFactClaims: 1 }, // claims disagreement
    ]
    const agree = computeInterRaterAgreement([{ reviewerId: 'R1', ratings: r1 }, { reviewerId: 'R2', ratings: r2 }])
    expect(agree).not.toBeNull()
    expect(agree!.reviewerIds).toEqual(['R1', 'R2'])
    expect(agree!.totalKeys).toBe(4)
    expect(agree!.comparedKeys).toBe(4)
    expect(agree!.missingKeys).toBe(0)
    expect(agree!.usefulnessThresholdDisagreements).toBe(1)
    expect(agree!.validDirectionDisagreements).toBe(1)
    expect(agree!.unlabeledFactClaimsDisagreements).toBe(1)
    expect(agree!.disagreementKeys).toBe(3)
    expect(agree!.disagreementRate).toBeCloseTo(3 / 4)
    expect(agree!.adjudicationRequiredKeys).toEqual(['PT-01|C|1|2', 'PT-01|C|1|3', 'PT-01|C|2|1'])
    expect(agree!.usefulnessKappa).toBeLessThan(1)
    expect(agree!.validDirectionKappa).toBeLessThan(1)
    // Missing rating for reviewer 2 is reported separately, never silently counted as agreement.
    const withMissing = computeInterRaterAgreement([{ reviewerId: 'R1', ratings: r1.slice(0, 3) }, { reviewerId: 'R2', ratings: r2.slice(0, 2) }])
    expect(withMissing!.missingKeys).toBe(1)
    expect(withMissing!.comparedKeys).toBe(2)
    expect(withMissing!.totalKeys).toBe(3)
    // Perfect agreement with mixed boolean distribution → kappa 1.
    const perfect = computeInterRaterAgreement([{ reviewerId: 'A', ratings: r1.slice(0, 3) }, { reviewerId: 'B', ratings: r1.slice(0, 3) }])
    expect(perfect!.disagreementRate).toBe(0)
    expect(perfect!.usefulnessKappa).toBe(1)
    expect(computeInterRaterAgreement([{ reviewerId: 'only', ratings: r1 }])).toBeNull()
    expect(computeInterRaterAgreement([])).toBeNull()
    // Three reviewers: kappa omitted (pairwise not reported), disagreement still flagged.
    const three = computeInterRaterAgreement([{ reviewerId: 'A', ratings: r1.slice(0, 2) }, { reviewerId: 'B', ratings: r1.slice(0, 2) }, { reviewerId: 'C', ratings: r2.slice(0, 2) }])
    expect(three!.usefulnessKappa).toBeNull()
    expect(three!.disagreementKeys).toBe(1)
    // Report includes agreement section when supplied.
    const report = analyzeEvaluation([rawExample({ taskId: 'PT-01', arm: 'A', rep: 1 })], [base, second, third], { reviewerRatings: [{ reviewerId: 'R1', ratings: r1 }, { reviewerId: 'R2', ratings: r2 }] })
    expect(report.interRaterAgreement?.disagreementKeys).toBe(3)
    expect(renderReportMarkdown(report)).toContain('盲评评审者一致性')
  })

  it('validates duplicate/invalid ratings and ingests raw reviewer files via the directory analyzer', async () => {
    const outDir = tempDir('eval-reviewers-')
    const result = await runEvaluation({ mode: 'smoke', provider: 'mock', outDir, reps: 1 })
    const packets = JSON.parse(fs.readFileSync(path.join(outDir, 'blind.packets.json'), 'utf8')) as Array<{ itemId: string }>
    const makeReviewer = (name: string, mutate?: (rating: { itemId: string; slotIndex: number; usefulness: number; validDirection: boolean; unlabeledFactClaims: number }) => void) => {
      const file = path.join(outDir, `${name}.json`)
      const items = packets.map((p) => { const r = { itemId: p.itemId, slotIndex: 1, usefulness: 4, validDirection: true, unlabeledFactClaims: 0 }; if (mutate) mutate(r); return r })
      fs.writeFileSync(file, JSON.stringify(items))
      return file
    }
    const r1 = makeReviewer('r1')
    const r2 = makeReviewer('r2', (r) => { if (r.itemId === packets[0]!.itemId) r.usefulness = 2 })
    const adjudicated = makeReviewer('adjudicated')
    const analyzed = analyzeEvaluationDirectory(outDir, { ratingsFiles: [adjudicated], reviewerRatingsFiles: [{ reviewerId: 'R1', file: r1 }, { reviewerId: 'R2', file: r2 }] })
    expect(analyzed.report.interRaterAgreement).toMatchObject({ comparedKeys: 9, missingKeys: 0, usefulnessThresholdDisagreements: 1, disagreementKeys: 1 })
    expect(analyzed.markdown).toContain('盲评评审者一致性')
    // Duplicate keys across adjudicated files rejected
    expect(() => analyzeEvaluationDirectory(outDir, { ratingsFiles: [adjudicated, adjudicated] })).toThrow(/duplicate rating/)
    // Duplicate key within one file rejected
    const dupFile = path.join(outDir, 'dup.json')
    fs.writeFileSync(dupFile, JSON.stringify([{ taskId: 'PT-01', arm: 'A', rep: 1, slotIndex: 1, usefulness: 4, validDirection: true }, { taskId: 'PT-01', arm: 'A', rep: 1, slotIndex: 1, usefulness: 5, validDirection: true }]))
    expect(() => loadRatingsFile(dupFile)).toThrow(/duplicate rating/)
    const badRep = path.join(outDir, 'badrep.json')
    fs.writeFileSync(badRep, JSON.stringify([{ taskId: 'PT-01', arm: 'A', rep: 0, slotIndex: 1, usefulness: 4, validDirection: true }]))
    expect(() => loadRatingsFile(badRep)).toThrow(/missing taskId/)
  })
})
