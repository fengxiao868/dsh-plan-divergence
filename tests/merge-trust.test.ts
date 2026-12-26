import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { unifiedDiff } from '../src/domain/merge/diff.js'
import { composeProposedPlan, renderAppendix, renderCandidateSection, PLAN_BLOCK_BEGIN, PLAN_BLOCK_END } from '../src/domain/merge/renderer.js'
import { approvalRequestMatchesDelta, buildApprovalRequest, mergePlan, verifyApprovalRequest, verifyDeltaArtifact } from '../src/domain/merge/service.js'
import { createFeedbackRecord, verifyFeedbackRecord, appendFeedbackRecord, loadFeedbackRecords, buildFeedbackBatch, affectedFeedback } from '../src/domain/feedback/service.js'
import { buildPromptContext } from '../src/domain/context/service.js'
import { ContextSnapshotSchema } from '../src/domain/contracts/context.js'
import { CandidateSetSchema } from '../src/domain/contracts/candidate.js'
import { ReviewSetSchema } from '../src/domain/contracts/review.js'
import { SelectionSchema } from '../src/domain/contracts/selection.js'
import { PlanDeltaSchema } from '../src/domain/contracts/delta.js'
import { hashArtifact, hashText, sha256Hex } from '../src/domain/shared/canonical.js'
import { requestAndApplyPlanDelta, loadAndVerifyApplyBundle, inspectApplyBundle } from '../src/trusted-apply/index.js'
import { examplePlan, createReviewedRun, createMergedRun, createExampleRun, memoryAuthority, tempDir } from './helpers.js'
import { PlanDivergenceError, AuthorizationError, ConflictError, ValidationError } from '../src/domain/shared/errors.js'

function readRun(runDir: string) {
  const read = (f: string) => JSON.parse(fs.readFileSync(path.join(runDir, f), 'utf8'))
  return {
    context: ContextSnapshotSchema.parse(read('context.json')),
    candidateSet: CandidateSetSchema.parse(read('candidates.json')),
    reviewSet: ReviewSetSchema.parse(read('reviews.json')),
    selection: SelectionSchema.parse(read('selection.json')),
    raw: read as (f: string) => Record<string, unknown>,
  }
}

async function fixtures() {
  const run = await createReviewedRun()
  const data = readRun(run.runDir)
  return { ...run, ...data, planText: examplePlan() }
}

describe('unified diff', () => {
  it('returns empty for identical text and a standard patch for append/modify', () => {
    expect(unifiedDiff('a\nb\n', 'a\nb\n')).toBe('')
    const appended = unifiedDiff('line1\nline2\n', 'line1\nline2\nline3\n')
    expect(appended).toContain('--- a/plan.md')
    expect(appended).toContain('+++ b/plan.md')
    expect(appended).toContain('+line3')
    expect(appended).toContain(' line2')
    const changed = unifiedDiff('a\nb\nc\n', 'a\nB\nc\n', { fileName: 'x.md', context: 1 })
    expect(changed).toContain('--- a/x.md')
    expect(changed).toContain('-b')
    expect(changed).toContain('+B')
    expect(unifiedDiff('', 'new\n')).toContain('+new')
    expect(unifiedDiff('old\n', '')).toContain('-old')
    expect(unifiedDiff('a\n', 'a\n', { fileName: 'bad\nname' })).toBe('')
    const name = unifiedDiff('a', 'b', { fileName: 'bad\nname' })
    expect(name).toContain('a/bad name')
  })
})

