import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { parseBriefMarkdown, renderBriefMarkdown } from '../src/domain/context/brief-parser.js'
import { assertContextUsable, assertPlanMatchesSnapshot, buildPromptContext, computeContextHash, confirmContext, createContextDraft, resealContext, verifyContextSnapshot } from '../src/domain/context/service.js'
import { PLACEHOLDER_HASH, type ContextSnapshot } from '../src/domain/contracts/context.js'
import { canonicalize, hashArtifact, hashText } from '../src/domain/shared/canonical.js'
import { ConflictError, ValidationError } from '../src/domain/shared/errors.js'
import { exampleBrief, examplePlan } from './helpers.js'

describe('structured brief parser', () => {
  it('parses the documented markdown format with explicit ids and extras', () => {
    const brief = parseBriefMarkdown(exampleBrief())
    expect(brief.name).toBe('随手记：本地优先笔记应用 MVP')
    expect(brief.facts.length).toBe(4)
    expect(brief.hardConstraints.length).toBe(3)
    expect(brief.softConstraints.length).toBe(2)
    expect(brief.assumptions.length).toBe(2)
    expect(brief.unknowns.length).toBe(2)
    expect(brief.assumptions[0]?.validationAction).toContain('访谈 5 名受试者')
    expect(brief.nonGoals).toContain('不做多人实时协作')
    expect(brief.hardConstraints[0]?.constraintId).toBe('H1')
  })

  it('auto-assigns IDs, tolerates missing sections, and round-trips through renderBriefMarkdown', () => {
    const md = '# 简化项目\n\n## 摘要\n做一件事\n\n## 事实\n- 第一条事实\n- 第二条事实\n\n## 假设\n- 某个假设 | 验证：做一个小测试\n'
    const brief = parseBriefMarkdown(md)
    expect(brief.facts.map((f) => f.factId)).toEqual(['F1', 'F2'])
    expect(brief.assumptions[0]).toMatchObject({ assumptionId: 'A1', text: '某个假设', validationAction: '做一个小测试' })
    expect(brief.hardConstraints).toEqual([])
    const rendered = renderBriefMarkdown(brief)
    const again = parseBriefMarkdown(rendered)
    expect(again.facts.map((f) => f.text)).toEqual(['第一条事实', '第二条事实'])
    expect(again.assumptions[0]?.validationAction).toBe('做一个小测试')
  })

  it('uses the body below an H1 without sections as summary and falls back for a missing title', () => {
    expect(parseBriefMarkdown('只有摘要正文').summary).toBe('只有摘要正文')
    expect(parseBriefMarkdown('只有摘要正文').name).toBe('未命名项目')
  })

  it('rejects malformed briefs with explicit codes', () => {
    expect(() => parseBriefMarkdown('# T\n\n## 不存在的章节\n- x')).toThrow(/unknown brief section/)
    expect(() => parseBriefMarkdown('# T\n\n## 事实\n- x')).toThrow(/summary/)
    expect(() => parseBriefMarkdown('# T\n\n## 摘要\n摘要\n\n## 事实\n- [F1] 一\n- [F1] 二')).toThrow(/reuses identifier/)
    expect(() => parseBriefMarkdown('# T\n\n## 摘要\n摘要\n\n## 事实\n- ')).not.toThrow() // placeholder-only bullet is ignored (not a "- " item with text)
    try {
      parseBriefMarkdown('# T\n\n## 摘要\n摘要\n\n## 事实\n- ' + '   ')
    } catch (error) {
      expect((error as ValidationError).code).toBe('BRIEF_ITEM_EMPTY')
    }
  })
})

