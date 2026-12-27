import { describe, expect, it } from 'vitest'
import { DshLlmClient, resolveDshHost } from '../src/dsh-plugin/dsh-bridge.js'
import { createCreativeFetchHandler, createPlanDivergenceTool } from '../src/dsh-plugin/index.js'
import type { LLMRequest } from '../src/gateway/types.js'
import { tempDir } from './helpers.js'

const IDEA = {
  id: 'D01',
  title: '社区花店积分实验',
  oneLine: '把买花变成邻居共同照顾一束花的理由',
  mechanism: '每次购买加一张可转赠的养护卡，邻居接力照料后兑换下一次花束折扣。',
  novelty: '不靠满减，靠邻里关系把一次购买延长成多次回访。',
  keyActorSelfInterest: '居民得到可转赠的小礼物，花店得到低成本回访理由。',
  feedbackLoop: '购买 → 得养护卡 → 赠邻居 → 邻居回店兑换 → 形成新购买。',
  oneWeekTest: '一周内让 20 位顾客带走一张卡，观察转赠率和回店率。',
  failureCriteria: '转赠率低于 20%，或回店兑换者不足 3 人。',
  maxRisk: '养护卡被当作普通优惠券，邻居没有参与动机。',
}

function directJson(): string {
  return JSON.stringify({
    ideas: [
      IDEA,
      { ...IDEA, id: 'D02', title: '社区花店周末换花桌', oneLine: '带一束旧花来换新搭配', mechanism: '周末设置换花桌，居民带旧花插瓶，由花店提供修剪和搭配指导，收取少量材料费。', novelty: '用交换活动替代打折清库存。', keyActorSelfInterest: '居民低成本换新，花店获得到店人流。', feedbackLoop: '到店换花 → 拍照分享 → 朋友参加 → 材料费与花束销售。', oneWeekTest: '周末办一场，记录到店人数与材料费收入。', failureCriteria: '到店不足 10 人，或无人愿意支付材料费。', maxRisk: '天气与客流不稳定导致活动无人参加。' },
    ],
  })
}

function fakeDshHost(outputs: string[] = [directJson()], mode: { error?: { code: string; message: string; status?: number }; incomplete?: boolean } = {}) {
  const calls: Array<Record<string, unknown>> = []
  let call = 0
  const llm = {
    async *stream(options: Record<string, unknown>) {
      calls.push(options)
      const text = outputs[Math.min(call++, outputs.length - 1)] ?? ''
      if (options.purpose === 'plan-divergence') {
        yield { type: 'block-start', index: 0, blockType: 'text' }
      }
      const mid = Math.max(1, Math.floor(text.length / 2))
      yield { type: 'text-delta', index: 0, text: text.slice(0, mid) }
      yield { type: 'text-delta', index: 0, text: text.slice(mid) }
      yield { type: 'block-end', index: 0, block: { type: 'text', text } }
      yield { type: 'usage', usage: { inputTokens: 100, outputTokens: 50, cacheReadTokens: 10, cacheWriteTokens: 5, totalTokens: 165 } }
      if (mode.incomplete) return
      if (mode.error) {
        yield { type: 'finish', reason: { kind: 'error', failure: mode.error } }
      } else {
        yield { type: 'finish', reason: { kind: 'stop' } }
      }
    },
    async prepareCall(config: { provider: string; model: string; maxTokens?: number }, _signal?: AbortSignal, configure?: (controls: Readonly<Record<string, unknown>>, model: Readonly<{ reasoning?: { efforts?: ReadonlyArray<{ id?: string }> } }>) => Record<string, unknown>) {
      const model = { reasoning: { efforts: [{ id: 'off' }, { id: 'low' }, { id: 'max' }] } }
      const controls: Record<string, unknown> = { provider: config.provider, model: config.model, ...(config.maxTokens === undefined ? {} : { maxTokens: config.maxTokens }) }
      const selected = configure ? configure(controls, model) : controls
      const preparedConfig = {
        provider: config.provider,
        model: config.model,
        ...(typeof selected.reasoningEffort === 'string' ? { reasoningEffort: selected.reasoningEffort } : {}),
        ...(typeof selected.maxTokens === 'number' ? { maxTokens: selected.maxTokens } : {}),
      }
      return { config: preparedConfig, stream: (options: Record<string, unknown>) => llm.stream({ ...options, ...preparedConfig }) }
    },
  }
  const agentDefaultModel = {
    currentSelection: () => ({ provider: 'opencode-go', model: 'deepseek-v4.1-flash', reasoningEffort: 'max' }),
  }
  return {
    calls,
    llm,
    ctx: {
      get(name: string) {
        if (name === 'llm') return llm
        if (name === 'agentDefaultModel') return agentDefaultModel
        return undefined
      },
    },
  }
}

