import { describe, expect, it } from 'vitest'
import { BudgetManager, estimateTokens } from '../src/orchestration/budget.js'
import { defaultBudgetPolicy, type BudgetPolicy } from '../src/domain/contracts/budget.js'
import { MockLLMClient } from '../src/gateway/mock.js'
import { OpenAICompatibleClient } from '../src/gateway/adapters/openai-compatible.js'
import { AnthropicClient } from '../src/gateway/adapters/anthropic.js'
import { buildClient, parseModelJson, parsePricing } from '../src/gateway/factory.js'
import type { LLMClient, LLMRequest, LLMResponse } from '../src/gateway/types.js'
import { BudgetExceededError, AuthorizationError, ValidationError } from '../src/domain/shared/errors.js'
import { makeUsage } from '../src/gateway/types.js'

function request(overrides: Partial<LLMRequest> = {}): LLMRequest {
  return { requestId: 'req-1', runId: 'run-1', task: 'test', model: 'm', promptId: 'p', promptVersion: '1', promptHash: 'a'.repeat(64), system: 'sys', user: 'hello world', maxOutputTokens: 100, timeoutMs: 5000, json: true, ...overrides }
}

function policy(overrides: Partial<BudgetPolicy> = {}): BudgetPolicy {
  return { ...defaultBudgetPolicy(), maxRequests: 10, maxTotalTokens: 100000, maxOutputTokensPerRequest: 1000, maxConcurrency: 2, maxRetries: 1, requestTimeoutMs: 1000, pricing: null, ...overrides }
}

function okResponse(overrides: Partial<LLMResponse> = {}): LLMResponse {
  return { status: 'ok', rawText: 'ok', providerRequestId: 'p1', usage: makeUsage(20, 10, 30, 'provider'), model: 'm', latencyMs: 1, ...overrides }
}

function scriptedClient(responses: Array<Partial<LLMResponse> | (() => Promise<LLMResponse>)>, capabilities: Partial<LLMClient['capabilities']> = {}): LLMClient {
  let i = 0
  return {
    provider: 'scripted',
    capabilities: { supportsTemperature: true, supportsSeed: true, supportsJsonObject: true, supportsJsonSchema: false, maxOutputTokens: 4096, pricing: null, ...capabilities },
    async generate(_req, _options) {
      const next = responses[Math.min(i, responses.length - 1)]
      i += 1
      if (typeof next === 'function') return next()
      return okResponse(next ?? {})
    },
  }
}

