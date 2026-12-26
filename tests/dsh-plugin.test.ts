import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import * as plugin from '../src/dsh-plugin/index.js'
import { createPlanDivergenceTool } from '../src/dsh-plugin/index.js'
import { confirmRunContext } from '../src/orchestration/pipeline.js'
import { exampleBrief, examplePlan, tempDir } from './helpers.js'

interface ToolValue { ok: boolean; status: string; summary: string; runId?: string; data?: Record<string, unknown> }

function harness(config: Record<string, unknown> = {}) {
  const cwd = tempDir('plugin-ws-')
  const registered: Array<Record<string, unknown>> = []
  let disposed = 0
  const ctx = {
    tools: { register: (tool: unknown) => { registered.push(tool as Record<string, unknown>); return () => { disposed += 1 } } },
    effect: (fn: () => (() => void) | void) => { const cleanup = fn(); return () => { if (cleanup) cleanup() } },
    workingDirectory: { ensure: async () => cwd },
  }
  const tool = createPlanDivergenceTool(ctx as never, config as never) as unknown as {
    name: string; description: string; parameters: Record<string, unknown>; output: { schema: Record<string, unknown>; render: (args: unknown, value: unknown) => Array<{ type: string; text: string }> }
    isConcurrencySafe: (args: unknown) => boolean
    execute: (args: unknown, exec: { agent: unknown; signal: AbortSignal }) => Promise<ToolValue>
  }
  const exec = { agent: { id: 'agent-1' }, signal: new AbortController().signal }
  return { cwd, ctx, tool, exec, registered, get disposed() { return disposed } }
}

describe('DSH plugin module and registration', () => {
  it('exports the host plugin contract and registers one tool through ctx.effect', () => {
    expect(plugin.name).toBe('plan-divergence')
    expect(plugin.inject).toEqual(['tools', 'workingDirectory'])
    expect(typeof plugin.apply).toBe('function')
    const h = harness()
    plugin.apply(h.ctx as never, { provider: 'mock' })
    expect(h.registered.length).toBe(1)
    expect(h.registered[0]!.name).toBe('plan_divergence')
    expect(String(h.registered[0]!.description)).toContain('规划发散引擎')
    expect(plugin.default).toMatchObject({ name: 'plan-divergence', inject: ['tools', 'workingDirectory'] })
    expect(h.tool.isConcurrencySafe({ action: 'status' })).toBe(true)
    expect(h.tool.isConcurrencySafe({ action: 'results' })).toBe(true)
    expect(h.tool.isConcurrencySafe({ action: 'explore' })).toBe(false)
    expect(h.tool.isConcurrencySafe(null)).toBe(false)
    const rendered = h.tool.output.render({}, { ok: true, status: 'ok', summary: 'hello', data: { a: 1 } })
    expect(rendered[0]!.type).toBe('text')
    expect(rendered[0]!.text).toContain('hello')
    expect(rendered[0]!.text).toContain('```json')
    const huge = 'x'.repeat(30000)
    expect(h.tool.output.render({}, { ok: true, status: 'ok', summary: 'big', data: { huge } })[0]!.text).toContain('输出已截断')
  })

  it('validates configuration fail-closed', () => {
    const h = harness()
    expect(() => createPlanDivergenceTool(h.ctx as never, { provider: 'nope' as never })).toThrow(/unsupported provider/)
    expect(() => createPlanDivergenceTool(h.ctx as never, { runsDir: '/abs/path' })).toThrow(/relative path/)
    expect(() => createPlanDivergenceTool(h.ctx as never, { runsDir: '../escape' })).toThrow(/relative path/)
    expect(() => createPlanDivergenceTool(h.ctx as never, { maxRequests: 0 })).toThrow(/maxRequests/)
    expect(() => createPlanDivergenceTool(h.ctx as never, { maxRetries: -1 })).toThrow(/maxRetries/)
    expect(() => createPlanDivergenceTool(h.ctx as never, { maxEstimatedCostUsd: 0 })).toThrow(/maxEstimatedCostUsd/)
    const ok = createPlanDivergenceTool(h.ctx as never, { maxEstimatedCostUsd: null, maxRetries: 0, maxTotalTokens: 5000 })
    expect(ok).toBeTruthy()
  })
})

