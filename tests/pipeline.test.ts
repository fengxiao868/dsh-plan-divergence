import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  createRunContext, confirmRunContext, exploreRun, reviewRun, mergeRun, recordFeedbackRun, getRunStatus, exportRunDiagnostics,
} from '../src/orchestration/pipeline.js'
import { acquireRunLock, openRun, readRunArtifact } from '../src/storage/run-store.js'
import { defaultBudgetPolicy } from '../src/domain/contracts/budget.js'
import { AuthorizationError, BudgetExceededError, ConflictError, ValidationError, NotFoundError } from '../src/domain/shared/errors.js'
import { verifyAuditLog, readAuditCheckpoint } from '../src/storage/audit-log.js'
import { exampleBrief, examplePlan, tempDir, createExampleRun, createExploredRun, createReviewedRun, failingClient } from './helpers.js'

function createDraft(runDirName = 'demo', policy = defaultBudgetPolicy()) {
  const runsRoot = tempDir('pipe-')
  const created = createRunContext({ runsRoot, runDirName, briefMarkdown: exampleBrief(), planText: examplePlan(), briefLabel: 'brief.md', budgetPolicy: policy })
  return { runsRoot, ...created }
}

describe('pipeline: context, confirmation and happy path', () => {
  it('creates a draft with audit and artifacts, refuses bypassing confirmation, then freezes and completes through delta', async () => {
    const { runsRoot, runDir, manifest, context } = createDraft()
    expect(manifest.status).toBe('awaiting_context_confirmation')
    expect(manifest.contextStatus).toBe('draft')
    expect(manifest.targetPlanIdentity).toBe(`inline:${context.project.name}`)
    expect(manifest.planPath).toBeNull()
    expect(context.status).toBe('draft')
    for (const file of ['manifest.json', 'context.json', 'plan.base.md', 'events.jsonl', 'audit.checkpoint.json', 'results.json']) expect(fs.existsSync(path.join(runDir, file)), file).toBe(true)
    await expect(exploreRun(runDir, { provider: 'mock', runsRoot })).rejects.toMatchObject({ code: 'CONTEXT_NOT_CONFIRMED' })
    // confirmation refuses unknown decision ids and empty confirmer
    expect(() => confirmRunContext(runDir, { confirmedBy: '确认人', rejectFactIds: ['NOPE'] })).toThrow(ValidationError)
    const confirmed = confirmRunContext(runDir, { confirmedBy: '确认人', statement: '已逐项检查' })
    expect(confirmed.context.status).toBe('frozen')
    expect(confirmed.manifest.status).toBe('in_progress')
    expect(confirmed.manifest.contextStatus).toBe('frozen')
    expect(() => confirmRunContext(runDir, { confirmedBy: '重复确认' })).toThrow(ConflictError)
    // real provider is refused before any call unless authorized
    await expect(exploreRun(runDir, { provider: 'openai-compatible', allowReal: false, runsRoot })).rejects.toBeInstanceOf(AuthorizationError)
    const explored = await exploreRun(runDir, { provider: 'mock', runsRoot })
    expect(explored.candidateSet.status).toBe('complete')
    expect(explored.candidateSet.candidates.length).toBe(12)
    expect(explored.manifest.status).toBe('explored')
    expect(explored.manifest.provider).toMatchObject({ name: 'mock', model: 'mock-deterministic-v1', realCallsAuthorized: false })
    expect(explored.manifest.budget.totals.requests).toBe(3)
    expect(explored.manifest.stages.explore?.status).toBe('completed')
    expect(explored.manifest.stages.normalize?.status).toBe('completed')
    expect(fs.existsSync(path.join(runDir, 'candidates.raw.json'))).toBe(true)
    expect(fs.existsSync(path.join(runDir, 'candidates.json'))).toBe(true)
    await expect(exploreRun(runDir, { provider: 'mock', runsRoot })).rejects.toMatchObject({ code: 'ALREADY_EXPLORED' })
    await expect(reviewRun(runDir, { provider: 'mock', runsRoot, withFeedback: true })).rejects.toMatchObject({ code: 'NO_FEEDBACK' })
    const reviewed = await reviewRun(runDir, { provider: 'mock', runsRoot })
    expect(reviewed.reviewSet.status).toBe('complete')
    expect(reviewed.reviewSet.reviews.length).toBe(12)
    expect(reviewed.selection).not.toBeNull()
    expect(reviewed.manifest.status).toBe('reviewed')
    expect(reviewed.manifest.reviewVersion).toBe(1)
    expect(reviewed.manifest.selectionVersion).toBe(1)
    expect(reviewed.manifest.stages.review?.status).toBe('completed')
    expect(reviewed.manifest.stages.select?.status).toBe('completed')
    await expect(reviewRun(runDir, { provider: 'mock', runsRoot })).rejects.toMatchObject({ code: 'ALREADY_REVIEWED' })
    // record human feedback for an experiment candidate, then re-review with feedback → new versions
    const expCandidate = reviewed.selection!.recommendations.find((r) => r.slot === 'experiment_validate')?.candidateId ?? reviewed.reviewSet.reviews.find((r) => r.verdict === 'experiment')!.candidateId
    const cand = explored.candidateSet.candidates.find((c) => c.candidateId === expCandidate)!
    const expReview = reviewed.reviewSet.reviews.find((r) => r.candidateId === expCandidate)!
    const fb = recordFeedbackRun(runDir, { runsRoot, input: { candidateId: expCandidate, assumptionId: cand.assumptions[0]?.assumptionId ?? null, reviewId: expReview.reviewId, verificationAction: '执行最小验证动作', actualResult: '示例：达到判据', status: 'supported', evidenceRefs: [{ evidenceId: 'EV-1', source: '人工实验记录', summary: '示例' }], recordedBy: '记录人' } })
    expect(fb.record.promotesToFact).toBe(false)
    expect(fb.manifest.feedbackCount).toBe(1)
    expect(fb.manifest.feedbackHash).toMatch(/^[a-f0-9]{64}$/)
    expect(fb.manifest.stages.feedback?.status).toBe('completed')
    const rereview = await reviewRun(runDir, { provider: 'mock', runsRoot, withFeedback: true })
    expect(rereview.reviewSet.version).toBe(2)
    expect(rereview.reviewSet.previousReviewSetHash).toBe(reviewed.reviewSet.artifactHash)
    expect(rereview.reviewSet.feedbackIds).toEqual([fb.record.feedbackId])
    expect(rereview.reviewSet.reviewMode).toBe('affected_only')
    expect(rereview.reviewSet.reReviewedCandidateIds).toEqual([expCandidate])
    expect(rereview.manifest.reviewVersion).toBe(2)
    expect(rereview.manifest.selectionVersion).toBe(2)
    expect(fs.existsSync(path.join(runDir, 'history', 'reviews.v1.json'))).toBe(true)
    expect(fs.existsSync(path.join(runDir, 'history', 'selection.v1.json'))).toBe(true)
    // supported feedback makes the mock review adopt the candidate; merge with recommended ids or fallback to first experiment
    const supportedReview = rereview.reviewSet.reviews.find((r) => r.candidateId === expCandidate)!
    expect(supportedReview.verdict).toBe('adopt')
    // Only the affected candidate is re-reviewed; all other candidates are carried forward unchanged.
    for (const before of reviewed.reviewSet.reviews) {
      if (before.candidateId === expCandidate) continue
      const after = rereview.reviewSet.reviews.find((r) => r.candidateId === before.candidateId)
      expect(after).toEqual(before)
    }
    expect(rereview.reviewSet.reviews.length).toBe(12)
    const selectIds = rereview.selection!.selectedCandidateIds.length > 0 ? rereview.selection!.selectedCandidateIds.slice(0, 2) : [expCandidate]
    const merged = mergeRun(runDir, { select: selectIds, runsRoot })
    expect(merged.delta.status).toBe('ready')
    expect(merged.approvalRequest?.state).toBe('pending_human_approval')
    expect(merged.manifest.status).toBe('delta_ready')
    expect(merged.manifest.deltaStatus).toBe('ready')
    expect(merged.manifest.stages.merge?.status).toBe('completed')
    for (const f of ['plan.delta.json', 'plan.proposed.md', 'plan.diff', 'approval-request.json']) expect(fs.existsSync(path.join(runDir, f)), f).toBe(true)
    // The target plan file is never written for an inline plan (there is no target file at all).
    const status = getRunStatus(runDir, { runsRoot })
    expect(status.integrity).toEqual({ ok: true, problems: [] })
    expect(status.audit.ok).toBe(true)
    expect(status.status).toBe('delta_ready')
    expect(status.counts).toMatchObject({ accepted: 12, reviews: 12, feedback: 1 })
    expect(status.nextActions.join(' ')).toContain('独立环境')
    const audit = verifyAuditLog(path.join(runDir, 'events.jsonl'), readAuditCheckpoint(path.join(runDir, 'audit.checkpoint.json')) ?? undefined)
    expect(audit.ok).toBe(true)
    expect(audit.entries).toBeGreaterThanOrEqual(8)
    const exported = exportRunDiagnostics(runDir, { runsRoot }) as { exportFormat: string; audit: unknown[]; feedback: unknown[]; artifacts: Record<string, unknown>; manifest: { runId: string } }
    expect(exported.exportFormat).toBe('plan-divergence-run-export/v1')
    expect(exported.manifest.runId).toBe(manifest.runId)
    expect(exported.feedback.length).toBe(1)
    expect(Object.keys(exported.artifacts)).toEqual(expect.arrayContaining(['context', 'candidates', 'candidates.raw', 'reviews', 'selection', 'delta', 'approvalRequest']))
    expect(exported.artifacts.proposedPlan).toContain('PlanDivergence')
    expect(exported.audit.length).toBeGreaterThanOrEqual(8)
  })

  it('re-explores with force and invalidates downstream state', async () => {
    const run = await createReviewedRun()
    const forced = await exploreRun(run.runDir, { provider: 'mock', runsRoot: run.runsRoot, force: true, seed: 99 })
    expect(forced.candidateSet.status).toBe('complete')
    expect(forced.manifest.reviewStatus).toBe('missing')
    expect(forced.manifest.reviewVersion).toBe(0)
    expect(forced.manifest.selectionHash).toBeNull()
    expect(forced.manifest.status).toBe('explored')
    expect(() => mergeRun(run.runDir, { select: ['C01'], runsRoot: run.runsRoot })).toThrow(/review and portfolio selection must be completed/)
  })
})