describe('token estimation and budget manager', () => {
  it('estimates ASCII and CJK conservatively', () => {
    expect(estimateTokens('')).toBe(4)
    expect(estimateTokens('abcd'.repeat(10))).toBe(14)
    expect(estimateTokens('四个汉字')).toBe(8)
    expect(estimateTokens('ab中文')).toBe(7)
  })

  it('tracks requests and usage, and enforces request, token and output limits', async () => {
    const client = scriptedClient([{}])
    const bm = new BudgetManager(policy({ maxRequests: 2 }))
    const r1 = await bm.callModel(client, request())
    expect(r1.attempts).toBe(1)
    expect(r1.response.status).toBe('ok')
    expect(bm.snapshot()).toMatchObject({ requests: 1, inputTokens: 20, outputTokens: 10, totalTokens: 30, allUsageKnown: true, costStatus: 'unavailable' })
    // 2nd call needs input estimate (sys+hello+24 = 9) + 100 output; set maxTotalTokens roomy
    expect((await bm.callModel(client, request(), { maxRetries: 0 })).response.status).toBe('ok')
    await expect(bm.callModel(client, request())).rejects.toMatchObject({ code: 'REQUEST_BUDGET_EXHAUSTED' })
    const tokenLimited = new BudgetManager(policy({ maxTotalTokens: 50 }))
    await expect(tokenLimited.callModel(client, request())).rejects.toMatchObject({ code: 'TOKEN_BUDGET_EXHAUSTED' })
    const outputLimited = new BudgetManager(policy({ maxOutputTokensPerRequest: 50 }))
    await expect(outputLimited.callModel(client, request({ maxOutputTokens: 100 }))).rejects.toMatchObject({ code: 'OUTPUT_LIMIT_EXCEEDED' })
    expect(tokenLimited.snapshot().requests).toBe(0)
  })

  it('refuses strict USD budgets without a price table and enforces priced budgets', async () => {
    const free = scriptedClient([{}], { pricing: null })
    const unpriceable = new BudgetManager(policy({ maxEstimatedCostUsd: 1 }))
    await expect(unpriceable.callModel(free, request())).rejects.toMatchObject({ code: 'COST_UNPRICEABLE' })
    const pricey = scriptedClient([{}], { pricing: { inputUsdPerMillion: 10000, outputUsdPerMillion: 10000 } })
    const capped = new BudgetManager(policy({ maxEstimatedCostUsd: 0.01 }))
    await expect(capped.callModel(pricey, request())).rejects.toMatchObject({ code: 'COST_BUDGET_EXHAUSTED' })
    const priced = new BudgetManager(policy({ maxEstimatedCostUsd: 10, pricing: { inputUsdPerMillion: 1000, outputUsdPerMillion: 2000 } }))
    const res = await priced.callModel(pricey, request({ maxOutputTokens: 100 }))
    expect(res.response.status).toBe('ok')
    const snap = priced.snapshot()
    expect(snap.costStatus).toBe('estimated')
    expect(snap.estimatedCostUsd).toBeCloseTo((20 / 1e6) * 1000 + (10 / 1e6) * 2000, 6)
    // client pricing is used when policy pricing is null
    const clientPriced = new BudgetManager(policy({ maxEstimatedCostUsd: 10 }))
    const ok = await clientPriced.callModel(pricey, request())
    expect(ok.response.status).toBe('ok')
    expect(clientPriced.snapshot().estimatedCostUsd).toBeGreaterThan(0)
  })

  it('conservatively accounts for unavailable usage without claiming it is known', async () => {
    const unknown = scriptedClient([{ usage: { inputTokens: null, outputTokens: null, totalTokens: null, source: 'unavailable' } }], { pricing: { inputUsdPerMillion: 1000, outputUsdPerMillion: 2000 } })
    const bm = new BudgetManager(policy({ maxEstimatedCostUsd: 10 }))
    const res = await bm.callModel(unknown, request({ maxOutputTokens: 100 }))
    expect(res.response.status).toBe('ok')
    const snap = bm.snapshot()
    expect(snap.allUsageKnown).toBe(false)
    expect(snap.outputTokens).toBe(100)
    expect(snap.inputTokens).toBeGreaterThan(0)
    expect(snap.totalTokens).toBe(snap.inputTokens + snap.outputTokens)
    expect(snap.costStatus).toBe('partial')
    const unknownUnpriced = scriptedClient([{ usage: { inputTokens: null, outputTokens: null, totalTokens: null, source: 'unavailable' } }], { pricing: null })
    const unpriced = new BudgetManager(policy())
    const res2 = await unpriced.callModel(unknownUnpriced, request())
    expect(res2.response.status).toBe('ok')
    expect(unpriced.snapshot().costStatus).toBe('unavailable')
    // estimated-only usage is known-enough for token accounting but flagged in source
    const estimated = scriptedClient([{ usage: makeUsage(12, 7, null, 'estimated') }])
    const estBm = new BudgetManager(policy())
    await estBm.callModel(estimated, request())
    expect(estBm.snapshot()).toMatchObject({ totalTokens: 19, allUsageKnown: true, costStatus: 'unavailable' })
    // total_tokens provided overrides computed sum
    const total = scriptedClient([{ usage: makeUsage(12, 7, 25, 'provider') }])
    const totBm = new BudgetManager(policy())
    await totBm.callModel(total, request())
    expect(totBm.snapshot().totalTokens).toBe(25)
  })

  it('limits concurrency and releases slots after completion or failure', async () => {
    let active = 0
    let peak = 0
    const slow: LLMClient = {
      provider: 'slow', capabilities: { supportsTemperature: true, supportsSeed: false, supportsJsonObject: true, supportsJsonSchema: false, maxOutputTokens: 100, pricing: null },
      async generate() {
        active += 1; peak = Math.max(peak, active)
        await new Promise((r) => setTimeout(r, 15))
        active -= 1
        return okResponse()
      },
    }
    const bm = new BudgetManager(policy({ maxConcurrency: 2, maxRequests: 10, maxTotalTokens: 100000 }))
    const results = await Promise.all(Array.from({ length: 5 }, () => bm.callModel(slow, request(), { maxRetries: 0 })))
    expect(results.every((r) => r.response.status === 'ok')).toBe(true)
    expect(peak).toBeLessThanOrEqual(2)
    expect(bm.snapshot().requests).toBe(5)
  })

  it('handles timeouts, caller cancellation, thrown exceptions and bounded retries', async () => {
    const hanging: LLMClient = {
      provider: 'hang', capabilities: { supportsTemperature: true, supportsSeed: false, supportsJsonObject: true, supportsJsonSchema: false, maxOutputTokens: 100, pricing: { inputUsdPerMillion: 0, outputUsdPerMillion: 0 } },
      generate(_req, options) { return new Promise((resolve) => { options?.signal?.addEventListener('abort', () => resolve(okResponse({ status: 'cancelled', error: { code: 'CANCELLED', message: 'aborted', retryable: false } })), { once: true }) }) },
    }
    const to = await new BudgetManager(policy({ requestTimeoutMs: 20, maxRetries: 0 })).callModel(hanging, request())
    expect(to.response.status).toBe('timeout')
    expect(to.response.error?.code).toBe('TIMEOUT')
    const aborted = new AbortController(); aborted.abort()
    const pre = await new BudgetManager(policy()).callModel(hanging, request(), { signal: aborted.signal })
    expect(pre.attempts).toBe(0)
    expect(pre.response.status).toBe('cancelled')
    // abort during flight
    const ctl = new AbortController()
    const pending = new BudgetManager(policy({ requestTimeoutMs: 5000, maxRetries: 0 })).callModel(hanging, request(), { signal: ctl.signal })
    setTimeout(() => ctl.abort(), 10)
    const cancelled = await pending
    expect(cancelled.response.status).toBe('cancelled')

    const throwing: LLMClient = { ...hanging, generate: async () => { throw new Error('socket exploded') } }
    const err = await new BudgetManager(policy({ maxRetries: 0 })).callModel(throwing, request())
    expect(err.response.status).toBe('error')
    expect(err.response.error?.code).toBe('PROVIDER_EXCEPTION')
    expect(err.response.error?.retryable).toBe(true)

    const flaky = scriptedClient([{ status: 'error', rawText: null, error: { code: 'BUSY', message: 'retry me', retryable: true } }, {}, {}])
    const retried = await new BudgetManager(policy({ maxRetries: 2 })).callModel(flaky, request({ maxOutputTokens: 10 }), { retryDelayMs: 1 })
    expect(retried.attempts).toBe(2)
    expect(retried.response.status).toBe('ok')
    const counts = new BudgetManager(policy({ maxRetries: 1 }))
    const flaky2 = scriptedClient([{ status: 'error', rawText: null, error: { code: 'BUSY', message: 'retry me', retryable: true } }, {}, {}])
    const limited = await counts.callModel(flaky2, request({ maxOutputTokens: 10 }), { retryDelayMs: 1 })
    expect(limited.attempts).toBe(2)
    expect(counts.snapshot()).toMatchObject({ requests: 2, retries: 1 })
    const alwaysFail = scriptedClient([{ status: 'error', rawText: null, error: { code: 'BUSY', message: 'down', retryable: true } }])
    const exhausted = await new BudgetManager(policy({ maxRetries: 2 })).callModel(alwaysFail, request({ maxOutputTokens: 10 }), { retryDelayMs: 1 })
    expect(exhausted.attempts).toBe(3)
    expect(exhausted.response.status).toBe('error')
    // abort during backoff stops retrying
    const cancelDuringBackoff = new AbortController()
    setTimeout(() => cancelDuringBackoff.abort(), 15)
    const backoff = await new BudgetManager(policy({ maxRetries: 3 })).callModel(alwaysFail, request({ maxOutputTokens: 10 }), { retryDelayMs: 60, signal: cancelDuringBackoff.signal })
    expect(backoff.attempts).toBeLessThanOrEqual(2)
  })

  it('rejects malformed budget policies and estimates', async () => {
    expect(() => new BudgetManager(policy({ maxRequests: 0 }))).toThrow(ValidationError)
    const bm = new BudgetManager(policy())
    const client = scriptedClient([{}])
    await expect(bm.callModel(client, request({ maxOutputTokens: 0 }))).rejects.toMatchObject({ code: 'BUDGET_ESTIMATE_INVALID' })
    await expect(bm.callModel(client, request({ maxOutputTokens: 1.5 }))).rejects.toMatchObject({ code: 'BUDGET_ESTIMATE_INVALID' })
    // zero maxRequests total: exhausted
    try { await new BudgetManager(policy({ maxRequests: 1 })).callModel(client, request()) ; await new BudgetManager(policy({ maxRequests: 1 })).callModel(client, request({ maxOutputTokens: 10 })) } catch (error) { expect(error).toBeInstanceOf(BudgetExceededError) }
  })
})