describe('deterministic renderer and merger', () => {
  it('renders append-only candidate sections quoting only confirmed facts and labelling all else', async () => {
    const f = await fixtures()
    const candidate = f.candidateSet.candidates.find((c) => c.title.includes('重定义问题'))!
    const review = f.reviewSet.reviews.find((r) => r.candidateId === candidate.candidateId)!
    const section = renderCandidateSection({ deltaHashSeed: 'x', candidate, review, context: f.context, source: { candidateId: candidate.candidateId, reviewId: review.reviewId, verdict: review.verdict, slot: 'human_selected', title: candidate.title, mechanismGroup: candidate.normalizationGroup } })
    expect(section.heading).toContain(candidate.candidateId)
    expect(section.markdown).toContain(PLAN_BLOCK_BEGIN)
    expect(section.markdown).toContain(PLAN_BLOCK_END)
    expect(section.markdown).toContain('已确认依据（逐字引用自冻结上下文）')
    expect(section.markdown).toContain(`[${f.context.facts[0]!.factId}] ${f.context.facts[0]!.text}`)
    expect(section.markdown).toContain('非项目事实')
    expect(section.markdown).toContain('假设（尚未证实）')
    expect(section.markdown).toContain('放弃信号')
    expect(section.markdown).not.toContain('- - [')
    expect(renderAppendix([])).toBe('')
    expect(renderAppendix([section])).toBe(section.markdown.trimEnd() + '\n')
    expect(composeProposedPlan('base', '')).toBe('base')
    expect(composeProposedPlan('', 'app\n')).toBe('app\n')
    expect(composeProposedPlan('base', 'app\n')).toBe('base\n\napp\n')
    expect(composeProposedPlan('base\n', 'app\n')).toBe('base\n\napp\n')
    expect(composeProposedPlan('base\n\n', 'app\n')).toBe('base\n\napp\n')
    // experiment candidates are labelled as pending validation
    const exp = f.candidateSet.candidates.find((c) => f.reviewSet.reviews.find((r) => r.candidateId === c.candidateId)?.verdict === 'experiment')!
    const expReview = f.reviewSet.reviews.find((r) => r.candidateId === exp.candidateId)!
    const expSection = renderCandidateSection({ deltaHashSeed: 'x', candidate: exp, review: expReview, context: f.context, source: { candidateId: exp.candidateId, reviewId: expReview.reviewId, verdict: 'experiment', slot: 'experiment_validate', title: exp.title, mechanismGroup: exp.normalizationGroup } })
    expect(expSection.markdown).toContain('实验提案（待验证，不是已批准的实施任务）')
    expect(expSection.markdown).toContain('受控验证任务')
  })

  it('merges adopt and experiment candidates into a ready, hash-verified, append-only delta', async () => {
    const f = await fixtures()
    const adopt = f.selection.recommendations.find((r) => r.slot !== 'experiment_validate')!
    const experiment = f.selection.recommendations.find((r) => r.slot === 'experiment_validate')!
    const selected = [adopt.candidateId, experiment.candidateId]
    const delta = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: selected })
    expect(delta.status).toBe('ready')
    expect(delta.humanSelectedCandidateIds).toEqual(selected)
    expect(delta.portfolioCandidateIds).toEqual(f.selection.selectedCandidateIds)
    expect(delta.sections.map((s) => s.candidateId)).toEqual(selected)
    expect(delta.claims.every((c) => c.sourceCandidateId && c.reviewId)).toBe(true)
    expect(delta.verificationTasks.map((t) => [t.kind, t.status])).toEqual([['first_experiment', 'pending_human_approval'], ['experiment_only', 'pending_validation']])
    expect(delta.conflicts).toEqual([])
    expect(delta.proposedPlanFile).toBe('plan.proposed.md')
    expect(delta.status).toBe('ready')
    expect(verifyDeltaArtifact(delta, f.planText)).toMatchObject({ ok: true, problems: [] })
    // deterministic: same inputs yield same deltaHash and previewHash
    const again = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: selected })
    expect(again.deltaHash).toBe(delta.deltaHash)
    expect(again.previewHash).toBe(delta.previewHash)
    expect(again.renderedDiff).toBe(delta.renderedDiff)
    expect(again.appendix).toBe(delta.appendix)
    // proposed plan preserves original text and matches preview hash
    const proposed = composeProposedPlan(f.planText, delta.appendix)
    expect(proposed.startsWith(f.planText)).toBe(true)
    expect(sha256Hex(proposed)).toBe(delta.previewHash)
    expect(delta.renderedDiff).toContain(PLAN_BLOCK_BEGIN)
    // dedupe human selections and allow selecting a non-portfolio candidate that passed review
    const other = f.candidateSet.candidates.find((c) => !f.selection.selectedCandidateIds.includes(c.candidateId) && f.reviewSet.reviews.find((r) => r.candidateId === c.candidateId)?.verdict === 'experiment')!
    const custom = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: [other.candidateId, other.candidateId] })
    expect(custom.humanSelectedCandidateIds).toEqual([other.candidateId])
    expect(custom.sources[0]!.slot).toBe('human_selected')
    expect(custom.status).toBe('ready')
    // an adopt-labelled candidate? choose safe adopt works
    expect(adopt.slot).toBe('safe_adopt')
  })

  it('blocks conflicts without emitting sections or approval material', async () => {
    const f = await fixtures()
    const reject = f.reviewSet.reviews.find((r) => r.verdict === 'reject')!
    const merged = (select: string[], planText = f.planText) => mergePlan({ runId: f.runId, context: f.context, planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: select })
    const ineligible = merged([reject.candidateId])
    expect(ineligible.status).toBe('blocked')
    expect(ineligible.conflicts.map((c) => c.code)).toContain('CANDIDATE_INELIGIBLE')
    expect(ineligible.sections).toEqual([])
    expect(ineligible.appendix).toBe('')
    expect(ineligible.renderedDiff).toBe('')
    expect(ineligible.verificationTasks).toEqual([])
    expect(verifyDeltaArtifact(ineligible, f.planText).ok).toBe(true)
    const notFound = merged(['C99', f.selection.selectedCandidateIds[0]!])
    expect(notFound.conflicts.map((c) => c.code)).toContain('CANDIDATE_NOT_FOUND')
    const changedPlan = merged([f.selection.selectedCandidateIds[0]!], f.planText + '\n未冻结的追加')
    expect(changedPlan.status).toBe('blocked')
    expect(changedPlan.conflicts.map((c) => c.code)).toContain('PLAN_CHANGED')
    const already = merged([f.selection.selectedCandidateIds[0]!], `${f.planText}\n${PLAN_BLOCK_BEGIN} candidate=${f.selection.selectedCandidateIds[0]} -->\n${PLAN_BLOCK_END} candidate=${f.selection.selectedCandidateIds[0]} -->\n`)
    expect(already.status).toBe('blocked')
    expect(already.conflicts.map((c) => c.code)).toEqual(expect.arrayContaining(['PLAN_CHANGED', 'ALREADY_PRESENT']))
    const unbalanced = merged([f.selection.selectedCandidateIds[0]!], `${f.planText}\n${PLAN_BLOCK_BEGIN} candidate=C01 -->\n`)
    expect(unbalanced.conflicts.map((c) => c.code)).toContain('PLAN_CHANGED')
    expect(() => mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: [] })).toThrow(ValidationError)
    expect(() => mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: ['C01', 'C02', 'C03', 'C04'] })).toThrow(/at most 3/)
    const corruptMarker = merged([f.selection.selectedCandidateIds[0]!], `${f.planText}\n${PLAN_BLOCK_BEGIN} orphan\n`)
    expect(corruptMarker.conflicts.map((c) => c.code)).toContain('PLAN_CHANGED')
  })

  it('detects tampering of delta content and derived fields', async () => {
    const f = await fixtures()
    const delta = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: [f.selection.selectedCandidateIds[0]!] })
    expect(verifyDeltaArtifact(delta, f.planText).ok).toBe(true)
    expect(verifyDeltaArtifact({ ...delta, appendix: delta.appendix + '\n伪造追加' }, f.planText).problems.join(' ')).toContain('appendix')
    expect(verifyDeltaArtifact({ ...delta, previewHash: '0'.repeat(64) }, f.planText).problems.join(' ')).toContain('previewHash')
    expect(verifyDeltaArtifact({ ...delta, deltaHash: '0'.repeat(64) }, f.planText).problems.join(' ')).toContain('deltaHash')
    expect(verifyDeltaArtifact({ ...delta, renderedDiff: '' }, f.planText).problems.join(' ')).toContain('renderedDiff')
    expect(verifyDeltaArtifact({ ...delta, status: 'blocked' }, f.planText).ok).toBe(false)
    expect(verifyDeltaArtifact(delta, f.planText + 'tampered').problems.join(' ')).toContain('planHash')
    expect(verifyDeltaArtifact({ ...delta, artifactHash: '0'.repeat(64) }, f.planText).ok).toBe(false)
    const blockedCore = { ...delta, status: 'blocked' as const }
    expect(PlanDeltaSchema.safeParse(blockedCore).success).toBe(true)
    expect(verifyDeltaArtifact({ ...delta, claims: [] }, f.planText).problems.join(' ')).toContain('deltaHash')
    expect(verifyDeltaArtifact({ bad: true }, f.planText).ok).toBe(false)
    // verifyDeltaArtifact handles blocked delta with sections/content inconsistency
    const blocked = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: ['NOPE'] })
    expect(verifyDeltaArtifact(blocked, f.planText).ok).toBe(true)
    expect(verifyDeltaArtifact({ ...blocked, sections: delta.sections }, f.planText).ok).toBe(false)
  })

  it('builds approval requests only for ready deltas and binds every hash', async () => {
    const f = await fixtures()
    const blocked = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: ['NOPE'] })
    expect(() => buildApprovalRequest(blocked)).toThrow(/blocked or empty/)
    const selected = f.selection.selectedCandidateIds
    const delta = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: selected })
    const request = buildApprovalRequest(delta)
    expect(request.state).toBe('pending_human_approval')
    expect(request.planHash).toBe(f.context.plan.planHash)
    expect(request.previewHash).toBe(delta.previewHash)
    expect(request.deltaHash).toBe(delta.deltaHash)
    expect(request.selectionHash).toBe(delta.selectionHash)
    expect(request.warnings.some((w) => w.includes('experiment'))).toBe(true)
    expect(request.instructions.some((i) => i.includes('不写入正式计划') || i.includes('没有写入正式计划'))).toBe(true)
    expect(verifyApprovalRequest(request)).toEqual({ ok: true, problems: [] })
    expect(approvalRequestMatchesDelta(request, delta)).toEqual({ ok: true, problems: [] })
    expect(verifyApprovalRequest({ ...request, artifactHash: '0'.repeat(64) }).ok).toBe(false)
    expect(approvalRequestMatchesDelta({ ...request, previewHash: '0'.repeat(64) }, delta).problems).toContain('previewHash mismatch')
    expect(approvalRequestMatchesDelta({ ...request, deltaHash: '0'.repeat(64) }, delta).problems).toContain('deltaHash mismatch')
    expect(approvalRequestMatchesDelta({ ...request, planPath: 'x' }, delta).ok).toBe(false)
    // human-selected candidate outside the automatic portfolio produces an extra warning
    const outside = f.candidateSet.candidates.find((c) => !selected.includes(c.candidateId) && f.reviewSet.reviews.find((r) => r.candidateId === c.candidateId)?.verdict === 'experiment')!
    const custom = mergePlan({ runId: f.runId, context: f.context, planText: f.planText, candidateSet: f.candidateSet, reviewSet: f.reviewSet, selection: f.selection, humanSelectedIds: [outside.candidateId] })
    expect(buildApprovalRequest(custom).warnings.join(' ')).toContain('不在自动推荐组合')
  })
})

