import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { runCreative } from '../src/creative/service.js'
import { runGameDesign, runGameDesignReviewForExistingRun } from '../src/creative/game.js'
import { apply, createCreativeFetchHandler, createCreativeReviewFetchHandler, createGameDesignFetchHandler, createGameDesignReviewFetchHandler, createPlanDivergenceTool } from '../src/dsh-plugin/index.js'
import { MockLLMClient } from '../src/gateway/mock.js'
import { runGameDesignReview } from '../src/creative/game-review.js'
import { runCreativeReviewForExistingRun } from '../src/creative/service.js'
import { tempDir } from './helpers.js'
import type { LLMClient, LLMResponse } from '../src/gateway/types.js'

const BRIEF = '# 社区面包店的周三试吃\n\n社区面包店想用每月不超过 1500 元的预算，让刚搬来的年轻邻居在 30 天内愿意进店、复访并带朋友来。\n'

function failingClient(rawText: string): LLMClient {
  return {
    provider: 'mock',
    capabilities: {
      supportsTemperature: true, supportsSeed: true, supportsJsonObject: true, supportsJsonSchema: false,
      maxOutputTokens: 4096, pricing: { inputUsdPerMillion: 0, outputUsdPerMillion: 0 },
    },
    async generate(): Promise<LLMResponse> {
      return {
        status: 'ok', rawText, providerRequestId: 'fake-1',
        usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15, source: 'estimated' },
        model: 'fake-model', latencyMs: 1, finishReason: 'stop',
      }
    },
  }
}