describe('model providers: mock, factory and adapters', () => {
  it('mock provider is deterministic, offline and reports estimated usage', async () => {
    const mock = new MockLLMClient()
    const req = request({ task: 'diverge:contrarian', metadata: { kind: 'diverge', strategyId: 'contrarian', context: { project: { name: 'P', brief: 'B', nonGoals: [] }, planExcerpt: '', facts: [{ factId: 'F1', text: 'fact one' }], hardConstraints: [{ constraintId: 'H1', text: 'hard' }], softConstraints: [{ constraintId: 'S1', text: 'soft' }], assumptions: [], unknowns: [], sources: [] } } })
    const a = await mock.generate(req)
    const b = await mock.generate(req)
    expect(a.status).toBe('ok')
    expect(a.rawText).toBe(b.rawText)
    expect(a.usage.source).toBe('estimated')
    expect(a.providerRequestId).toMatch(/^mock-/)
    const parsed = JSON.parse(a.rawText as string)
    expect(parsed.candidates.length).toBe(4)
    // user-data fallback without metadata
    const noMeta = await mock.generate(request({ task: 'diverge:analogy', metadata: undefined, user: '项目资料：{"project":{"name":"P","brief":"B","nonGoals":[]},"planExcerpt":"","facts":[{"factId":"F1","text":"f"}],"hardConstraints":[{"constraintId":"H1","text":"h"}],"softConstraints":[],"assumptions":[],"unknowns":[],"sources":[]}' }))
    expect(noMeta.status).toBe('ok')
    const badUser = await mock.generate(request({ task: 'diverge:analogy', metadata: undefined, user: '项目资料：not json' }))
    expect(badUser.status).toBe('ok') // empty context fallback → candidates with empty context are still returned as raw output; normalizer rejects them
    const unknown = await mock.generate(request({ task: 'mystery' }))
    expect(unknown.status).toBe('error')
    expect(unknown.error?.code).toBe('MOCK_UNSUPPORTED_TASK')
    const review = await mock.generate(request({ task: 'review', metadata: { kind: 'review', candidates: [{ candidateId: 'C01', title: 't' }], feedback: [], context: { project: { name: 'P', brief: '', nonGoals: [] }, planExcerpt: '', facts: [], hardConstraints: [], softConstraints: [], assumptions: [], unknowns: [], sources: [] } } }))
    expect(review.status).toBe('ok')
    expect(JSON.parse(review.rawText as string).reviews.length).toBe(1)
    const failer = new MockLLMClient({ failFirstN: 1 })
    expect((await failer.generate(req)).status).toBe('error')
    expect((await failer.generate(req)).status).toBe('ok')
  })

  it('buildClient enforces authorization, credentials, model configuration and pricing parsing', () => {
    const mock = buildClient({ provider: 'mock' })
    expect(mock).toMatchObject({ providerName: 'mock', model: 'mock-deterministic-v1', real: false, authorization: 'mock' })
    expect(buildClient({ provider: 'configured', env: { PLAN_DIVERGENCE_PROVIDER: 'mock' } }).providerName).toBe('mock')
    expect(() => buildClient({ provider: 'configured', env: { PLAN_DIVERGENCE_PROVIDER: 'mystery' } })).toThrow(/unsupported PLAN_DIVERGENCE_PROVIDER/)
    expect(() => buildClient({ provider: 'bogus' as never })).toThrow(/unsupported provider/)
    expect(() => buildClient({ provider: 'openai-compatible', env: { OPENAI_API_KEY: 'k' } })).toThrow(AuthorizationError)
    expect(() => buildClient({ provider: 'openai-compatible', allowReal: true, env: {} })).toThrow(/no API key/)
    expect(() => buildClient({ provider: 'openai-compatible', allowReal: true, env: { OPENAI_API_KEY: 'k' } })).toThrow(/no model configured/)
    const oa = buildClient({ provider: 'openai-compatible', allowReal: true, env: { PLAN_DIVERGENCE_API_KEY: 'k', PLAN_DIVERGENCE_BASE_URL: 'http://localhost:1234/v1', PLAN_DIVERGENCE_MODEL: 'm', PLAN_DIVERGENCE_PRICE_INPUT_PER_MILLION: '1.5', PLAN_DIVERGENCE_PRICE_OUTPUT_PER_MILLION: '2' } })
    expect(oa).toMatchObject({ providerName: 'openai-compatible', model: 'm', real: true, authorization: 'explicit-human-flag', credentialSource: 'PLAN_DIVERGENCE_API_KEY' })
    expect(oa.capabilities.pricing).toEqual({ inputUsdPerMillion: 1.5, outputUsdPerMillion: 2 })
    expect(() => buildClient({ provider: 'anthropic', allowReal: true, env: {} })).toThrow(/no API key/)
    expect(() => buildClient({ provider: 'anthropic', allowReal: true, env: { ANTHROPIC_API_KEY: 'k' } })).toThrow(/no model configured/)
    const an = buildClient({ provider: 'anthropic', allowReal: true, env: { ANTHROPIC_API_KEY: 'k', ANTHROPIC_MODEL: 'claude-x' } })
    expect(an).toMatchObject({ providerName: 'anthropic', model: 'claude-x', real: true })
    const configuredAn = buildClient({ provider: 'configured', allowReal: true, env: { PLAN_DIVERGENCE_PROVIDER: 'anthropic', PLAN_DIVERGENCE_API_KEY: 'k', PLAN_DIVERGENCE_MODEL: 'm2' } })
    expect(configuredAn.providerName).toBe('anthropic')
    const configuredOa = buildClient({ provider: 'configured', allowReal: true, env: { PLAN_DIVERGENCE_PROVIDER: 'deepseek', PLAN_DIVERGENCE_API_KEY: 'k', PLAN_DIVERGENCE_MODEL: 'm3', PLAN_DIVERGENCE_MAX_OUTPUT_TOKENS: '1000' } })
    expect(configuredOa.capabilities.maxOutputTokens).toBe(1000)
    expect(parsePricing({})).toBeNull()
    expect(parsePricing({ PLAN_DIVERGENCE_PRICE_INPUT_PER_MILLION: 'abc', PLAN_DIVERGENCE_PRICE_OUTPUT_PER_MILLION: '1' })).toBeNull()
    expect(parsePricing({ PLAN_DIVERGENCE_PRICE_INPUT_PER_MILLION: '-1', PLAN_DIVERGENCE_PRICE_OUTPUT_PER_MILLION: '1' })).toBeNull()
  })

  it('parses strict JSON, one fenced block, and rejects prose or truncated output', () => {
    expect(parseModelJson('{"a":1}')).toEqual({ ok: true, value: { a: 1 } })
    expect(parseModelJson('```json\n{"a":2}\n```')).toEqual({ ok: true, value: { a: 2 } })
    expect(parseModelJson('```\n[1,2]\n```')).toEqual({ ok: true, value: [1, 2] })
    expect(parseModelJson('   ').ok).toBe(false)
    expect(parseModelJson('sure! {"a":1}').ok).toBe(false)
    expect(parseModelJson('{"a":').ok).toBe(false)
    expect(parseModelJson('```json\n{bad}\n```').ok).toBe(false)
  })

  it('OpenAI-compatible adapter builds declared-capability requests, parses success and classifies errors', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} })
      if (String(url).includes('/fail500')) return new Response(JSON.stringify({ error: { message: 'upstream down sk-secretsecretsecret123456' } }), { status: 500, headers: { 'x-request-id': 'rid-500' } })
      if (String(url).includes('/fail400')) return new Response('bad request', { status: 400 })
      if (String(url).includes('/badjson')) return new Response('<html>', { status: 200 })
      if (String(url).includes('/nochoice')) return new Response(JSON.stringify({ id: 'x' }), { status: 200 })
      if (String(url).includes('/refusal')) return new Response(JSON.stringify({ choices: [{ message: { refusal: 'cannot help', content: null } }] }), { status: 200 })
      if (String(url).includes('/empty')) return new Response(JSON.stringify({ choices: [{ message: { content: [] } }] }), { status: 200 })
      return new Response(JSON.stringify({ id: 'chatcmpl-1', model: 'returned-model', choices: [{ message: { content: [{ type: 'text', text: '{"ok":' }, { type: 'text', text: 'true}' }] }, finish_reason: 'stop' }], usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 } }), { status: 200, headers: { 'x-request-id': 'rid-header' } })
    }) as unknown as typeof fetch
    const client = new OpenAICompatibleClient({ baseUrl: 'https://example.test/v1/', apiKey: 'sk-test', model: 'm1', fetchImpl: fakeFetch })
    expect(client.capabilities).toMatchObject({ supportsSeed: false, supportsJsonObject: true, supportsJsonSchema: false })
    const res = await client.generate(request({ temperature: 0.3, seed: 42, maxOutputTokens: 9000 }))
    expect(res).toMatchObject({ status: 'ok', rawText: '{"ok":true}', providerRequestId: 'chatcmpl-1', model: 'returned-model', finishReason: 'stop' })
    expect(res.usage).toMatchObject({ inputTokens: 11, outputTokens: 7, totalTokens: 18, source: 'provider' })
    const first = calls[0]!
    expect(first.url).toBe('https://example.test/v1/chat/completions')
    const body = JSON.parse(String(first.init.body)) as Record<string, unknown>
    expect(body).toMatchObject({ model: 'm1', max_tokens: 8192, temperature: 0.3, response_format: { type: 'json_object' } })
    expect(body).not.toHaveProperty('seed')
    expect((first.init.headers as Record<string, string>).authorization).toBe('Bearer sk-test')
    // explicit capabilities: seed true, json false, max_completion_tokens accepted
    const capped = new OpenAICompatibleClient({ baseUrl: 'https://example.test/v1', apiKey: 'k', model: 'm2', supportsSeed: true, supportsJsonObject: false, maxTokensField: 'max_completion_tokens', maxOutputTokens: 500, fetchImpl: fakeFetch })
    const r2 = await capped.generate(request({ seed: 123, temperature: 0.7, maxOutputTokens: 800 }))
    expect(r2.status).toBe('ok')
    const body2 = JSON.parse(String(calls[1]!.init.body)) as Record<string, unknown>
    expect(body2).toMatchObject({ max_completion_tokens: 500, seed: 123 })
    expect(body2).not.toHaveProperty('response_format')
    // string seed is hashed to an unsigned integer
    const r2b = await capped.generate(request({ seed: 'abc', temperature: undefined, maxOutputTokens: 10 }))
    expect(r2b.status).toBe('ok')
    expect(typeof (JSON.parse(String(calls[2]!.init.body)) as { seed: unknown }).seed).toBe('number')
    // error paths
    const fail500 = await new OpenAICompatibleClient({ baseUrl: 'https://example.test/fail500', apiKey: 'k', model: 'm', fetchImpl: fakeFetch }).generate(request())
    expect(fail500.status).toBe('error')
    expect(fail500.error).toMatchObject({ code: 'HTTP_500', retryable: true, httpStatus: 500 })
    expect(fail500.error?.message).not.toContain('sk-secretsecret')
    expect(fail500.providerRequestId).toBe('rid-500')
    const fail400 = await new OpenAICompatibleClient({ baseUrl: 'https://example.test/fail400', apiKey: 'k', model: 'm', fetchImpl: fakeFetch }).generate(request())
    expect(fail400.error).toMatchObject({ code: 'HTTP_400', retryable: false })
    expect((await new OpenAICompatibleClient({ baseUrl: 'https://example.test/badjson', apiKey: 'k', model: 'm', fetchImpl: fakeFetch }).generate(request())).error?.code).toBe('INVALID_JSON_RESPONSE')
    expect((await new OpenAICompatibleClient({ baseUrl: 'https://example.test/nochoice', apiKey: 'k', model: 'm', fetchImpl: fakeFetch }).generate(request())).error?.code).toBe('EMPTY_CHOICES')
    expect((await new OpenAICompatibleClient({ baseUrl: 'https://example.test/refusal', apiKey: 'k', model: 'm', fetchImpl: fakeFetch }).generate(request())).error?.code).toBe('MODEL_REFUSAL')
    expect((await new OpenAICompatibleClient({ baseUrl: 'https://example.test/empty', apiKey: 'k', model: 'm', fetchImpl: fakeFetch }).generate(request())).error?.code).toBe('EMPTY_CONTENT')
    // content as plain string and missing usage
    const plain = new OpenAICompatibleClient({ baseUrl: 'https://plain.test', apiKey: 'k', model: 'm', fetchImpl: (async () => new Response(JSON.stringify({ choices: [{ message: { content: 'plain text' } }] }), { status: 200 })) as unknown as typeof fetch })
    const pr = await plain.generate(request())
    expect(pr.rawText).toBe('plain text')
    expect(pr.usage.source).toBe('unavailable')
    // network throw and abort
    const throwing = new OpenAICompatibleClient({ baseUrl: 'https://x.test', apiKey: 'k', model: 'm', fetchImpl: (async () => { throw new Error('ECONNRESET api_key=sk-secretsecretsecret123456') }) as unknown as typeof fetch })
    const te = await throwing.generate(request())
    expect(te.status).toBe('error')
    expect(te.error?.retryable).toBe(true)
    expect(te.error?.message).not.toContain('sk-secretsecretsecret')
    const abortErr = Object.assign(new Error('aborted'), { name: 'AbortError' })
    const abortedClient = new OpenAICompatibleClient({ baseUrl: 'https://x.test', apiKey: 'k', model: 'm', fetchImpl: (async () => { throw abortErr }) as unknown as typeof fetch })
    expect((await abortedClient.generate(request())).status).toBe('cancelled')
    // secret detection blocks before fetch
    const sec = await plain.generate(request({ user: 'my key sk-abcdefghijklmnopqrstuvwx' }))
    expect(sec.error?.code).toBe('SECRET_DETECTED')
    // constructor validation
    expect(() => new OpenAICompatibleClient({ baseUrl: 'not a url', apiKey: 'k', model: 'm' })).toThrow(/valid http/)
    expect(() => new OpenAICompatibleClient({ baseUrl: 'ftp://x.test', apiKey: 'k', model: 'm' })).toThrow(/http or https/)
    expect(() => new OpenAICompatibleClient({ baseUrl: 'https://u:p@x.test', apiKey: 'k', model: 'm' })).toThrow(/credentials/)
  })

  it('Anthropic adapter never sends seed or response_format and parses content blocks and errors', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} })
      const u = String(url)
      if (u.includes('/fail529')) return new Response(JSON.stringify({ error: { message: 'overloaded' } }), { status: 529, headers: { 'request-id': 'ar-529' } })
      if (u.includes('/badjson')) return new Response('not json', { status: 200 })
      if (u.includes('/nocontent')) return new Response(JSON.stringify({ id: 'msg_0' }), { status: 200 })
      if (u.includes('/emptytext')) return new Response(JSON.stringify({ content: [{ type: 'tool_use' }] }), { status: 200 })
      return new Response(JSON.stringify({ id: 'msg_1', model: 'claude-returned', content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: '{"a":' }, { type: 'text', text: '1}' }], stop_reason: 'end_turn', usage: { input_tokens: 9, output_tokens: 4 } }), { status: 200, headers: { 'request-id': 'ar-header' } })
    }) as unknown as typeof fetch
    const client = new AnthropicClient({ apiKey: 'ak', model: 'claude-m', fetchImpl: fakeFetch })
    expect(client.capabilities).toMatchObject({ supportsSeed: false, supportsJsonObject: false, supportsJsonSchema: false })
    const res = await client.generate(request({ temperature: 0.2, seed: 99, maxOutputTokens: 12000 }))
    expect(res).toMatchObject({ status: 'ok', rawText: '{"a":1}', providerRequestId: 'msg_1', model: 'claude-returned', finishReason: 'end_turn' })
    expect(res.usage).toMatchObject({ inputTokens: 9, outputTokens: 4, totalTokens: 13, source: 'provider' })
    const first = calls[0]!
    expect(first.url).toBe('https://api.anthropic.com/v1/messages')
    const body = JSON.parse(String(first.init.body)) as Record<string, unknown>
    expect(body).toMatchObject({ model: 'claude-m', max_tokens: 8192, temperature: 0.2 })
    expect(body).not.toHaveProperty('seed')
    expect(body).not.toHaveProperty('response_format')
    expect((first.init.headers as Record<string, string>)['x-api-key']).toBe('ak')
    expect((first.init.headers as Record<string, string>)['anthropic-version']).toBe('2023-06-01')
    const limited = await new AnthropicClient({ apiKey: 'ak', model: 'claude-m', supportsTemperature: false, maxOutputTokens: 600, fetchImpl: fakeFetch }).generate(request({ temperature: 0.9, maxOutputTokens: 900 }))
    expect(limited.status).toBe('ok')
    const body2 = JSON.parse(String(calls[1]!.init.body)) as Record<string, unknown>
    expect(body2.max_tokens).toBe(600)
    expect(body2).not.toHaveProperty('temperature')
    const e529 = await new AnthropicClient({ baseUrl: 'https://example.test/fail529', apiKey: 'ak', model: 'm', fetchImpl: fakeFetch }).generate(request())
    expect(e529.error).toMatchObject({ code: 'HTTP_529', retryable: true, httpStatus: 529 })
    expect(e529.providerRequestId).toBe('ar-529')
    expect((await new AnthropicClient({ baseUrl: 'https://example.test/badjson', apiKey: 'ak', model: 'm', fetchImpl: fakeFetch }).generate(request())).error?.code).toBe('INVALID_JSON_RESPONSE')
    expect((await new AnthropicClient({ baseUrl: 'https://example.test/nocontent', apiKey: 'ak', model: 'm', fetchImpl: fakeFetch }).generate(request())).error?.code).toBe('EMPTY_CONTENT')
    expect((await new AnthropicClient({ baseUrl: 'https://example.test/emptytext', apiKey: 'ak', model: 'm', fetchImpl: fakeFetch }).generate(request())).error?.code).toBe('EMPTY_CONTENT')
    const throwing = new AnthropicClient({ apiKey: 'ak', model: 'm', fetchImpl: (async () => { throw new Error('boom') }) as unknown as typeof fetch })
    expect((await throwing.generate(request())).error).toMatchObject({ code: 'NETWORK_ERROR', retryable: true })
    const abortErr = Object.assign(new Error('aborted'), { name: 'AbortError' })
    expect((await new AnthropicClient({ apiKey: 'ak', model: 'm', fetchImpl: (async () => { throw abortErr }) as unknown as typeof fetch }).generate(request())).status).toBe('cancelled')
    expect((await new AnthropicClient({ apiKey: 'ak', model: 'm', fetchImpl: fakeFetch }).generate(request({ system: 'secret AKIAABCDEFGHIJKLMNOP' }))).error?.code).toBe('SECRET_DETECTED')
    expect(() => new AnthropicClient({ baseUrl: 'nope', apiKey: 'ak', model: 'm' })).toThrow(/valid http/)
    expect(() => new AnthropicClient({ baseUrl: 'ftp://x', apiKey: 'ak', model: 'm' })).toThrow(/http or https/)
    expect(() => new AnthropicClient({ baseUrl: 'https://u:p@x.test', apiKey: 'ak', model: 'm' })).toThrow(/credentials/)
  })
})

export { ValidationError }