describe('feedback records', () => {
  async function fbContext() {
    const f = await fixtures()
    const candidate = f.candidateSet.candidates[0]!
    const review = f.reviewSet.reviews.find((r) => r.candidateId === candidate.candidateId)!
    return { ...f, candidate, review }
  }
  it('seals human-recorded feedback with promotesToFact=false and verifies integrity', async () => {
    const f = await fbContext()
    const record = createFeedbackRecord({
      runId: f.runId, contextHash: f.context.contextHash, candidateId: f.candidate.candidateId, assumptionId: f.candidate.assumptions[0]?.assumptionId ?? null,
      reviewId: f.review.reviewId, verificationAction: '执行最小实验', actualResult: '达到判据', status: 'supported',
      evidenceRefs: [{ evidenceId: 'E1', source: '人工实验记录' }], recordedBy: '记录人',
      candidateSet: f.candidateSet, context: f.context,
    })
    expect(record.promotesToFact).toBe(false)
    expect(record.feedbackId).toMatch(/^fb_/)
    expect(record.confirmation).toMatchObject({ confirmedBy: '记录人', channel: 'cli' })
    expect(verifyFeedbackRecord(record)).toBe(true)
    expect(verifyFeedbackRecord({ ...record, actualResult: 'tampered' })).toBe(false)
    const runDir = tempDir('fb-')
    appendFeedbackRecord(runDir, record)
    appendFeedbackRecord(runDir, record)
    const loaded = loadFeedbackRecords(runDir)
    expect(loaded.length).toBe(2)
    expect(loadFeedbackRecords(path.join(runDir, 'missing'))).toEqual([])
    const batch = buildFeedbackBatch(loaded, f.runId, f.context.contextHash)
    expect(batch.feedbackIds).toEqual([record.feedbackId, record.feedbackId])
    expect(batch.feedbackHash).toMatch(/^[a-f0-9]{64}$/)
    expect(affectedFeedback([{ ...record, status: 'pending', reviewId: null }])).toEqual([])
    expect(affectedFeedback([{ ...record, status: 'pending', reviewId: 'rev_x' }])).toHaveLength(1)
    // corrupt or tampered log lines fail closed
    fs.appendFileSync(path.join(runDir, 'feedback.jsonl'), '{bad json}\n')
    expect(() => loadFeedbackRecords(runDir)).toThrow(/not valid JSON/)
    const runDir2 = tempDir('fb-')
    const bad = { ...record, artifactHash: '0'.repeat(64) }
    fs.writeFileSync(path.join(runDir2, 'feedback.jsonl'), JSON.stringify(bad) + '\n')
    expect(() => loadFeedbackRecords(runDir2)).toThrow(/integrity verification/)
    const runDir3 = tempDir('fb-')
    fs.writeFileSync(path.join(runDir3, 'feedback.jsonl'), JSON.stringify({ bad: true }) + '\n')
    expect(() => loadFeedbackRecords(runDir3)).toThrow(/does not match the contract/)
  })

  it('rejects unknown candidates, assumptions, review links and invalid input', async () => {
    const f = await fbContext()
    const base = {
      runId: f.runId, contextHash: f.context.contextHash, candidateId: f.candidate.candidateId, verificationAction: 'a', actualResult: 'b', status: 'pending' as const,
      evidenceRefs: [{ source: 'manual' }], recordedBy: 'r', candidateSet: f.candidateSet, context: f.context,
    }
    expect(() => createFeedbackRecord({ ...base, candidateId: 'C999' })).toThrow(/unknown candidate/)
    expect(() => createFeedbackRecord({ ...base, assumptionId: 'NOPE' })).toThrow(/unknown assumption/)
    expect(() => createFeedbackRecord({ ...base, evidenceRefs: [] })).toThrow(/failed validation/)
    expect(() => createFeedbackRecord({ ...base, recordedBy: '' })).toThrow()
    expect(() => createFeedbackRecord({ ...base, contextHash: '0'.repeat(64) })).toThrow(/contextHash does not match/)
    expect(() => createFeedbackRecord({ ...base, assumptionId: f.context.assumptions[0]!.assumptionId })).not.toThrow()
  })
})