describe('Creative Mode service', () => {
  it('runs the four-stage protocol with mock, writes artifacts, keeps private material local, and never touches a plan', async () => {
    const root = tempDir('creative-root-')
    const material = '那句我删掉没发的话：其实我们最怕的是店员每天多花半小时。'
    const result = await runCreative({ briefMarkdown: BRIEF, material, runsRoot: root, provider: 'mock' })
    expect(result.status).toBe('complete')
    expect(result.realCalls).toBe(false)
    expect(result.materialProvided).toBe(true)
    expect(result.runId).toMatch(/^creative_/)
    expect(result.seeds.length).toBeGreaterThanOrEqual(10)
    expect(result.hybrids.length).toBeGreaterThanOrEqual(3)
    expect(result.critiques.length).toBe(result.hybrids.length)
    expect(result.finalists.length).toBeGreaterThanOrEqual(2)
    expect(result.finalists.length).toBeLessThanOrEqual(4)
    expect(result.budget.requests).toBe(4)
    expect(path.resolve(result.runDir).startsWith(path.resolve(root))).toBe(true)
    for (const file of ['brief.md', 'material.private.md', 'seeds.json', 'hybrids.json', 'critiques.json', 'finalists.json', 'summary.md', 'manifest.json']) {
      expect(fs.existsSync(path.join(result.runDir, file))).toBe(true)
    }
    // No plan, delta, approval or proposal files are produced by Creative Mode.
    for (const forbidden of ['plan.base.md', 'plan.delta.json', 'plan.proposed.md', 'approval-request.json']) {
      expect(fs.existsSync(path.join(result.runDir, forbidden))).toBe(false)
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(result.runDir, 'manifest.json'), 'utf8')) as { status: string; stages: Array<{ stage: string; status: string }>; prompts: Record<string, unknown> }
    expect(manifest.status).toBe('complete')
    expect(manifest.stages.map((s) => s.stage)).toEqual(['seed', 'hybrid', 'critique', 'finalize'])
    expect(Object.keys(manifest.prompts).sort()).toEqual(['critique', 'finalize', 'hybrid', 'seed'])
    expect(result.summaryMarkdown).toContain('离线 Mock')
    expect(result.summaryMarkdown).toContain('不代表真实模型的创意水平')
    expect(result.summaryMarkdown).toContain('不是执行授权')
    expect(result.finalists[0]!.title.length).toBeGreaterThan(0)
    expect(result.seeds.some((s) => s.source === 'material')).toBe(true)
    // Material is kept local to the run directory and not echoed in the reader-facing summary.
    expect(result.summaryMarkdown).not.toContain('其实我们最怕的是店员每天多花半小时')
  })

  it('fails closed on empty brief, secrets in material, real calls without authorization, and invalid model output', async () => {
    const root = tempDir('creative-root-')
    await expect(runCreative({ briefMarkdown: '   ', runsRoot: root })).rejects.toMatchObject({ code: 'CREATIVE_BRIEF_REQUIRED' })
    await expect(runCreative({ briefMarkdown: BRIEF, material: '我的 key 是 sk-abcdefghijklmnopqrstuvwx', runsRoot: root })).rejects.toMatchObject({ code: 'SECRET_DETECTED' })
    await expect(runCreative({ briefMarkdown: BRIEF, runsRoot: root, provider: 'openai-compatible' })).rejects.toMatchObject({ code: 'REAL_CALLS_NOT_AUTHORIZED' })
    await expect(runCreative({ briefMarkdown: BRIEF, runsRoot: root, client: failingClient('this is not json') })).rejects.toMatchObject({ code: 'CREATIVE_MODEL_OUTPUT_INVALID' })
    // Failure leaves a readable manifest with status=failed and no finalists.
    const failedRun = fs.readdirSync(path.join(root, 'creative')).map((name) => path.join(root, 'creative', name)).find((dir) => {
      const file = path.join(dir, 'manifest.json')
      if (!fs.existsSync(file)) return false
      return (JSON.parse(fs.readFileSync(file, 'utf8')) as { status?: string }).status === 'failed'
    })
    expect(failedRun).toBeDefined()
    const failedManifest = JSON.parse(fs.readFileSync(path.join(failedRun!, 'manifest.json'), 'utf8')) as { status: string; error?: { code: string }; stages: Array<{ status: string }> }
    expect(failedManifest.status).toBe('failed')
    expect(failedManifest.error?.code).toBe('CREATIVE_MODEL_OUTPUT_INVALID')
    expect(failedManifest.stages.some((s) => s.status === 'failed')).toBe(true)
  })

  it('runs Direct Mode as one strong single-shot call with its own artifacts and honest summary', async () => {
    const root = tempDir('creative-direct-')
    const result = await runCreative({ briefMarkdown: BRIEF, runsRoot: root, provider: 'mock', mode: 'direct' })
    expect(result.mode).toBe('direct')
    expect(result.budget.requests).toBe(1)
    expect(result.seeds).toEqual([])
    expect(result.hybrids).toEqual([])
    expect(result.critiques).toEqual([])
    expect(result.finalists.length).toBeGreaterThanOrEqual(2)
    expect(result.finalists[0]!.sourceHybridId).toBe('direct')
    for (const file of ['brief.md', 'direct.json', 'finalists.json', 'summary.md', 'manifest.json']) {
      expect(fs.existsSync(path.join(result.runDir, file))).toBe(true)
    }
    for (const file of ['seeds.json', 'hybrids.json', 'critiques.json']) {
      expect(fs.existsSync(path.join(result.runDir, file))).toBe(false)
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(result.runDir, 'manifest.json'), 'utf8')) as { status: string; mode: string; stages: Array<{ stage: string }>; prompts: Record<string, unknown> }
    expect(manifest.status).toBe('complete')
    expect(manifest.mode).toBe('direct')
    expect(manifest.stages.map((s) => s.stage)).toEqual(['direct'])
    expect(Object.keys(manifest.prompts)).toEqual(['direct'])
    expect(result.summaryMarkdown).toContain('Direct Mode')
    expect(result.summaryMarkdown).toContain('离线 Mock')
    expect(result.summaryMarkdown).toContain('不构成执行授权')
  })

  it('runs the dual-track game-design workflow with mock and writes combined proposals', async () => {
    const root = tempDir('game-design-root-')
    const result = await runGameDesign({ briefMarkdown: BRIEF, runsRoot: root, provider: 'mock' })
    expect(result.status).toBe('complete')
    expect(result.realCalls).toBe(false)
    expect(result.direct.mode).toBe('direct')
    expect(result.creative.mode).toBe('creative')
    expect(result.direct.finalists.length).toBeGreaterThanOrEqual(2)
    expect(result.creative.finalists.length).toBeGreaterThanOrEqual(2)
    expect(result.direct.budget.requests).toBe(1)
    expect(result.creative.budget.requests).toBe(4)
    expect(result.totalRequests).toBe(5)
    for (const file of ['brief.md', 'game-proposals.md', 'manifest.json', 'direct/finalists.json', 'creative/seeds.json', 'creative/finalists.json']) {
      expect(fs.existsSync(path.join(result.runDir, file))).toBe(true)
    }
    for (const forbidden of ['plan.base.md', 'plan.delta.json', 'plan.proposed.md', 'approval-request.json']) {
      expect(fs.existsSync(path.join(result.runDir, forbidden))).toBe(false)
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(result.runDir, 'manifest.json'), 'utf8')) as { kind: string; status: string; tracks: { direct?: { requests: number }; creative?: { requests: number } } }
    expect(manifest.kind).toBe('game_design')
    expect(manifest.status).toBe('complete')
    expect(manifest.tracks.direct?.requests).toBe(1)
    expect(manifest.tracks.creative?.requests).toBe(4)
    expect(result.proposalsMarkdown).toContain('Track A · Direct Mode')
    expect(result.proposalsMarkdown).toContain('Track B · Creative Mode')
    expect(result.proposalsMarkdown).toContain('共 5 次')
    expect(result.proposalsMarkdown).toContain('离线 Mock')
    expect(result.proposalsMarkdown).toContain('不代表真实模型创意水平')
    expect(result.proposalsMarkdown).toContain('不构成执行授权')
  })

  it('supports optional AI审核 in the game-design workflow with two blind reviewers', async () => {
    const root = tempDir('game-design-review-root-')
    const result = await runGameDesign({ briefMarkdown: BRIEF, runsRoot: root, provider: 'mock', aiReview: true })
    expect(result.status).toBe('complete')
    expect(result.realCalls).toBe(false)
    expect(result.totalRequests).toBe(7)
    expect(result.review).toBeDefined()
    if (!result.review) throw new Error('missing review')
    expect(result.review.reviewerCount).toBe(2)
    expect(result.review.budget.requests).toBe(2)
    expect(result.review.reviewers.map((r) => r.reviewer).sort()).toEqual(['designer', 'producer'])
    expect(result.review.aggregates.length).toBe(result.direct.finalists.length + result.creative.finalists.length)
    expect(result.review.ranking.length).toBe(result.review.aggregates.length)
    expect(new Set(result.review.ranking).size).toBe(result.review.ranking.length)
    expect(result.review.aggregates.some((a) => a.arm === 'direct')).toBe(true)
    expect(result.review.aggregates.some((a) => a.arm === 'creative')).toBe(true)
    expect(result.review.markdown).toContain('AI 审核')
    expect(result.review.markdown).toContain('当前为离线 Mock')
    expect(result.review.markdown).toContain('不代表真实模型评审结论')
    for (const file of ['ai-review.json', 'ai-review.md']) {
      expect(fs.existsSync(path.join(result.runDir, file))).toBe(true)
    }
    expect(result.artifacts.review).toBe('ai-review.json')
    expect(result.artifacts.reviewMarkdown).toBe('ai-review.md')
    expect(result.proposalsMarkdown).toContain('AI 审核：已开启')
    expect(result.proposalsMarkdown).toContain('共 7 次')
    expect(result.proposalsMarkdown).toContain('AI 审核（2 位独立 AI 评审）')
    const manifest = JSON.parse(fs.readFileSync(path.join(result.runDir, 'manifest.json'), 'utf8')) as { review?: { enabled: boolean; status: string; reviewerCount: number; requests: number; topPick?: string }; artifacts: string[] }
    expect(manifest.review?.enabled).toBe(true)
    expect(manifest.review?.status).toBe('complete')
    expect(manifest.review?.reviewerCount).toBe(2)
    expect(manifest.review?.requests).toBe(2)
    expect(manifest.review?.topPick).toBe(result.review.topPick)
    expect(manifest.artifacts).toEqual(expect.arrayContaining(['ai-review.json', 'ai-review.md']))
  })

  it('keeps proposals when optional AI审核 fails, then can review the existing run later', async () => {
    const root = tempDir('game-design-review-failure-')
    const mock = new MockLLMClient()
    const flakyReviewClient: LLMClient = {
      provider: 'mock',
      capabilities: mock.capabilities,
      async generate(request, options) {
        if (request.metadata && request.metadata.kind === 'creative_game_review') {
          return {
            status: 'error', rawText: null, providerRequestId: 'review-down',
            usage: { inputTokens: null, outputTokens: null, totalTokens: null, source: 'unavailable' },
            model: request.model, latencyMs: 1,
            error: { code: 'MOCK_REVIEW_DOWN', message: 'review provider unavailable', retryable: false },
          }
        }
        return mock.generate(request, options)
      },
    }
    const result = await runGameDesign({ briefMarkdown: BRIEF, runsRoot: root, client: flakyReviewClient, aiReview: true })
    expect(result.status).toBe('complete')
    expect(result.review).toBeUndefined()
    expect(result.reviewError?.code).toBe('GAME_REVIEW_MODEL_CALL_FAILED')
    expect(result.totalRequests).toBe(5)
    expect(result.direct.finalists.length).toBeGreaterThanOrEqual(2)
    expect(result.creative.finalists.length).toBeGreaterThanOrEqual(2)
    expect(result.proposalsMarkdown).toContain('已尝试但未完成')
    expect(fs.existsSync(path.join(result.runDir, 'ai-review.md'))).toBe(false)
    const manifest = JSON.parse(fs.readFileSync(path.join(result.runDir, 'manifest.json'), 'utf8')) as { status: string; review?: { enabled: boolean; status: string } }
    expect(manifest.status).toBe('complete')
    expect(manifest.review?.status).toBe('failed')
    const retried = await runGameDesignReviewForExistingRun({ runDir: result.runDir, client: new MockLLMClient() })
    expect(retried.review.reviewerCount).toBe(2)
    expect(retried.totalRequests).toBe(7)
    expect(fs.existsSync(path.join(result.runDir, 'ai-review.md'))).toBe(true)
    const proposals = fs.readFileSync(path.join(result.runDir, 'game-proposals.md'), 'utf8')
    expect(proposals).toContain('AI 审核（2 位独立 AI 评审）')
    expect(proposals).not.toContain('已尝试但未完成')
  })
})