describe('DSH plan_divergence tool workflow', () => {
  it('runs context → (human CLI confirmation) → explore → review → feedback → re-review → delta → status/results without touching the plan', async () => {
    const h = harness()
    const run = async (args: unknown) => h.tool.execute(args, h.exec)

    // invalid arguments
    expect((await run(null)).data?.error).toMatchObject({ code: 'TOOL_ARGS_INVALID' })
    expect((await run({ action: 'context' })).summary).toContain('需要 brief')
    expect((await run({ action: 'context', brief: exampleBrief() })).summary).toContain('需要 planText')
    expect((await run({ action: 'explore' })).data?.error).toMatchObject({ code: 'TOOL_RUN_ID_INVALID' })
    expect((await run({ action: 'explore', runId: '../etc' })).data?.error).toMatchObject({ code: 'TOOL_RUN_ID_INVALID' })
    expect((await run({ action: 'delta', runId: 'run_x' })).summary).toContain('需要 select')
    expect((await run({ action: 'feedback', runId: 'run_x' })).summary).toContain('需要 feedback')
    // real provider is not allowed by default config
    const real = await run({ action: 'explore', runId: 'run_x', provider: 'openai-compatible' })
    expect(real.ok).toBe(false)
    expect(real.summary).toContain('REAL_CALLS_NOT_AUTHORIZED')

    const authorized = createPlanDivergenceTool(h.ctx as never, { allowRealProviders: true })
    const override = await authorized.execute({ action: 'explore', runId: 'run_x', provider: 'openai-compatible', baseUrl: 'https://example.invalid' }, h.exec)
    expect(override.data?.error).toMatchObject({ code: 'TOOL_ARGS_INVALID' })

    // context
    const ctx = await run({ action: 'context', brief: exampleBrief(), planText: examplePlan(), name: '演示' })
    expect(ctx.ok).toBe(true)
    expect(ctx.status).toBe('awaiting_context_confirmation')
    expect(ctx.runId).toMatch(/^run_/)
    expect(ctx.data?.counts).toEqual({ facts: 4, hardConstraints: 3, softConstraints: 2, assumptions: 2, unknowns: 2 })
    expect(String(ctx.data?.nextHumanCommand)).toContain('plan-divergence confirm-context')
    expect(String(ctx.summary)).toContain('confirm-context')
    const runId = ctx.runId as string
    const relDir = String(ctx.data?.runDir)
    expect(relDir).toBe(`.plan-divergence/runs/${runId}`)
    const runDirAbs = path.join(h.cwd, relDir)
    expect(fs.existsSync(path.join(runDirAbs, 'context.json'))).toBe(true)

    // explore before human confirmation fails closed
    const early = await run({ action: 'explore', runId })
    expect(early.ok).toBe(false)
    expect(early.status).toBe('error')
    expect(early.summary).toContain('CONTEXT_NOT_CONFIRMED')
    // status before confirmation
    const stDraft = await run({ action: 'status', runId })
    expect(stDraft.ok).toBe(true)
    expect(stDraft.status).toBe('awaiting_context_confirmation')
    expect(String(stDraft.summary)).toContain('confirm-context')

    // The human does this in their own terminal; the tool has no confirm action.
    confirmRunContext(runDirAbs, { confirmedBy: '人类用户' })
    expect((await run({ action: 'confirm', runId } as never)).data?.error).toMatchObject({ code: 'TOOL_ARGS_INVALID' })

    const explore = await run({ action: 'explore', runId, provider: 'mock' })
    expect(explore.ok).toBe(true)
    expect(explore.status).toBe('complete')
    expect((explore.data?.candidates as unknown[]).length).toBe(12)
    expect(explore.data?.counts).toMatchObject({ accepted: 12 })
    expect(String(explore.summary)).toContain('下一步：调用 review')

    const review = await run({ action: 'review', runId })
    expect(review.ok).toBe(true)
    expect(review.status).toBe('reviewed')
    const recs = review.data?.recommendations as Array<{ candidateId: string; slot: string }>
    expect(Array.isArray(recs)).toBe(true)
    expect(recs.length).toBeGreaterThan(0)
    expect(review.data?.verdicts).toBeTruthy()
    // results retrieves full detail needed to present candidates to a human
    const results = await run({ action: 'results', runId, kind: 'candidates' })
    expect(results.ok).toBe(true)
    expect((results.data?.candidates as { items: unknown[] }).items.length).toBe(12)
    const firstCand = (results.data?.candidates as { items: Array<{ candidateId: string; assumptions: Array<{ assumptionId: string }> }> }).items.find((c) => c.assumptions.length > 0)!
    const reviewsResult = await run({ action: 'results', runId, kind: 'reviews' })
    expect((reviewsResult.data?.reviews as { items: unknown[] }).items.length).toBe(12)
    const selectionResult = await run({ action: 'results', runId, kind: 'selection' })
    expect((selectionResult.data?.selection as { recommendations: unknown[] }).recommendations.length).toBe(recs.length)
    const contextResult = await run({ action: 'results', runId, kind: 'context' })
    expect((contextResult.data?.context as { status: string }).status).toBe('frozen')

    // feedback recorded via the tool (on behalf of the reporting user), then re-review with feedback
    const fb = await run({ action: 'feedback', runId, feedback: { candidateId: firstCand.candidateId, assumptionId: firstCand.assumptions[0]!.assumptionId, verificationAction: '执行最小实验', actualResult: '示例：结果达到判据', status: 'supported', evidenceRefs: [{ source: '用户口头报告（示例）', summary: '示例摘要' }], recordedBy: '人类用户' } })
    expect(fb.ok).toBe(true)
    expect(fb.status).toBe('recorded')
    expect(fb.data?.promotesToFact).toBe(false)
    expect(fb.data?.feedbackCount).toBe(1)
    const rereview = await run({ action: 'review', runId, withFeedback: true })
    expect(rereview.ok).toBe(true)
    expect(rereview.data?.reviewVersion).toBe(2)
    expect(rereview.data?.reviewMode).toBe('affected_only')
    expect(rereview.data?.reReviewedCandidateIds).toEqual([firstCand.candidateId])
    expect(String(rereview.summary)).toContain('仅重审受影响候选')
    const recs2 = rereview.data?.recommendations as Array<{ candidateId: string }>
    expect(recs2.length).toBeGreaterThan(0)

    // delta: only generates proposed material; target plan file (none for inline runs) is never written
    const delta = await run({ action: 'delta', runId, select: recs2.slice(0, 2).map((r) => r.candidateId) })
    expect(delta.ok).toBe(true)
    expect(delta.status).toBe('ready')
    expect(String(delta.summary)).toContain('目标计划未被修改')
    expect(fs.existsSync(path.join(runDirAbs, 'plan.proposed.md'))).toBe(true)
    expect(fs.existsSync(path.join(runDirAbs, 'approval-request.json'))).toBe(true)
    expect(delta.data?.files).toMatchObject({ proposedPlan: `${relDir}/plan.proposed.md` })
    const status = await run({ action: 'status', runId })
    expect(status.ok).toBe(true)
    expect(status.status).toBe('delta_ready')
    const preview = await run({ action: 'results', runId, kind: 'diff' })
    expect(preview.data?.diff).toBe(fs.readFileSync(path.join(runDirAbs, 'plan.diff'), 'utf8'))
    expect(status.data?.integrity).toMatchObject({ ok: true })
    expect(status.data?.audit).toMatchObject({ ok: true })
    // delta with an ineligible candidate is blocked, not silently ignored
    const reviewsData = (await run({ action: 'results', runId, kind: 'reviews' })).data?.reviews as { items: Array<{ candidateId: string; verdict: string }> }
    const rejected = reviewsData.items.find((r) => r.verdict === 'reject')
    if (rejected) {
      const blocked = await run({ action: 'delta', runId, select: [rejected.candidateId] })
      expect(blocked.ok).toBe(false)
      expect(blocked.status).toBe('blocked')
      expect(String(blocked.summary)).toContain('合并被阻断')
    }
    // all results
    const all = await run({ action: 'results', runId, kind: 'all' })
    expect(all.ok).toBe(true)
    expect(all.data?.diff).toBe(rejected ? null : preview.data?.diff)
    const allData = all.data as Record<string, unknown>
    expect(allData).toHaveProperty('candidates')
    expect(allData).toHaveProperty('reviews')
    expect(allData).toHaveProperty('selection')
    expect(allData).toHaveProperty('delta')
    expect(allData).toHaveProperty('diff')
    expect(allData).toHaveProperty('context')


    if (rejected) {
      const statusBlocked = await run({ action: 'status', runId })
      expect(statusBlocked.ok).toBe(true)
      expect(statusBlocked.status).toBe('blocked')
    }
    const linkedArtifact = path.join(runDirAbs, 'manifest.json')
    fs.renameSync(linkedArtifact, linkedArtifact + '.original')
    fs.symlinkSync(h.cwd, linkedArtifact, 'junction')
    expect((await run({ action: 'results', runId })).ok).toBe(false)
    const missing = await run({ action: 'status', runId: 'run_missing' })
    expect(missing.ok).toBe(false)
    expect(missing.status).toBe('error')
  })

  it('returns structured errors for blocked/invalid operations and handles incomplete exploration', async () => {
    const h = harness({ maxRequests: 1, maxRetries: 0 })
    const run = async (args: unknown) => h.tool.execute(args, h.exec)
    const ctx = await run({ action: 'context', brief: exampleBrief(), planText: examplePlan() })
    const runId = ctx.runId as string
    confirmRunContext(path.join(h.cwd, String(ctx.data?.runDir)), { confirmedBy: '人' })
    const explore = await run({ action: 'explore', runId })
    expect(explore.ok).toBe(false)
    expect(explore.status).toBe('incomplete')
    expect(String(explore.summary)).toContain('incomplete')
    const review = await run({ action: 'review', runId })
    expect(review.ok).toBe(false)
    expect(review.status).toBe('error')
    const delta = await run({ action: 'delta', runId, select: ['C01'] })
    expect(delta.ok).toBe(false)
    const results = await run({ action: 'results', runId, kind: 'candidates' })
    expect(results.ok).toBe(true)
    const noCtx = h.tool.execute({ action: 'status', runId }, { agent: undefined, signal: new AbortController().signal })
    expect((await noCtx).ok).toBe(true)
  })

  it('fails cleanly when workingDirectory is unavailable', async () => {
    const ctx = { tools: { register: () => () => {} }, effect: (fn: () => void) => fn(), workingDirectory: { ensure: async () => { throw new Error('cwd unavailable') } } }
    const tool = createPlanDivergenceTool(ctx as never, {}) as unknown as { execute: (a: unknown, e: unknown) => Promise<ToolValue> }
    const r = await tool.execute({ action: 'status', runId: 'run_x' }, { agent: {}, signal: new AbortController().signal })
    expect(r.ok).toBe(false)
    expect(r.summary).toContain('cwd unavailable')
  })
})