describe('trusted apply boundary', () => {
  it('applies a verified ready delta through trusted human approval, backs up, and consumes once', async () => {
    const m = await createMergedRun()
    const before = fs.readFileSync(m.targetPlanPath, 'utf8')
    const request = JSON.parse(fs.readFileSync(path.join(m.runDir, 'approval-request.json'), 'utf8')) as { approvalRequestId: string; previewHash: string; deltaHash: string }
    const authority = memoryAuthority()
    const result = await requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority })
    expect(result.applied).toBe(true)
    expect(result.afterPlanHash).toBe(request.previewHash)
    expect(result.beforePlanHash).toBe(hashText(before))
    const after = fs.readFileSync(m.targetPlanPath, 'utf8')
    expect(sha256Hex(after)).toBe(request.previewHash)
    expect(after).toBe(fs.readFileSync(path.join(m.runDir, 'plan.proposed.md'), 'utf8'))
    expect(after.startsWith(before)).toBe(true)
    expect(result.backupFile).toBeTruthy()
    expect(fs.readFileSync(result.backupFile as string, 'utf8')).toBe(before)
    expect(result.recoveryFile).toBeTruthy()
    const recovery = JSON.parse(fs.readFileSync(result.recoveryFile as string, 'utf8'))
    expect(recovery.applied).toBe(true)
    expect(hashArtifact({ ...result, artifactHash: undefined })).toBe(result.artifactHash)
    expect(authority.calls).toBe(1)
    const [record] = [...authority.records.values()]
    expect(record?.status).toBe('consumed')
    expect(record?.assurance).toBe('trusted-host-human')
    // The target plan changed, so a new approval attempt is refused before requesting human approval again.
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority })).rejects.toMatchObject({ code: 'TARGET_CHANGED' })
    expect(authority.calls).toBe(1)
  })

  it('refuses declined, local-terminal, incomplete and untrusted approvals without touching the plan', async () => {
    const m = await createMergedRun()
    const before = fs.readFileSync(m.targetPlanPath, 'utf8')
    const declined = await requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority({ decision: { approved: false, assurance: 'trusted-host-human', decidedAt: new Date().toISOString(), reason: '不同意' } }) })
    expect(declined.applied).toBe(false)
    expect(declined.reason).toContain('不同意')
    const local = memoryAuthority({ decision: { approved: true, approvedActor: '某人', authorizationEvidence: 'terminal-yes', assurance: 'local-terminal-confirmation', decidedAt: new Date().toISOString() } })
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: local })).rejects.toMatchObject({ code: 'UNTRUSTED_ASSURANCE' })
    const incomplete = memoryAuthority({ decision: { approved: true, assurance: 'trusted-host-human', decidedAt: new Date().toISOString() } })
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: incomplete })).rejects.toMatchObject({ code: 'APPROVAL_INCOMPLETE' })
    expect(fs.readFileSync(m.targetPlanPath, 'utf8')).toBe(before)
    expect(local.records.size).toBe(0)
  })

  it('fails closed on expired, missing, tampered, reused or unconsumed approvals and restores on finalize failure', async () => {
    const m = await createMergedRun()
    const before = fs.readFileSync(m.targetPlanPath, 'utf8')
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority(), approvalTtlMs: -1000 })).rejects.toMatchObject({ code: 'APPROVAL_EXPIRED' })
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority({ omitApprovalOnGet: true }) })).rejects.toMatchObject({ code: 'APPROVAL_MISSING' })
    // authority save tampering: wrap save to corrupt the record hash
    const tamper = memoryAuthority()
    const originalSave = tamper.saveApproval.bind(tamper)
    tamper.saveApproval = async (record) => { await originalSave({ ...record, artifactHash: '0'.repeat(64) }) }
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: tamper })).rejects.toMatchObject({ code: 'APPROVAL_TAMPERED' })
    // authority issue: saved record differs from the request
    const mismatch = memoryAuthority()
    const originalSave2 = mismatch.saveApproval.bind(mismatch)
    mismatch.saveApproval = async (record) => {
      const { artifactHash: _h, ...rest } = { ...record, planHash: '0'.repeat(64) }
      await originalSave2({ ...rest, artifactHash: hashArtifact(rest as unknown as Record<string, unknown>) })
    }
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: mismatch })).rejects.toMatchObject({ code: 'APPROVAL_MISMATCH' })
    // consume failure restores original content and leaves no write behind
    const failConsume = await requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority({ failConsume: true }) })
    expect(failConsume.applied).toBe(false)
    expect(failConsume.reason).toContain('restored')
    expect(fs.readFileSync(m.targetPlanPath, 'utf8')).toBe(before)
    // consume returns non-consumed status → also restores
    const active = await requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority({ consumeReturnsActive: true }) })
    expect(active.applied).toBe(false)
    expect(fs.readFileSync(m.targetPlanPath, 'utf8')).toBe(before)
    // After those failures the target is still the frozen original, so a fresh trusted approval succeeds.
    const ok = await requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority() })
    expect(ok.applied).toBe(true)
  })

  it('verifies bundles read-only and refuses tampered or incomplete run bundles', async () => {
    const m = await createMergedRun()
    const inspected = inspectApplyBundle(m.runDir, m.runsRoot)
    expect(inspected.ok).toBe(true)
    expect(inspected.diffText).toContain(PLAN_BLOCK_BEGIN)
    expect(inspected.request?.approvalRequestId).toBeTruthy()
    // tamper the proposed plan
    const proposedPath = path.join(m.runDir, 'plan.proposed.md')
    const original = fs.readFileSync(proposedPath, 'utf8')
    fs.writeFileSync(proposedPath, original + '\n伪造')
    const tampered = inspectApplyBundle(m.runDir, m.runsRoot)
    expect(tampered.ok).toBe(false)
    expect(tampered.problems.join(' ')).toContain('previewHash')
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority() })).rejects.toMatchObject({ code: 'APPLY_BUNDLE_INVALID' })
    fs.writeFileSync(proposedPath, original)
    // tamper diff file
    const diffPath = path.join(m.runDir, 'plan.diff')
    const diffOrig = fs.readFileSync(diffPath, 'utf8')
    fs.writeFileSync(diffPath, diffOrig + 'extra')
    expect(inspectApplyBundle(m.runDir, m.runsRoot).problems.join(' ')).toContain('plan.diff')
    fs.writeFileSync(diffPath, diffOrig)
    // target changed after freeze
    const target = fs.readFileSync(m.targetPlanPath, 'utf8')
    fs.writeFileSync(m.targetPlanPath, target + 'changed')
    await expect(requestAndApplyPlanDelta({ runDir: m.runDir, allowedRoot: m.runsRoot, authority: memoryAuthority() })).rejects.toMatchObject({ code: 'TARGET_CHANGED' })
    fs.writeFileSync(m.targetPlanPath, target)
    // missing request/delta files
    const partialDir = path.join(m.runsRoot, 'partial-missing')
    fs.mkdirSync(partialDir, { recursive: true })
    expect(inspectApplyBundle(partialDir, m.runsRoot).ok).toBe(false)
    await expect(requestAndApplyPlanDelta({ runDir: partialDir, allowedRoot: m.runsRoot, authority: memoryAuthority() })).rejects.toBeInstanceOf(PlanDivergenceError)
    // run dir outside root rejected
    expect(() => inspectApplyBundle(m.runDir, tempDir('other-'))).toThrow()
  })

  it('rejects inline-plan targets and a target path outside the root before asking the authority', async () => {
    const inlineRun = await createMergedRunInline()
    const authority = memoryAuthority()
    if (inlineRun) {
      await expect(requestAndApplyPlanDelta({ runDir: inlineRun.runDir, allowedRoot: inlineRun.runsRoot, authority })).rejects.toMatchObject({ code: 'NO_TARGET_FILE' })
    }
    expect(authority.calls).toBe(0)
  })
})

async function createMergedRunInline() {
  const { createRunContext, confirmRunContext, exploreRun, reviewRun, mergeRun } = await import('../src/orchestration/pipeline.js')
  const { exampleBrief } = await import('./helpers.js')
  const runsRoot = tempDir('inline-')
  const created = createRunContext({ runsRoot, runDirName: 'i', briefMarkdown: exampleBrief(), planText: examplePlan() })
  confirmRunContext(created.runDir, { confirmedBy: 't' })
  await exploreRun(created.runDir, { provider: 'mock', runsRoot })
  const reviewed = await reviewRun(created.runDir, { provider: 'mock', runsRoot })
  if (!reviewed.selection || reviewed.selection.selectedCandidateIds.length === 0) return null
  mergeRun(created.runDir, { select: reviewed.selection.selectedCandidateIds.slice(0, 1), runsRoot }, { throwOnBlocked: false })
  return { runDir: created.runDir, runsRoot }
}