describe('Multi-mode design: custom criteria and non-game AI review', () => {
  it('uses user-authored AI review criteria (one per line, each 0–10) for game proposals', async () => {
    const root = tempDir('game-design-custom-criteria-')
    const result = await runGameDesign({
      briefMarkdown: BRIEF,
      runsRoot: root,
      aiReview: true,
      reviewCriteria: '用户价值：是否解决真实痛点\n交付成本：一周内能否验证\n原创差异：是否只是换皮',
    })
    const review = result.review!
    expect(review.rubric.preset).toBe('custom')
    expect(review.rubric.domain).toBe('game')
    expect(review.rubric.criteria.map((c) => c.label)).toEqual(['用户价值', '交付成本', '原创差异'])
    expect(review.rubric.criteria.map((c) => c.id)).toEqual(['c1', 'c2', 'c3'])
    expect(review.rubric.sourceText).toContain('用户价值：是否解决真实痛点')
    expect(review.totalMax).toBe(30)
    expect(review.aggregates.length).toBe(4)
    for (const a of review.aggregates) {
      expect(Object.keys(a.dimensions)).toEqual(['c1', 'c2', 'c3'])
      expect(a.averageTotal).toBeLessThanOrEqual(30)
      expect(a.designerTotal).toBeLessThanOrEqual(30)
    }
    for (const reviewer of review.reviewers) {
      for (const s of reviewer.scores) {
        const sum = Object.values(s.dimensions).reduce((acc, v) => acc + v, 0)
        expect(s.total).toBe(sum)
        expect(Object.keys(s.dimensions).sort()).toEqual(['c1', 'c2', 'c3'])
      }
    }
    expect(review.markdown).toContain('本次审核标准由用户提供（3 条，每条 0–10 分）')
    expect(review.markdown).toContain('总分均值 /30')
    expect(review.markdown).toContain('用户价值')
    const manifest = JSON.parse(fs.readFileSync(path.join(result.runDir, 'manifest.json'), 'utf8')) as { review?: { status: string } }
    expect(manifest.review?.status).toBe('complete')
  })

  it('rejects empty-marker custom criteria and more than 8 criteria lines', async () => {
    const root = tempDir('game-design-bad-criteria-')
    // Whitespace-only customCriteria is treated as "not provided" and uses the default rubric.
    const fallback = await runGameDesign({ briefMarkdown: BRIEF, runsRoot: root, aiReview: true, reviewCriteria: '   ' })
    expect(fallback.review?.rubric.preset).toBe('game-default')
    expect(fallback.review?.totalMax).toBe(50)
    const nineLines = Array.from({ length: 9 }, (_, i) => `标准${i + 1}：说明`).join('\n')
    await expect(runGameDesignReview({
      runId: 'game_x', name: 't', briefMarkdown: BRIEF, outDir: root, customCriteria: nineLines,
      candidates: [
        { arm: 'direct', finalist: { id: 'D01', title: 'a', oneLine: 'a', mechanism: 'a', novelty: 'a', keyActorSelfInterest: 'a', feedbackLoop: 'a', oneWeekTest: 'a', failureCriteria: 'a', maxRisk: 'a', sourceHybridId: 'direct', critiqueApplied: 'a' } },
        { arm: 'creative', finalist: { id: 'C01', title: 'b', oneLine: 'b', mechanism: 'b', novelty: 'b', keyActorSelfInterest: 'b', feedbackLoop: 'b', oneWeekTest: 'b', failureCriteria: 'b', maxRisk: 'b', sourceHybridId: 'h1', critiqueApplied: 'b' } },
      ],
    })).rejects.toMatchObject({ code: 'GAME_REVIEW_CRITERIA_INVALID' })
  })

  it('runs Creative & Direct modes with optional AI review and appends review to an existing creative run', async () => {
    const root = tempDir('creative-multi-mode-')
    const handler = createCreativeFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const reviewHandler = createCreativeReviewFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const brief = '# 产品设计\n为社区咖啡店设计一个让熟客愿意再来的轻量服务。'
    const creativeResponse = await handler(new Request('http://localhost/api/plan-divergence/creative', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brief, mode: 'creative', workspacePath: root, aiReview: true, reviewCriteria: '用户价值：是否解决真实痛点\n实现成本：一周内能否验证' }),
    }))
    expect(creativeResponse.status).toBe(200)
    const creativePayload = await creativeResponse.json() as { ok: boolean; data: { engine: string; mode: string; runId: string; runDir: string; counts: { totalRequests: number; reviewers: number }; finalists: unknown[]; process: { seeds: number; hybrids: number; critiques: number }; aiReview: { enabled: boolean; rubric: { preset: string; criteria: Array<{ label: string }> }; totalMax: number; domain: string }; proposalsPath: string } }
    expect(creativePayload.ok).toBe(true)
    expect(creativePayload.data.engine).toBe('creative')
    expect(creativePayload.data.mode).toBe('creative')
    expect(creativePayload.data.counts.totalRequests).toBe(6)
    expect(creativePayload.data.counts.reviewers).toBe(2)
    expect(creativePayload.data.finalists.length).toBeGreaterThanOrEqual(2)
    expect(creativePayload.data.process.seeds).toBeGreaterThan(0)
    expect(creativePayload.data.aiReview.enabled).toBe(true)
    expect(creativePayload.data.aiReview.domain).toBe('general')
    expect(creativePayload.data.aiReview.rubric.preset).toBe('custom')
    expect(creativePayload.data.aiReview.rubric.criteria.map((c) => c.label)).toEqual(['用户价值', '实现成本'])
    expect(creativePayload.data.aiReview.totalMax).toBe(20)
    expect(creativePayload.data.proposalsPath).toContain('summary.md')
    expect(fs.existsSync(path.join(root, creativePayload.data.runDir, 'ai-review.md'))).toBe(true)
    expect(fs.readFileSync(path.join(root, creativePayload.data.runDir, 'summary.md'), 'utf8')).toContain('AI 审核')

    const directResponse = await handler(new Request('http://localhost/api/plan-divergence/creative', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brief, mode: 'direct', workspacePath: root, aiReview: false }),
    }))
    expect(directResponse.status).toBe(200)
    const directPayload = await directResponse.json() as { data: { engine: string; mode: string; runId: string; runDir: string; counts: { totalRequests: number }; aiReview: { enabled: boolean }; finalists: Array<{ id: string; title: string }> } }
    expect(directPayload.data.engine).toBe('creative')
    expect(directPayload.data.mode).toBe('direct')
    expect(directPayload.data.counts.totalRequests).toBe(1)
    expect(directPayload.data.aiReview.enabled).toBe(false)
    const finalistsPath = path.join(root, directPayload.data.runDir, 'finalists.json')
    const finalistsBefore = fs.readFileSync(finalistsPath, 'utf8')
    const reviewResponse = await reviewHandler(new Request('http://localhost/api/plan-divergence/creative/review', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ runId: directPayload.data.runId, workspacePath: root, reviewCriteria: '可验证性：一周内能否得到真实反馈\n原创度：是否与常见方案明显不同' }),
    }))
    expect(reviewResponse.status).toBe(200)
    const reviewPayload = await reviewResponse.json() as { ok: boolean; data: { counts: { totalRequests: number; reviewers: number }; aiReview: { enabled: boolean; domain: string; rubric: { preset: string; criteria: Array<{ label: string }> }; aggregates: Array<{ arm: string; dimensions: Record<string, number> }> } } }
    expect(reviewPayload.ok).toBe(true)
    expect(reviewPayload.data.counts.totalRequests).toBe(3)
    expect(reviewPayload.data.counts.reviewers).toBe(2)
    expect(reviewPayload.data.aiReview.enabled).toBe(true)
    expect(reviewPayload.data.aiReview.domain).toBe('general')
    expect(reviewPayload.data.aiReview.rubric.preset).toBe('custom')
    expect(reviewPayload.data.aiReview.rubric.criteria.map((c) => c.label)).toEqual(['可验证性', '原创度'])
    expect(reviewPayload.data.aiReview.aggregates.every((a) => a.arm === 'direct' && 'c1' in a.dimensions && 'c2' in a.dimensions)).toBe(true)
    expect(fs.readFileSync(finalistsPath, 'utf8')).toBe(finalistsBefore)
    expect(fs.existsSync(path.join(root, directPayload.data.runDir, 'ai-review.md'))).toBe(true)
    const manifest = JSON.parse(fs.readFileSync(path.join(root, directPayload.data.runDir, 'manifest.json'), 'utf8')) as { review?: { status: string; requests: number } }
    expect(manifest.review?.status).toBe('complete')
    expect(manifest.review?.requests).toBe(2)
  })

  it('supports tool action=creative with AI review and validates creative HTTP errors', async () => {
    const h = pluginHarness()
    const response = await h.tool.execute({ action: 'creative', mode: 'direct', brief: '为社区花店设计一个低成本复购活动', aiReview: true, reviewCriteria: '成本：能否一周内落地\n记忆点：是否愿意自发拍照' }, h.exec)
    expect(response.ok).toBe(true)
    const data = response.data as { aiReview: { enabled: boolean; rubric: { preset: string }; aggregates: Array<{ dimensions: Record<string, number> }> } }
    expect(data.aiReview.enabled).toBe(true)
    expect(data.aiReview.rubric.preset).toBe('custom')
    expect(data.aiReview.aggregates.every((a) => Object.keys(a.dimensions).sort().join(',') === 'c1,c2')).toBe(true)

    const root = tempDir('creative-http-errors-')
    const handler = createCreativeFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const get = await handler(new Request('http://localhost/api/plan-divergence/creative', { method: 'GET' }))
    expect(get.status).toBe(405)
    const badMode = await handler(new Request('http://localhost/api/plan-divergence/creative', { method: 'POST', body: JSON.stringify({ brief: 'x', mode: 'game', workspacePath: root }) }))
    expect(badMode.status).toBe(400)
    expect(JSON.stringify(await badMode.json())).toContain('CREATIVE_HTTP_MODE_INVALID')
    const badCriteria = await handler(new Request('http://localhost/api/plan-divergence/creative', { method: 'POST', body: JSON.stringify({ brief: 'x', mode: 'creative', workspacePath: root, aiReview: true, reviewCriteria: '1：a\n2：b\n3：c\n4：d\n5：e\n6：f\n7：g\n8：h\n9：i' }) }))
    expect(badCriteria.status).toBe(400)
    expect(JSON.stringify(await badCriteria.json())).toContain('GAME_REVIEW_CRITERIA_INVALID')
    const empty = await handler(new Request('http://localhost/api/plan-divergence/creative', { method: 'POST', body: JSON.stringify({ brief: ' ', workspacePath: root }) }))
    expect(empty.status).toBe(400)
    expect(JSON.stringify(await empty.json())).toContain('CREATIVE_HTTP_BRIEF_REQUIRED')
  })

  it('fails fast on malformed criteria before spending calls and fails closed on tampered reviewer output', async () => {
    const root = tempDir('creative-invalid-criteria-early-')
    await expect(runCreative({ briefMarkdown: '为社区花店设计复购活动', runsRoot: root, aiReview: true, reviewCriteria: '- \n1. ' })).rejects.toMatchObject({ code: 'GAME_REVIEW_CRITERIA_INVALID' })
    expect(fs.readdirSync(root)).toEqual([])
    await expect(runCreative({ briefMarkdown: '为社区花店设计复购活动', runsRoot: root, aiReview: true, reviewCriteria: Array.from({ length: 9 }, (_, i) => `标准${i + 1}`).join('\n') })).rejects.toMatchObject({ code: 'GAME_REVIEW_CRITERIA_INVALID' })
    expect(fs.readdirSync(root)).toEqual([])

    const reviewDir = tempDir('review-tamper-')
    const mock = new MockLLMClient()
    const tampering: LLMClient = {
      provider: 'mock',
      capabilities: mock.capabilities,
      async generate(request, options) {
        const response = await mock.generate(request, options)
        if (request.metadata && request.metadata.kind === 'creative_game_review' && request.metadata.reviewer === 'producer' && response.status === 'ok' && response.rawText) {
          const parsed = JSON.parse(response.rawText) as { scores: Array<{ total: number }> }
          parsed.scores[0]!.total += 1
          return { ...response, rawText: JSON.stringify(parsed) }
        }
        return response
      },
    }
    const finalist = { id: 'D01', title: 'a', oneLine: 'a', mechanism: 'a', novelty: 'a', keyActorSelfInterest: 'a', feedbackLoop: 'a', oneWeekTest: 'a', failureCriteria: 'a', maxRisk: 'a', sourceHybridId: 'direct', critiqueApplied: 'a' }
    const finalist2 = { ...finalist, id: 'C01', title: 'b', sourceHybridId: 'h1' }
    await expect(runGameDesignReview({
      runId: 'game_tamper', name: 't', briefMarkdown: BRIEF, outDir: reviewDir, client: tampering,
      customCriteria: '用户价值：a\n实现成本：b',
      candidates: [{ arm: 'direct', finalist }, { arm: 'creative', finalist: finalist2 }],
    })).rejects.toMatchObject({ code: 'GAME_REVIEW_OUTPUT_INVALID' })
    expect(fs.existsSync(path.join(reviewDir, 'ai-review.json'))).toBe(false)
    expect(fs.existsSync(path.join(reviewDir, 'ai-review.md'))).toBe(false)
  })

  it('counts cumulative review requests across repeated reviews and keeps a single summary section', async () => {
    const root = tempDir('creative-rereview-')
    const generated = await runCreative({ briefMarkdown: '为社区花店设计复购活动', mode: 'direct', runsRoot: root, aiReview: true, reviewCriteria: '成本：一周内可测试' })
    expect(generated.review?.rubric.preset).toBe('custom')
    const firstManifest = JSON.parse(fs.readFileSync(path.join(generated.runDir, 'manifest.json'), 'utf8')) as { reviewRequestsCumulative?: number }
    expect(firstManifest.reviewRequestsCumulative).toBe(2)
    const finalistsBefore = fs.readFileSync(path.join(generated.runDir, 'finalists.json'), 'utf8')
    const again = await runCreativeReviewForExistingRun({ runDir: generated.runDir, reviewCriteria: '成本：一周内可测试\n新意：是否超出常规' })
    expect(again.totalRequests).toBe(5)
    expect(again.review.rubric.criteria.map((c) => c.label)).toEqual(['成本', '新意'])
    const manifest = JSON.parse(fs.readFileSync(path.join(generated.runDir, 'manifest.json'), 'utf8')) as { reviewRequestsCumulative?: number; review?: { requests: number } }
    expect(manifest.reviewRequestsCumulative).toBe(4)
    expect(manifest.review?.requests).toBe(2)
    expect(fs.readFileSync(path.join(generated.runDir, 'finalists.json'), 'utf8')).toBe(finalistsBefore)
    const summary = fs.readFileSync(path.join(generated.runDir, 'summary.md'), 'utf8')
    expect(summary.match(/^## AI 审核$/gm)).toHaveLength(1)
    expect(summary).toContain(`用户自定义 ${again.review.rubric.criteria.length} 条`)
  })

  it('cancels an in-flight generation, records a failed manifest and leaves no finalist artifact', async () => {
    const root = tempDir('creative-abort-')
    const base = new MockLLMClient()
    let notifyStarted: (() => void) | null = null
    const started = new Promise<void>((resolve) => { notifyStarted = resolve })
    const hanging: LLMClient = {
      provider: 'mock',
      capabilities: base.capabilities,
      generate(_request, options) {
        if (notifyStarted) { notifyStarted(); notifyStarted = null }
        return new Promise((_resolve, reject) => {
          const abort = (): void => { const err = new Error('aborted'); err.name = 'AbortError'; reject(err) }
          if (options?.signal?.aborted) abort()
          else options?.signal?.addEventListener('abort', abort, { once: true })
        })
      },
    }
    const controller = new AbortController()
    const running = runCreative({ briefMarkdown: '为社区花店设计复购活动', mode: 'direct', runsRoot: root, client: hanging, signal: controller.signal })
    await started
    controller.abort()
    await expect(running).rejects.toBeTruthy()
    const runs = fs.readdirSync(path.join(root, 'creative'))
    expect(runs).toHaveLength(1)
    const runDir = path.join(root, 'creative', runs[0]!)
    const manifest = JSON.parse(fs.readFileSync(path.join(runDir, 'manifest.json'), 'utf8')) as { status: string; error?: { message: string } }
    expect(manifest.status).toBe('failed')
    expect(fs.existsSync(path.join(runDir, 'finalists.json'))).toBe(false)
    expect(fs.existsSync(path.join(runDir, 'summary.md'))).toBe(false)
  })

  it('rejects traversal-shaped run ids and malformed review inputs across creative/game routes', async () => {
    const root = tempDir('route-adversarial-')
    const creativeReview = createCreativeReviewFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const gameReview = createGameDesignReviewFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const creativeGen = createCreativeFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const gameGen = createGameDesignFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    for (const runId of ['creative_../../secret', 'game_abcd', '', 'creative_']) {
      const r = await creativeReview(new Request('http://localhost/api/plan-divergence/creative/review', { method: 'POST', body: JSON.stringify({ runId, workspacePath: root }) }))
      expect(r.status).toBe(400)
      expect(JSON.stringify(await r.json())).toContain('CREATIVE_HTTP_RUN_ID_INVALID')
    }
    for (const runId of ['game_../../secret', 'creative_abcd', '', 'game_']) {
      const r = await gameReview(new Request('http://localhost/api/plan-divergence/game/review', { method: 'POST', body: JSON.stringify({ runId, workspacePath: root }) }))
      expect(r.status).toBe(400)
      expect(JSON.stringify(await r.json())).toContain('GAME_HTTP_RUN_ID_INVALID')
    }
    const badJson = await creativeGen(new Request('http://localhost/api/plan-divergence/creative', { method: 'POST', body: '{not-json' }))
    expect(badJson.status).toBe(400)
    expect(JSON.stringify(await badJson.json())).toContain('CREATIVE_HTTP_BODY_INVALID')
    const arrayBody = await gameGen(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: '[]' }))
    expect(arrayBody.status).toBe(400)
    expect(JSON.stringify(await arrayBody.json())).toContain('GAME_HTTP_BODY_INVALID')
    const fileAsWorkspace = path.join(root, 'not-a-dir.txt')
    fs.writeFileSync(fileAsWorkspace, 'x')
    const badWs = await creativeGen(new Request('http://localhost/api/plan-divergence/creative', { method: 'POST', body: JSON.stringify({ brief: 'x', mode: 'creative', workspacePath: fileAsWorkspace }) }))
    expect(badWs.status).toBe(400)
    expect(JSON.stringify(await badWs.json())).toContain('GAME_HTTP_WORKSPACE_INVALID')
    const invalidCriteriaReview = await creativeReview(new Request('http://localhost/api/plan-divergence/creative/review', { method: 'POST', body: JSON.stringify({ runId: 'creative_abcd', workspacePath: root, reviewCriteria: '- \n1. ' }) }))
    expect(invalidCriteriaReview.status).toBe(400)
    expect(JSON.stringify(await invalidCriteriaReview.json())).toContain('GAME_REVIEW_CRITERIA_INVALID')
    const badGameReviewCriteria = await gameReview(new Request('http://localhost/api/plan-divergence/game/review', { method: 'POST', body: JSON.stringify({ runId: 'game_abcd', workspacePath: root, reviewCriteria: Array.from({ length: 9 }, (_, i) => `标准${i + 1}`).join('\n') }) }))
    expect(badGameReviewCriteria.status).toBe(400)
    expect(JSON.stringify(await badGameReviewCriteria.json())).toContain('GAME_REVIEW_CRITERIA_INVALID')
    // With AI review switched off, malformed criteria are ignored for generation and must not block it.
    const offCreative = await creativeGen(new Request('http://localhost/api/plan-divergence/creative', { method: 'POST', body: JSON.stringify({ brief: '为社区花店设计复购活动', mode: 'direct', workspacePath: root, aiReview: false, reviewCriteria: '- ' }) }))
    expect(offCreative.status).toBe(200)
    const offCreativeBody = await offCreative.json() as { ok: boolean; data: { aiReview?: unknown; counts: { totalRequests: number } } }
    expect(offCreativeBody.ok).toBe(true)
    expect(offCreativeBody.data.aiReview).toEqual({ enabled: false })
    expect(offCreativeBody.data.counts.totalRequests).toBe(1)
    const offGame = await gameGen(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: JSON.stringify({ brief: '设计一个 8 周可灰盒的 2 人合作游戏', workspacePath: root, aiReview: false, reviewCriteria: '- ' }) }))
    expect(offGame.status).toBe(200)
    const offGameBody = await offGame.json() as { ok: boolean; data: { aiReview?: unknown } }
    expect(offGameBody.ok).toBe(true)
    expect((offGameBody.data.aiReview as { enabled?: boolean } | undefined)?.enabled).not.toBe(true)
  })
})