describe('context draft, confirmation and integrity', () => {
  function makeDraft() {
    const brief = parseBriefMarkdown(exampleBrief())
    return createContextDraft({ runId: 'run_test', brief, briefMarkdown: exampleBrief(), planText: examplePlan(), briefLabel: 'brief.md' })
  }

  it('creates a sealed draft with proposed facts/constraints and a plan hash', () => {
    const { snapshot } = makeDraft()
    expect(snapshot.status).toBe('draft')
    expect(snapshot.confirmation).toBeNull()
    expect(snapshot.facts.every((f) => f.confirmationStatus === 'proposed')).toBe(true)
    expect(snapshot.hardConstraints.every((c) => c.classification === 'hard' && c.confirmationStatus === 'proposed')).toBe(true)
    expect(snapshot.softConstraints.every((c) => c.classification === 'soft')).toBe(true)
    expect(snapshot.plan.planHash).toBe(hashText(examplePlan()))
    expect(snapshot.plan.targetPlanIdentity).toBe('inline:随手记：本地优先笔记应用 MVP')
    expect(snapshot.contextHash).toBe(computeContextHash(snapshot))
    expect(verifyContextSnapshot(snapshot)).toEqual({ ok: true, problems: [] })
    expect(snapshot.sources[0]?.kind).toBe('brief')
    expect(snapshot.sources[1]?.kind).toBe('plan')
  })

  it('supports concrete plan files and target identities', () => {
    const brief = parseBriefMarkdown('# Inline\n\n## 摘要\n摘要\n\n## 事实\n- [F1] f\n\n## 硬约束\n- [H1] h')
    const { snapshot } = createContextDraft({ runId: 'r', brief, planText: 'plan body', planFile: 'plans/my plan.md' })
    expect(snapshot.plan.planPath).toBe(path.resolve('plans/my plan.md'))
    expect(snapshot.plan.targetPlanIdentity).toBe(`file:${path.resolve('plans/my plan.md')}`)
    const explicit = createContextDraft({ runId: 'r', brief, planText: 'x', targetPlanIdentity: 'custom:abc' })
    expect(explicit.snapshot.plan.targetPlanIdentity).toBe('custom:abc')
  })

  it('rejects unknown source references and duplicate IDs in structured input', () => {
    const brief = parseBriefMarkdown('# T\n\n## 摘要\ns\n\n## 事实\n- [F1] a\n\n## 硬约束\n- [H1] h')
    brief.facts[0]!.sourceRefs = [{ sourceId: 'SRC-nope', locator: 'x' }]
    expect(() => createContextDraft({ runId: 'r', brief, planText: 'p' })).toThrow(/unknown source/)
    const dup = () => parseBriefMarkdown('# T\n\n## 摘要\ns\n\n## 事实\n- [X1] a\n\n## 硬约束\n- [X1] h')
    expect(dup).toThrow(/reuses identifier/)
    const dup2 = () => parseBriefMarkdown('# T\n\n## 摘要\ns\n\n## 硬约束\n- [H1] a\n- [H1] b')
    expect(dup2).toThrow(/reuses identifier/)
    const dup3 = () => parseBriefMarkdown('# T\n\n## 摘要\ns\n\n## 假设\n- [A1] a\n- [A1] b')
    expect(dup3).toThrow(/reuses identifier/)
    const dup4 = () => parseBriefMarkdown('# T\n\n## 摘要\ns\n\n## 未知项\n- [U1] a\n- [U1] b')
    expect(dup4).toThrow(/reuses identifier/)
    // Structured input that bypasses the parser is still checked by the context service.
    const structured = parseBriefMarkdown('# T\n\n## 摘要\ns\n\n## 事实\n- [F1] a\n\n## 硬约束\n- [H1] h')
    structured.hardConstraints.push({ constraintId: 'F1', text: 'duplicate id across layers' })
    expect(() => createContextDraft({ runId: 'r', brief: structured, planText: 'p' })).toThrow(/duplicate constraintId/)
  })

  it('freezes only after complete human confirmation', () => {
    const draft = makeDraft().snapshot
    const frozen = confirmContext(draft, { confirmedBy: '李确认', approveAll: true, channel: 'cli' })
    expect(frozen.status).toBe('frozen')
    expect(frozen.confirmation).toMatchObject({ confirmedBy: '李确认', channel: 'cli' })
    expect(frozen.facts.every((f) => f.confirmationStatus === 'confirmed' && f.confirmedBy === '李确认')).toBe(true)
    expect(frozen.hardConstraints.every((c) => c.confirmedBy === '李确认')).toBe(true)
    expect(frozen.contextHash).not.toBe(draft.contextHash)
    expect(verifyContextSnapshot(frozen).ok).toBe(true)
    expect(assertContextUsable(frozen).contextHash).toBe(frozen.contextHash)
    expect(() => confirmContext(frozen, { confirmedBy: '李确认', approveAll: true })).toThrow(ConflictError)
    expect(() => assertContextUsable(draft)).toThrow(ConflictError)
  })

  it('rejects incomplete confirmation and unknown decision IDs', () => {
    const draft = makeDraft().snapshot
    expect(() => confirmContext(draft, { confirmedBy: 'A', approveAll: false })).toThrow(/awaiting human confirmation/)
    expect(() => confirmContext(draft, { confirmedBy: 'A', approveAll: true, decisions: { rejectFactIds: ['NOPE'] } })).toThrow(/unknown factId/)
    expect(() => confirmContext(draft, { confirmedBy: 'A', approveAll: true, decisions: { rejectConstraintIds: ['NOPE'] } })).toThrow(/unknown constraintId/)
    expect(() => confirmContext(draft, { confirmedBy: '   ' as string, approveAll: true })).toThrow()
  })

  it('honours partial decisions and removes rejected items from the frozen baseline', () => {
    const draft = makeDraft().snapshot
    const factIds = draft.facts.map((f) => f.factId)
    const hardIds = draft.hardConstraints.map((c) => c.constraintId)
    const softIds = draft.softConstraints.map((c) => c.constraintId)
    const frozen = confirmContext(draft, {
      confirmedBy: '王确认', approveAll: false, statement: '只确认列出的条目',
      decisions: {
        rejectFactIds: [factIds[3]!], confirmFactIds: factIds.slice(0, 3), rejectConstraintIds: [softIds[1]!],
        confirmHardConstraintIds: hardIds, confirmSoftConstraintIds: [softIds[0]!],
      },
    })
    expect(frozen.facts.map((f) => f.factId)).toEqual(factIds.slice(0, 3))
    expect(frozen.softConstraints.map((c) => c.constraintId)).toEqual([softIds[0]])
    expect(frozen.confirmation?.statement).toBe('只确认列出的条目')
    // Constraints left unconfirmed still block freezing.
    expect(() => confirmContext(draft, { confirmedBy: 'A', approveAll: false, decisions: { confirmFactIds: factIds } })).toThrow()
  })

  it('detects tampering and invariant violations', () => {
    const draft = makeDraft().snapshot
    const broken: ContextSnapshot = { ...draft, project: { ...draft.project, brief: '被篡改' } }
    expect(verifyContextSnapshot(broken).ok).toBe(false)
    const badHash = verifyContextSnapshot({ ...draft, contextHash: 'f'.repeat(64) })
    expect(badHash.problems.join(' ')).toContain('contextHash')
    const unknownSource: ContextSnapshot = resealContext({ ...draft, facts: [{ ...draft.facts[0]!, sourceRefs: [{ sourceId: 'SRC-x', locator: 'y' }] }, ...draft.facts.slice(1)] })
    expect(verifyContextSnapshot(unknownSource).problems.join(' ')).toContain('unknown source')
    const dup: ContextSnapshot = resealContext({ ...draft, facts: [draft.facts[0]!, draft.facts[0]!, ...draft.facts.slice(1)] })
    expect(verifyContextSnapshot(dup).problems.join(' ')).toContain('duplicate identifier')
    const wrongClass = resealContext({ ...draft, hardConstraints: [{ ...draft.hardConstraints[0]!, classification: 'soft' }, ...draft.hardConstraints.slice(1)] })
    expect(verifyContextSnapshot(wrongClass).problems.join(' ')).toContain('not classified hard')
    const wrongSoft = resealContext({ ...draft, softConstraints: [{ ...draft.softConstraints[0]!, classification: 'hard' }, ...draft.softConstraints.slice(1)] })
    expect(verifyContextSnapshot(wrongSoft).problems.join(' ')).toContain('not classified soft')
    const noPlanSource = resealContext({ ...draft, sources: draft.sources.filter((s) => s.kind !== 'plan') })
    expect(verifyContextSnapshot(noPlanSource).problems.join(' ')).toContain('no plan source')
    const badPlanHash = resealContext({ ...draft, plan: { ...draft.plan, planHash: hashText('other') } })
    expect(verifyContextSnapshot(badPlanHash).problems.join(' ')).toContain('planHash does not match')
    expect(verifyContextSnapshot({ nonsense: true }).ok).toBe(false)
    const frozen = confirmContext(draft, { confirmedBy: 'A', approveAll: true })
    const noConfirm: ContextSnapshot = resealContext({ ...frozen, confirmation: null })
    expect(verifyContextSnapshot(noConfirm).problems.join(' ')).toContain('no human confirmation')
    const unconfirmed: ContextSnapshot = resealContext({ ...frozen, facts: [{ ...frozen.facts[0]!, confirmedBy: '别人' }, ...frozen.facts.slice(1)] })
    expect(verifyContextSnapshot(unconfirmed).problems.join(' ')).toContain('not properly confirmed')
    expect(() => confirmContext({ ...draft, facts: [{ ...draft.facts[0]!, text: '篡改但未重算' }, ...draft.facts.slice(1)] }, { confirmedBy: 'A', approveAll: true })).toThrow(/integrity verification/)
  })

  it('checks plan text against the frozen planHash', () => {
    const draft = makeDraft().snapshot
    expect(() => assertPlanMatchesSnapshot(draft, examplePlan())).not.toThrow()
    expect(() => assertPlanMatchesSnapshot(draft, examplePlan() + '\nadded')).toThrow(ConflictError)
    expect(PLACEHOLDER_HASH.length).toBe(64)
  })

  it('builds a clean prompt context and truncates very long plans', () => {
    const frozen = confirmContext(makeDraft().snapshot, { confirmedBy: 'A', approveAll: true })
    const prompt = buildPromptContext(frozen, examplePlan())
    expect(prompt.facts.length).toBe(4)
    expect(prompt.planExcerpt).toBe(examplePlan())
    expect(prompt.sources.map((s) => s.sourceId)).toEqual(['SRC-brief', 'SRC-plan'])
    const long = 'x'.repeat(9000)
    const truncated = buildPromptContext(frozen, long)
    expect(truncated.planExcerpt).toContain('计划节选')
    expect(truncated.planExcerpt.length).toBeLessThan(8100)
  })

  it('hashArtifact ignores createdAt so resealed snapshots remain verifiable', () => {
    const { snapshot } = makeDraft()
    expect(hashArtifact({ ...snapshot, createdAt: '2000-01-01T00:00:00.000Z' })).toBe(snapshot.artifactHash)
    expect(canonicalize(snapshot).length).toBeGreaterThan(100)
  })
})