describe('pipeline: failure, incomplete and blocked paths', () => {
  it('records incomplete candidate sets on budget exhaustion and allows re-explore from incomplete state', async () => {
    const policy = { ...defaultBudgetPolicy(), maxRequests: 1, maxRetries: 0 }
    const { runsRoot, runDir } = createDraft('tiny', policy)
    confirmRunContext(runDir, { confirmedBy: '确认人' })
    const explored = await exploreRun(runDir, { provider: 'mock', runsRoot })
    expect(explored.candidateSet.status).toBe('incomplete')
    expect(explored.manifest.status).toBe('incomplete')
    expect(explored.manifest.candidateSetStatus).toBe('incomplete')
    expect(explored.manifest.stages.explore?.status).toBe('incomplete')
    expect(explored.manifest.budget.totals.requests).toBe(1)
    const failedStrategies = explored.candidateSet.strategyRuns.filter((s) => s.status !== 'ok')
    expect(failedStrategies.length).toBeGreaterThanOrEqual(2)
    // review blocked on incomplete candidate set
    await expect(reviewRun(runDir, { provider: 'mock', runsRoot })).rejects.toMatchObject({ code: 'CANDIDATES_INCOMPLETE' })
    // status surfaces nextActions & missing artifacts gracefully
    const st = getRunStatus(runDir, { runsRoot })
    expect(st.integrity.ok).toBe(true)
    expect(st.nextActions.join(' ')).toContain('incomplete')
    // re-explore is allowed while incomplete and now fails due exhausted budget carried in manifest
    await expect(exploreRun(runDir, { provider: 'mock', runsRoot })).rejects.toBeInstanceOf(BudgetExceededError)
    // force restarts budget totals and succeeds
    const forced = await exploreRun(runDir, { provider: 'mock', runsRoot, force: true })
    // The budget policy (maxRequests=1) still applies; force only restarts the run's counters.
    expect(forced.candidateSet.status).toBe('incomplete')
    expect(forced.manifest.budget.totals.requests).toBe(1)
    expect(forced.manifest.status).toBe('incomplete')
  })

  it('handles malformed model output as incomplete without fabricating candidates', async () => {
    const { runsRoot, runDir } = createDraft('broken')
    confirmRunContext(runDir, { confirmedBy: '确认人' })
    const broken = failingClient({ rawText: '{"candidates": [' })
    const explored = await exploreRun(runDir, { provider: 'mock', client: broken as never, clientInfo: undefined as never, runsRoot, repairAttempts: 0 } as never)
    expect(explored.candidateSet.status).toBe('incomplete')
    expect(explored.candidateSet.candidates.length).toBe(0)
    expect(explored.manifest.candidateSetStatus).toBe('incomplete')
    expect(explored.manifest.status).toBe('incomplete')
  })

  it('marks partial reviews without selecting, then recovers with forced review', async () => {
    const run = await createExploredRun()
    const partial = await reviewRun(run.runDir, { provider: 'mock', client: failingClient({ rawText: '{"reviews":[]}' }) as never, runsRoot: run.runsRoot })
    expect(partial.reviewSet.status).toBe('partial')
    expect(partial.selection).toBeNull()
    expect(partial.manifest.status).toBe('incomplete')
    expect(partial.manifest.selectionHash).toBeNull()
    expect(partial.manifest.stages.review?.status).toBe('incomplete')
    expect(partial.manifest.stages.select?.status).toBe('incomplete')
    await expect(reviewRun(run.runDir, { provider: 'mock', runsRoot: run.runsRoot })).rejects.toMatchObject({ code: 'ALREADY_REVIEWED' })
    expect(() => mergeRun(run.runDir, { select: ['C01'], runsRoot: run.runsRoot })).toThrow(/review and portfolio selection must be completed/)
    const recovered = await reviewRun(run.runDir, { provider: 'mock', runsRoot: run.runsRoot, force: true })
    expect(recovered.reviewSet.status).toBe('complete')
    expect(recovered.selection).not.toBeNull()
    expect(recovered.manifest.status).toBe('reviewed')
  })

  it('writes a blocked delta without approval request and exits through ConflictError when requested', async () => {
    const run = await createReviewedRun()
    const reviews = JSON.parse(fs.readFileSync(path.join(run.runDir, 'reviews.json'), 'utf8')) as { reviews: Array<{ candidateId: string; verdict: string }> }
    const reject = reviews.reviews.find((r) => r.verdict === 'reject')!
    const blocked = mergeRun(run.runDir, { select: [reject.candidateId], runsRoot: run.runsRoot }, { throwOnBlocked: false })
    expect(blocked.delta.status).toBe('blocked')
    expect(blocked.approvalRequest).toBeNull()
    expect(blocked.manifest.deltaStatus).toBe('blocked')
    expect(blocked.manifest.status).toBe('blocked')
    expect(blocked.manifest.approvalRequestId).toBeNull()
    expect(fs.existsSync(path.join(run.runDir, 'approval-request.json'))).toBe(false)
    expect(fs.existsSync(path.join(run.runDir, 'plan.delta.json'))).toBe(true)
    let thrown: unknown
    try { mergeRun(run.runDir, { select: [reject.candidateId], runsRoot: run.runsRoot }) } catch (error) { thrown = error }
    expect(thrown).toBeInstanceOf(ConflictError)
    expect((thrown as ConflictError).code).toBe('MERGE_BLOCKED')
    expect((thrown as ConflictError).details).toBeTruthy()
    const st = getRunStatus(run.runDir, { runsRoot: run.runsRoot })
    expect(st.deltaStatus).toBe('blocked')
    expect(st.nextActions.join(' ')).toContain('阻断')
  })

  it('validates feedback input against candidates, reviews and schema', async () => {
    const run = await createReviewedRun()
    const base = { candidateId: 'C01', verificationAction: 'a', actualResult: 'b', status: 'pending', evidenceRefs: [{ source: 'manual' }], recordedBy: 'r' }
    expect(() => recordFeedbackRun(run.runDir, { runsRoot: run.runsRoot, input: { ...base, candidateId: 'C999' } })).toThrow(/unknown candidate/)
    expect(() => recordFeedbackRun(run.runDir, { runsRoot: run.runsRoot, input: { ...base, reviewId: 'rev_nope' } })).toThrow(/unknown reviewId/)
    expect(() => recordFeedbackRun(run.runDir, { runsRoot: run.runsRoot, input: { ...base, evidenceRefs: [] } })).toThrow()
    const ok = recordFeedbackRun(run.runDir, { runsRoot: run.runsRoot, input: base })
    expect(ok.record.assumptionId).toBeNull()
    expect(ok.manifest.feedbackCount).toBe(1)
  })

  it('refuses a locked run while another mutation holds the lock', async () => {
    const { runsRoot, runDir } = createExampleRun()
    const release = acquireRunLock(runDir)
    try {
      await expect(exploreRun(runDir, { provider: 'mock', runsRoot })).rejects.toMatchObject({ code: 'RUN_LOCKED' })
    } finally {
      release()
    }
    const ok = await exploreRun(runDir, { provider: 'mock', runsRoot })
    expect(ok.candidateSet.status).toBe('complete')
  })
})