interface ToolValue { ok: boolean; status: string; summary: string; runId?: string; data?: Record<string, unknown> }

function pluginHarness(config: Record<string, unknown> = {}) {
  const cwd = tempDir('creative-plugin-')
  const ctx = {
    tools: { register: () => () => undefined },
    effect: (fn: () => (() => void) | void) => fn(),
    workingDirectory: { ensure: async () => cwd },
  }
  const tool = createPlanDivergenceTool(ctx as never, config as never) as unknown as {
    isConcurrencySafe: (args: unknown) => boolean
    execute: (args: unknown, exec: { agent: unknown; signal: AbortSignal }) => Promise<ToolValue>
  }
  return { cwd, tool, exec: { agent: { id: 'agent-1' }, signal: new AbortController().signal } }
}

describe('Creative Mode DSH plugin action', () => {
  it('runs action=creative with mock, validates required input, and enforces real-provider authorization', async () => {
    const h = pluginHarness()
    const run = (args: unknown) => h.tool.execute(args, h.exec)
    const missing = await run({ action: 'creative' })
    expect(missing.ok).toBe(false)
    expect(missing.summary).toContain('需要 brief')
    const real = await run({ action: 'creative', brief: BRIEF, provider: 'openai-compatible' })
    expect(real.ok).toBe(false)
    expect(real.summary).toContain('REAL_CALLS_NOT_AUTHORIZED')
    expect(h.tool.isConcurrencySafe({ action: 'creative' })).toBe(false)

    const result = await run({ action: 'creative', brief: BRIEF, material: '删掉的那句话：先别急着发券。', name: '社区面包店创意' })
    expect(result.ok).toBe(true)
    expect(result.status).toBe('complete')
    expect(result.runId).toMatch(/^creative_/)
    expect(result.summary).toContain('离线 Mock')
    expect(result.summary).toContain('仅验证流程')
    expect((result.data?.counts as { finalists: number }).finalists).toBeGreaterThanOrEqual(2)
    const runDir = String(result.data?.runDir)
    expect(runDir.startsWith('.plan-divergence/runs/creative/')).toBe(true)
    expect(fs.existsSync(path.join(h.cwd, runDir, 'summary.md'))).toBe(true)
    expect(fs.existsSync(path.join(h.cwd, runDir, 'material.private.md'))).toBe(true)
    expect((result.data?.finalists as unknown[]).length).toBeGreaterThanOrEqual(2)
  })

  it('supports action=creative mode=direct and rejects unknown modes', async () => {
    const h = pluginHarness()
    const run = (args: unknown) => h.tool.execute(args, h.exec)
    const direct = await run({ action: 'creative', brief: BRIEF, mode: 'direct' })
    expect(direct.ok).toBe(true)
    expect(direct.data?.mode).toBe('direct')
    expect((direct.data?.counts as { seeds: number; finalists: number }).seeds).toBe(0)
    expect((direct.data?.counts as { finalists: number }).finalists).toBeGreaterThanOrEqual(2)
    expect(direct.summary).toContain('Direct Mode')
    expect(direct.summary).toContain('离线 Mock')
    const bad = await run({ action: 'creative', brief: BRIEF, mode: 'bogus' })
    expect(bad.ok).toBe(false)
  })

  it('supports action=creative mode=game dual-track game-design workflow', async () => {
    const h = pluginHarness()
    const run = (args: unknown) => h.tool.execute(args, h.exec)
    const game = await run({ action: 'creative', brief: BRIEF, mode: 'game' })
    expect(game.ok).toBe(true)
    expect(game.data?.mode).toBe('game')
    const counts = game.data?.counts as { directFinalists: number; creativeFinalists: number; totalRequests: number }
    expect(counts.directFinalists).toBeGreaterThanOrEqual(2)
    expect(counts.creativeFinalists).toBeGreaterThanOrEqual(2)
    expect(counts.totalRequests).toBe(5)
    expect(game.summary).toContain('双轨模式')
    expect(game.summary).toContain('离线 Mock')
    const runDir = String(game.data?.runDir)
    expect(fs.existsSync(path.join(h.cwd, runDir, 'game-proposals.md'))).toBe(true)
    expect(String(game.data?.proposalsPath)).toContain('game-proposals.md')
    expect(String(game.data?.proposalsMarkdown)).toContain('Track A · Direct Mode')
  })

  it('supports optional aiReview=true for mode=game and reports scores', async () => {
    const h = pluginHarness()
    const run = (args: unknown) => h.tool.execute(args, h.exec)
    const game = await run({ action: 'creative', brief: BRIEF, mode: 'game', aiReview: true })
    expect(game.ok).toBe(true)
    const counts = game.data?.counts as { totalRequests: number; reviewers: number }
    expect(counts.totalRequests).toBe(7)
    expect(counts.reviewers).toBe(2)
    expect(game.summary).toContain('AI 审核')
    expect(game.summary).toContain('离线 Mock')
    const review = game.data?.aiReview as { enabled: boolean; topPick: string; reportPath: string; aggregates: Array<{ averageTotal: number; candidateId: string }> }
    expect(review.enabled).toBe(true)
    expect(review.topPick).toMatch(/^G\d+$/)
    expect(review.aggregates.length).toBeGreaterThanOrEqual(4)
    expect(review.reportPath).toContain('ai-review.md')
    expect(fs.existsSync(path.join(h.cwd, String(game.data?.runDir), 'ai-review.md'))).toBe(true)
  })
})

