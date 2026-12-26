import type { Pricing } from '../../domain/contracts/budget.js'
import { assertNoSecrets, redactText } from '../../security/secrets.js'
import { makeUsage, UNAVAILABLE_USAGE, type LLMCallOptions, type LLMClient, type LLMRequest, type LLMResponse, type LLMUsage, type ModelCapabilities } from '../types.js'

export interface AnthropicConfig {
  baseUrl?: string
  apiKey: string
  model: string
  apiVersion?: string
  supportsTemperature?: boolean
  maxOutputTokens?: number
  pricing?: Pricing | null
  fetchImpl?: typeof fetch
  extraHeaders?: Record<string, string>
}

const ANTHROPIC_VERSION = '2023-06-01'

function normalizeBaseUrl(input: string): string {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    throw new Error('anthropic baseUrl must be a valid http(s) URL')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('anthropic baseUrl must use http or https')
  if (url.username || url.password) throw new Error('anthropic baseUrl must not embed credentials')
  return url.toString().replace(/\/+$/, '')
}

function safeErrorMessage(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw)
  return redactText(text).slice(0, 500)
}

/**
 * Anthropic Messages API adapter. Declares capabilities honestly: no seed and
 * no JSON response_format guarantee; structured output relies on the prompt
 * plus strict local validation.
 */
export class AnthropicClient implements LLMClient {
  readonly provider = 'anthropic'
  readonly capabilities: ModelCapabilities
  private readonly config: AnthropicConfig
  private readonly baseUrl: string
  private readonly fetchImpl: typeof fetch

  constructor(config: AnthropicConfig) {
    this.config = config
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? 'https://api.anthropic.com')
    this.fetchImpl = config.fetchImpl ?? fetch
    this.capabilities = {
      supportsTemperature: config.supportsTemperature ?? true,
      supportsSeed: false,
      supportsJsonObject: false,
      supportsJsonSchema: false,
      maxOutputTokens: config.maxOutputTokens ?? 8192,
      pricing: config.pricing ?? null,
      notes: ['Anthropic Messages API: seed and JSON mode are not sent; capabilities vary by model'],
    }
  }

  async generate(request: LLMRequest, options?: LLMCallOptions): Promise<LLMResponse> {
    const started = Date.now()
    try {
      assertNoSecrets(`${request.system}\n${request.user}`, 'model request')
    } catch (error) {
      return { status: 'error', rawText: null, providerRequestId: null, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs: Date.now() - started, error: { code: 'SECRET_DETECTED', message: (error as Error).message, retryable: false } }
    }
    const body: Record<string, unknown> = {
      model: this.config.model,
      max_tokens: Math.min(request.maxOutputTokens, this.capabilities.maxOutputTokens),
      system: request.system,
      messages: [{ role: 'user', content: request.user }],
    }
    if (this.capabilities.supportsTemperature && request.temperature !== undefined) body.temperature = request.temperature
    // seed and response_format are intentionally never sent: the API does not guarantee them.
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
      'x-api-key': this.config.apiKey,
      'anthropic-version': this.config.apiVersion ?? ANTHROPIC_VERSION,
      ...this.config.extraHeaders,
    }
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/v1/messages`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: options?.signal,
      })
      const latencyMs = Date.now() - started
      const requestId = response.headers.get('request-id') ?? null
      const text = await response.text()
      let data: Record<string, unknown> | null = null
      try {
        data = JSON.parse(text) as Record<string, unknown>
      } catch {
        data = null
      }
      if (!response.ok) {
        const err = (data as { error?: { message?: unknown; type?: unknown } } | null)?.error
        const retryable = response.status === 408 || response.status === 409 || response.status === 429 || response.status >= 500
        return {
          status: 'error', rawText: null, providerRequestId: requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs,
          error: { code: `HTTP_${response.status}`, message: safeErrorMessage(err?.message ?? data ?? text), retryable, httpStatus: response.status },
        }
      }
      if (!data) {
        return { status: 'error', rawText: null, providerRequestId: requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs, error: { code: 'INVALID_JSON_RESPONSE', message: 'provider returned a non-JSON body', retryable: false, httpStatus: response.status } }
      }
      const content = data.content as Array<{ type?: string; text?: string }> | undefined
      if (!Array.isArray(content)) {
        return { status: 'error', rawText: null, providerRequestId: typeof data.id === 'string' ? data.id : requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs, error: { code: 'EMPTY_CONTENT', message: 'provider response contains no content blocks', retryable: false, httpStatus: response.status } }
      }
      const rawText = content.filter((b) => b.type === 'text' && typeof b.text === 'string').map((b) => b.text as string).join('')
      if (rawText.trim() === '') {
        return { status: 'error', rawText: null, providerRequestId: typeof data.id === 'string' ? data.id : requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs, error: { code: 'EMPTY_CONTENT', message: 'provider returned no text blocks', retryable: false, httpStatus: response.status } }
      }
      const usageRaw = data.usage as { input_tokens?: unknown; output_tokens?: unknown } | undefined
      let usage: LLMUsage = UNAVAILABLE_USAGE
      if (usageRaw && typeof usageRaw.input_tokens === 'number' && typeof usageRaw.output_tokens === 'number') {
        usage = makeUsage(usageRaw.input_tokens, usageRaw.output_tokens, usageRaw.input_tokens + usageRaw.output_tokens, 'provider')
      }
      return {
        status: 'ok', rawText, providerRequestId: typeof data.id === 'string' ? data.id : requestId, usage,
        model: typeof data.model === 'string' ? data.model : this.config.model, latencyMs,
        finishReason: typeof data.stop_reason === 'string' ? data.stop_reason : null,
      }
    } catch (error) {
      const aborted = options?.signal?.aborted === true || (error instanceof Error && error.name === 'AbortError')
      return {
        status: aborted ? 'cancelled' : 'error', rawText: null, providerRequestId: null, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs: Date.now() - started,
        error: aborted
          ? { code: 'CANCELLED', message: 'request was aborted', retryable: false }
          : { code: 'NETWORK_ERROR', message: safeErrorMessage(error instanceof Error ? error.message : String(error)), retryable: true },
      }
    }
  }
}