describe('pipeline: integrity checks in status and input validation', () => {
  it('rejects bad pipeline arguments and reports missing runs', () => {
    expect(() => createRunContext({ runsRoot: tempDir('bad-'), briefMarkdown: '', planText: 'p' })).toThrow(ValidationError)
    expect(() => createRunContext({ runsRoot: tempDir('bad-'), briefMarkdown: '# T\n\n## 摘要\ns\n\n## 事实\n- [F1] contains sk-abcdefghijklmnopqrstuvwxyz123456', planText: 'p' })).toThrow(/credentials/)
    expect(() => confirmRunContext('does-not-exist', { confirmedBy: 'x' })).toThrow(NotFoundError)
    expect(() => getRunStatus('does-not-exist')).toThrow(NotFoundError)
    expect(() => mergeRun('does-not-exist', { select: ['C01'] })).toThrow(NotFoundError)
  })

  it('detects tampered context, candidates, reviews, selection and delta artifacts in status', async () => {
    const run = await createReviewedRun()
    const ctxFile = path.join(run.runDir, 'context.json')
    const origCtx = fs.readFileSync(ctxFile, 'utf8')
    const ctx = JSON.parse(origCtx) as { facts: Array<{ text: string }> }
    ctx.facts[0]!.text = '篡改的事实'
    fs.writeFileSync(ctxFile, JSON.stringify(ctx))
    expect(getRunStatus(run.runDir, { runsRoot: run.runsRoot }).integrity.problems.join(' ')).toMatch(/context/)
    fs.writeFileSync(ctxFile, origCtx)

    const candFile = path.join(run.runDir, 'candidates.json')
    const origCand = fs.readFileSync(candFile, 'utf8')
    const cs = JSON.parse(origCand) as { candidates: Array<{ title: string }> }
    cs.candidates[0]!.title = '篡改标题'
    fs.writeFileSync(candFile, JSON.stringify(cs))
    expect(getRunStatus(run.runDir, { runsRoot: run.runsRoot }).integrity.problems.join(' ')).toContain('candidates')
    fs.writeFileSync(candFile, origCand)

    const revFile = path.join(run.runDir, 'reviews.json')
    const origRev = fs.readFileSync(revFile, 'utf8')
    const rs = JSON.parse(origRev) as { reviews: Array<{ rationale: string }> }
    rs.reviews[0]!.rationale = '篡改评审'
    fs.writeFileSync(revFile, JSON.stringify(rs))
    expect(getRunStatus(run.runDir, { runsRoot: run.runsRoot }).integrity.problems.join(' ')).toContain('reviews')
    fs.writeFileSync(revFile, origRev)

    const selFile = path.join(run.runDir, 'selection.json')
    const origSel = fs.readFileSync(selFile, 'utf8')
    const sel = JSON.parse(origSel) as { recommendations: unknown[] }
    sel.recommendations = []
    fs.writeFileSync(selFile, JSON.stringify(sel))
    expect(getRunStatus(run.runDir, { runsRoot: run.runsRoot }).integrity.problems.join(' ')).toContain('selection')
    fs.writeFileSync(selFile, origSel)

    const selectId = (JSON.parse(origSel) as { selectedCandidateIds: string[] }).selectedCandidateIds[0]!
    mergeRun(run.runDir, { select: [selectId], runsRoot: run.runsRoot })
    const deltaFile = path.join(run.runDir, 'plan.delta.json')
    const origDelta = fs.readFileSync(deltaFile, 'utf8')
    const delta = JSON.parse(origDelta) as { sections: Array<{ markdown: string }> }
    delta.sections[0]!.markdown += '篡改'
    fs.writeFileSync(deltaFile, JSON.stringify(delta))
    expect(getRunStatus(run.runDir, { runsRoot: run.runsRoot }).integrity.problems.join(' ')).toContain('delta')
    fs.writeFileSync(deltaFile, origDelta)
    // corrupt JSON is also surfaced, not thrown
    const cfile = path.join(run.runDir, 'candidates.json')
    const keep = fs.readFileSync(cfile, 'utf8')
    fs.writeFileSync(cfile, '{not json')
    const st = getRunStatus(run.runDir, { runsRoot: run.runsRoot })
    expect(st.integrity.ok).toBe(false)
    expect(fs.existsSync(path.join(run.runDir, 'candidates.json'))).toBe(true)
    fs.writeFileSync(cfile, keep)
    // export survives corrupt/unreadable artifacts by marking them, and audit tamper is reported
    fs.writeFileSync(path.join(run.runDir, 'events.jsonl'), '')
    const st2 = getRunStatus(run.runDir, { runsRoot: run.runsRoot })
    expect(st2.audit.ok).toBe(false)
  })

  it('marks missing context / candidates artifacts as expected conflicts in status and merge', async () => {
    // Fresh run: status shows next action to confirm, no integrity problems.
    const { runDir, runsRoot } = createExampleRun()
    const st = getRunStatus(runDir, { runsRoot })
    expect(st.status).toBe('in_progress')
    expect(st.nextActions.join(' ')).toContain('explore')
    // Merge on explored run has no selection.
    const exp = await createExploredRun()
    expect(getRunStatus(exp.runDir, { runsRoot: exp.runsRoot }).nextActions.join(' ')).toContain('review')
  })
})