describe('Game-design sidebar HTTP route', () => {
  it('registers the exact fetch route when the connection service is injected', async () => {
    const root = tempDir('game-route-inject-')
    const registered: Array<{ path: string; methods: string[]; requestBody: string; fetch: (request: Request) => Promise<Response> }> = []
    const disposers: Array<() => unknown> = []
    const ctx = {
      tools: { register: () => () => undefined },
      effect: (fn: () => (() => void) | void) => fn(),
      workingDirectory: { ensure: async () => root },
      inject: (deps: string[], callback: (host: unknown) => void) => {
        if (!deps.includes('connection')) return
        callback({
          workspaceRegistry: { list: () => [{ path: root }] },
          connection: { fetch: { register: (route: { path: string; methods: string[]; requestBody: string; fetch: (request: Request) => Promise<Response> }) => { registered.push(route); return () => undefined } } },
          effect: (fn: () => (() => void) | void) => { const d = fn(); if (typeof d === 'function') disposers.push(d); return () => undefined },
        })
      },
    }
    apply(ctx as never, { provider: 'mock', allowRealProviders: false })
    expect(registered).toHaveLength(4)
    const outside = tempDir('unregistered-')
    for (const route of registered) {
      const response = await route.fetch(new Request('http://localhost' + route.path, {
        method: 'POST', body: JSON.stringify({ brief: BRIEF, mode: 'direct', workspacePath: outside, runId: route.path.includes('/game') ? 'game_test' : 'creative_test' }),
      }))
      expect(JSON.stringify(await response.json())).toContain('GAME_HTTP_WORKSPACE_INVALID')
    }
    expect(fs.readdirSync(outside)).toEqual([])
    expect(registered.map((r) => r.path).sort()).toEqual(['/api/plan-divergence/creative', '/api/plan-divergence/creative/review', '/api/plan-divergence/game', '/api/plan-divergence/game/review'])
    expect(registered[0]?.path).toBe('/api/plan-divergence/game')
    expect(registered[0]?.methods).toEqual(['POST'])
    expect(registered[0]?.requestBody).toBe('buffered')
    const handler = registered[0]!.fetch
    const response = await handler(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: JSON.stringify({ brief: BRIEF, aiReview: false, workspacePath: root }) }))
    expect(response.status).toBe(200)
    for (const dispose of disposers) dispose()
  })

  it('resolves DSH 0.4 workspace records via workspaceRegistry.environments.mainDirectory', async () => {
    const root = tempDir('game-route-dsh04-')
    const registered: Array<{ path: string; fetch: (request: Request) => Promise<Response> }> = []
    const ctx = {
      tools: { register: () => () => undefined },
      effect: (fn: () => (() => void) | void) => fn(),
      workingDirectory: { ensure: async () => root },
      inject: (deps: string[], callback: (host: unknown) => void) => {
        if (!deps.includes('connection')) return
        callback({
          workspaceRegistry: {
            list: () => [{ id: 'ws-1', defaultEnvironmentId: 'env-1', title: 'Demo', sessionIds: [] }],
            environments: {
              mainDirectory: (id: unknown) => {
                if (id === 'env-1') return root
                throw new Error('unknown environment')
              },
            },
          },
          connection: { fetch: { register: (route: { path: string; fetch: (request: Request) => Promise<Response> }) => { registered.push(route); return () => undefined } } },
          effect: (fn: () => (() => void) | void) => { fn(); return () => undefined },
        })
      },
    }
    apply(ctx as never, { provider: 'mock', allowRealProviders: false })
    const handler = registered.find((route) => route.path === '/api/plan-divergence/game')!.fetch
    const ok = await handler(new Request('http://localhost/api/plan-divergence/game', {
      method: 'POST', body: JSON.stringify({ brief: BRIEF, aiReview: false, workspacePath: root }),
    }))
    expect(ok.status).toBe(200)
    const payload = await ok.json() as { ok: boolean; data: { workspacePath: string; runDir: string } }
    expect(payload.ok).toBe(true)
    expect(payload.data.workspacePath).toBe(root)
    expect(fs.existsSync(path.join(root, payload.data.runDir, 'game-proposals.md'))).toBe(true)
    const outside = tempDir('game-route-dsh04-outside-')
    const bad = await handler(new Request('http://localhost/api/plan-divergence/game', {
      method: 'POST', body: JSON.stringify({ brief: BRIEF, aiReview: false, workspacePath: outside }),
    }))
    expect(JSON.stringify(await bad.json())).toContain('GAME_HTTP_WORKSPACE_INVALID')
  })

  it('runs the dual-track workflow with optional AI review and returns UI-ready data', async () => {
    const root = tempDir('game-route-root-')
    const handler = createGameDesignFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const response = await handler(new Request('http://localhost/api/plan-divergence/game', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brief: BRIEF, aiReview: true, workspacePath: root }),
    }))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const payload = await response.json() as { ok: boolean; runId: string; data: { mode: string; runDir: string; proposalsPath: string; counts: { totalRequests: number; reviewers: number }; aiReview: { enabled: boolean; topPick: string; reportPath: string }; tracks: { direct: { finalists: unknown[] }; creative: { finalists: unknown[] } } } }
    expect(payload.ok).toBe(true)
    expect(payload.data.mode).toBe('game')
    expect(payload.data.counts.totalRequests).toBe(7)
    expect(payload.data.counts.reviewers).toBe(2)
    expect(payload.data.aiReview.enabled).toBe(true)
    expect(payload.data.tracks.direct.finalists.length).toBeGreaterThanOrEqual(2)
    expect(payload.data.tracks.creative.finalists.length).toBeGreaterThanOrEqual(2)
    expect(fs.existsSync(path.join(root, payload.data.runDir, 'game-proposals.md'))).toBe(true)
    expect(fs.existsSync(path.join(root, payload.data.runDir, 'ai-review.md'))).toBe(true)
  })

  it('adds AI review to an existing run without regenerating proposals', async () => {
    const root = tempDir('game-route-review-existing-')
    const generate = createGameDesignFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const reviewHandler = createGameDesignReviewFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const first = await generate(new Request('http://localhost/api/plan-divergence/game', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief: BRIEF, aiReview: false, workspacePath: root }),
    }))
    expect(first.status).toBe(200)
    const firstPayload = await first.json() as { runId: string; data: { counts: { totalRequests: number }; aiReview: { enabled: boolean }; runDir: string } }
    expect(firstPayload.data.counts.totalRequests).toBe(5)
    expect(firstPayload.data.aiReview.enabled).toBe(false)
    const directManifestPath = path.join(root, firstPayload.data.runDir, 'direct', 'manifest.json')
    const creativeManifestPath = path.join(root, firstPayload.data.runDir, 'creative', 'manifest.json')
    const directBefore = fs.readFileSync(directManifestPath, 'utf8')
    const creativeBefore = fs.readFileSync(creativeManifestPath, 'utf8')
    const reviewResponse = await reviewHandler(new Request('http://localhost/api/plan-divergence/game/review', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: firstPayload.runId, workspacePath: root }),
    }))
    expect(reviewResponse.status).toBe(200)
    const reviewPayload = await reviewResponse.json() as { ok: boolean; runId: string; data: { counts: { totalRequests: number; reviewers: number; reviewRequests: number }; aiReview: { enabled: boolean; topPick: string; aggregates: Array<{ arm: string }> } } }
    expect(reviewPayload.ok).toBe(true)
    expect(reviewPayload.runId).toBe(firstPayload.runId)
    expect(reviewPayload.data.counts.totalRequests).toBe(7)
    expect(reviewPayload.data.counts.reviewers).toBe(2)
    expect(reviewPayload.data.counts.reviewRequests).toBe(2)
    expect(reviewPayload.data.aiReview.enabled).toBe(true)
    expect(reviewPayload.data.aiReview.aggregates.some((a) => a.arm === 'direct')).toBe(true)
    expect(reviewPayload.data.aiReview.aggregates.some((a) => a.arm === 'creative')).toBe(true)
    expect(fs.readFileSync(directManifestPath, 'utf8')).toBe(directBefore)
    expect(fs.readFileSync(creativeManifestPath, 'utf8')).toBe(creativeBefore)
    expect(fs.existsSync(path.join(root, firstPayload.data.runDir, 'ai-review.md'))).toBe(true)
    expect(fs.readFileSync(path.join(root, firstPayload.data.runDir, 'game-proposals.md'), 'utf8')).toContain('AI 审核（2 位独立 AI 评审）')
    const manifest = JSON.parse(fs.readFileSync(path.join(root, firstPayload.data.runDir, 'manifest.json'), 'utf8')) as { review?: { status: string; requests: number }; totalRequests?: number }
    expect(manifest.review?.status).toBe('complete')
    expect(manifest.review?.requests).toBe(2)
    expect(manifest.totalRequests).toBe(7)
    const directDir = path.join(root, firstPayload.data.runDir, 'direct')
    fs.renameSync(directDir, directDir + '.original')
    fs.symlinkSync(directDir + '.original', directDir, 'junction')
    const linked = await reviewHandler(new Request('http://localhost/api/plan-divergence/game/review', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ runId: firstPayload.runId, workspacePath: root }),
    }))
    expect(linked.status).toBe(400)
    expect(JSON.stringify(await linked.json())).toContain('GAME_REVIEW_RUN_INVALID')
    const bad = await reviewHandler(new Request('http://localhost/api/plan-divergence/game/review', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: 'game_missing', workspacePath: root }),
    }))
    expect(bad.status).toBe(400)
    expect(JSON.stringify(await bad.json())).toContain('GAME_HTTP_RUN_NOT_FOUND')
  })

  it('rejects malformed requests and unsupported methods with structured errors', async () => {
    const root = tempDir('game-route-errors-')
    const handler = createGameDesignFetchHandler({ provider: 'mock', allowRealProviders: false }, root)
    const getResponse = await handler(new Request('http://localhost/api/plan-divergence/game', { method: 'GET' }))
    expect(getResponse.status).toBe(405)
    expect((await getResponse.json() as { ok: boolean }).ok).toBe(false)
    const badJson = await handler(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: '{not-json' }))
    expect(badJson.status).toBe(400)
    expect(JSON.stringify(await badJson.json())).toContain('GAME_HTTP_BODY_INVALID')
    const missingBrief = await handler(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: JSON.stringify({ brief: '  ', aiReview: false }) }))
    expect(missingBrief.status).toBe(400)
    expect(JSON.stringify(await missingBrief.json())).toContain('GAME_HTTP_BRIEF_REQUIRED')
    const missingWorkspace = await handler(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: JSON.stringify({ brief: BRIEF, aiReview: false }) }))
    expect(missingWorkspace.status).toBe(400)
    expect(JSON.stringify(await missingWorkspace.json())).toContain('GAME_HTTP_WORKSPACE_REQUIRED')
    const badWorkspace = await handler(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: JSON.stringify({ brief: BRIEF, workspacePath: path.join(root, 'does-not-exist') }) }))
    expect(badWorkspace.status).toBe(400)
    expect(JSON.stringify(await badWorkspace.json())).toContain('GAME_HTTP_WORKSPACE_INVALID')
    const badReviewFlag = await handler(new Request('http://localhost/api/plan-divergence/game', { method: 'POST', body: JSON.stringify({ brief: BRIEF, aiReview: 'yes' }) }))
    expect(badReviewFlag.status).toBe(400)
    expect(JSON.stringify(await badReviewFlag.json())).toContain('GAME_HTTP_AI_REVIEW_INVALID')
  })
})