const request: LLMRequest = {
  requestId: 'req_1',
  runId: 'run_1',
  task: 'creative:direct',
  model: 'placeholder',
  promptId: 'p',
  promptVersion: '1',
  promptHash: 'h'.repeat(64),
  system: '你是设计评审。',
  user: '给出两条提案。',
  maxOutputTokens: 2048,
  timeoutMs: 30000,
  json: true,
}

describe('DSH LLM bridge', () => {
  it('projects a DSH stream onto PlanDivergence LLMResponse and emits trace events', async () => {
    const host = fakeDshHost()
    const traces: Array<Record<string, unknown>> = []
    const client = new DshLlmClient({
      llm: host.llm as never,
      selection: { provider: 'opencode-go', model: 'deepseek-v4.1-flash' },
      tracer: (event) => traces.push(event as unknown as Record<string, unknown>),
      purpose: 'plan-divergence',
    })
    const response = await client.generate(request, { signal: new AbortController().signal })
    expect(response.status).toBe('ok')
    expect(response.rawText).toBe(directJson())
    expect(response.model).toBe('deepseek-v4.1-flash')
    expect(response.finishReason).toBe('stop')
    expect(response.usage).toMatchObject({ inputTokens: 115, outputTokens: 50, totalTokens: 165, source: 'provider' })
    expect(traces[0]).toMatchObject({ type: 'request-start', requestId: 'req_1', task: 'creative:direct', provider: 'opencode-go', model: 'deepseek-v4.1-flash', sequence: 1 })
    expect(traces[1]).toMatchObject({ type: 'request-end', status: 'ok', requestId: 'req_1', latencyMs: expect.any(Number) })

    expect(host.calls).toHaveLength(1)
    const call = host.calls[0]!
    expect(call).toMatchObject({
      provider: 'opencode-go',
      model: 'deepseek-v4.1-flash',
      system: '你是设计评审。',
      maxTokens: 2048,
      purpose: 'plan-divergence',
      messages: [{ role: 'user', content: [{ type: 'text', text: '给出两条提案。' }] }],
    })
    // Auxiliary calls use the route's least supported reasoning effort, like DSH session titles.
    expect(call).toMatchObject({ reasoningEffort: 'off' })
    // PlanDivergence does not claim JSON-schema mode or temperature support through the bridge.
    expect(call).not.toHaveProperty('temperature')
  })

  it('surfaces DSH failures, incomplete streams and cancellation without throwing', async () => {
    const failed = fakeDshHost([directJson()], { error: { code: 'AUTH', message: 'bad key', status: 401 } })
    const failedClient = new DshLlmClient({ llm: failed.llm as never, selection: { provider: 'p', model: 'm' } })
    const failedResponse = await failedClient.generate(request, { signal: new AbortController().signal })
    expect(failedResponse.status).toBe('error')
    expect(failedResponse.error).toMatchObject({ code: 'AUTH', message: 'bad key', retryable: false, httpStatus: 401 })

    const incomplete = fakeDshHost([directJson()], { incomplete: true })
    const incompleteClient = new DshLlmClient({ llm: incomplete.llm as never, selection: { provider: 'p', model: 'm' } })
    const incompleteResponse = await incompleteClient.generate(request, { signal: new AbortController().signal })
    expect(incompleteResponse.status).toBe('error')
    expect(incompleteResponse.error).toMatchObject({ code: 'DSH_STREAM_INCOMPLETE', retryable: true })

    const controller = new AbortController()
    controller.abort()
    const cancelled = await failedClient.generate(request, { signal: controller.signal })
    expect(cancelled.status).toBe('cancelled')
    expect(cancelled.error).toMatchObject({ code: 'CANCELLED', retryable: false })
  })

  it('finds the optional host services and refuses a missing DSH environment cleanly', async () => {
    const host = fakeDshHost()
    expect(resolveDshHost(host.ctx)).toBeTruthy()
    expect(resolveDshHost({ get: () => undefined })).toBeUndefined()
    const cwd = tempDir('dsh-missing-')
    const handler = createCreativeFetchHandler({ provider: 'dsh' }, cwd)
    const response = await handler(new Request('http://localhost/api/plan-divergence/creative', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brief: '为社区花店设计复购活动', mode: 'direct', workspacePath: cwd }),
    }))
    expect(response.status).toBe(400)
    const payload = await response.json() as { ok: boolean; summary: string }
    expect(payload.ok).toBe(false)
    expect(payload.summary).toContain('DSH_LLM_UNAVAILABLE')
  })

  it('streams live route and per-request events from the sidebar HTTP route while preserving JSON mode', async () => {
    const cwd = tempDir('dsh-http-')
    const host = fakeDshHost()
    const handler = createCreativeFetchHandler({ provider: 'dsh' }, cwd, host.ctx)
    const response = await handler(new Request('http://localhost/api/plan-divergence/creative', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brief: '为社区花店设计复购活动', mode: 'direct', workspacePath: cwd, stream: true }),
    }))
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/x-ndjson')
    const lines = (await response.text()).trim().split('\n').map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines.map((line) => line.type)).toEqual(['start', 'request-start', 'request-end', 'result'])
    expect(lines[0]).toMatchObject({ via: 'dsh', provider: 'dsh', upstreamProvider: 'opencode-go', upstreamModel: 'deepseek-v4.1-flash' })
    expect(lines[1]).toMatchObject({ requestId: expect.any(String), task: 'creative:direct', provider: 'opencode-go', model: 'deepseek-v4.1-flash' })
    expect(lines[2]).toMatchObject({ requestId: lines[1]!.requestId, status: 'ok', usage: { inputTokens: 115, outputTokens: 50, source: 'provider' } })
    const result = lines[3]!.payload as { ok: boolean; data: { provider: string; model: string; realCalls: boolean; finalists: unknown[] } }
    expect(result.ok).toBe(true)
    expect(result.data).toMatchObject({ provider: 'dsh', model: 'deepseek-v4.1-flash', realCalls: true })
    expect(result.data.finalists).toHaveLength(2)
    // Sidebar requests have no live Agent, so the bridge allocates a stable session id for opencode-go's header.
    expect(host.calls[0]).toMatchObject({ sessionId: expect.stringMatching(/^plan-divergence-/) })

    // The same route without stream:true keeps returning one JSON document.
    const jsonResponse = await handler(new Request('http://localhost/api/plan-divergence/creative', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brief: '为社区花店设计复购活动', mode: 'direct', workspacePath: cwd }),
    }))
    expect(jsonResponse.status).toBe(200)
    expect(jsonResponse.headers.get('content-type')).toContain('application/json')
    expect(await jsonResponse.json()).toMatchObject({ ok: true, data: { provider: 'dsh', model: 'deepseek-v4.1-flash' } })
    expect(host.calls[1]).toMatchObject({ sessionId: expect.stringMatching(/^plan-divergence-/) })
    expect(host.calls[1]!.sessionId).not.toBe(host.calls[0]!.sessionId)
  })

  it('tool execution prefers the live agent model selection and forwards its session id', async () => {
    const cwd = tempDir('dsh-tool-')
    const host = fakeDshHost()
    const registered: unknown[] = []
    const ctx = {
      tools: { register: (tool: unknown) => { registered.push(tool); return () => undefined } },
      effect: (fn: () => (() => void) | void) => { fn(); return () => undefined },
      workingDirectory: { ensure: async () => cwd },
      get(name: string) {
        if (name === 'llm') return host.llm
        if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'default-provider', model: 'default-model' }) }
        return undefined
      },
    }
    const tool = createPlanDivergenceTool(ctx as never, { provider: 'dsh' }) as unknown as {
      execute: (args: unknown, exec: { agent: unknown; signal: AbortSignal }) => Promise<{ ok: boolean; data?: Record<string, unknown> }>
    }
    const result = await tool.execute(
      { action: 'creative', mode: 'direct', brief: '为社区花店设计复购活动' },
      {
        agent: { id: 'agent-1', model: { current: () => ({ provider: 'agent-provider', model: 'agent-model' }) }, session: { id: 'session-1' } },
        signal: new AbortController().signal,
      },
    )
    expect(result.ok).toBe(true)
    expect(result.data).toMatchObject({ provider: 'dsh', model: 'agent-model', realCalls: true })
    expect(host.calls[0]).toMatchObject({ provider: 'agent-provider', model: 'agent-model', sessionId: 'session-1', purpose: 'plan-divergence' })
  })
})
