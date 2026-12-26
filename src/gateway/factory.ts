import type { Pricing } from '../domain/contracts/budget.js'
import { AuthorizationError, ValidationError } from '../domain/shared/errors.js'
import { resolveEnvCredential } from '../security/secrets.js'
import { AnthropicClient } from './adapters/anthropic.js'
import { OpenAICompatibleClient } from './adapters/openai-compatible.js'
import { MockLLMClient } from './mock.js'
import type { LLMClient, ModelCapabilities } from './types.js'

export type ProviderSelector = 'mock' | 'configured' | 'openai-compatible' | 'anthropic'

export interface ClientBuildOptions {
  provider: ProviderSelector
  /** Real-provider authorization must be granted explicitly by the caller (human CLI flag or host config). */
  allowReal?: boolean
  model?: string
  baseUrl?: string
  pricing?: Pricing | null
  maxOutputTokens?: number
  supportsTemperature?: boolean
  supportsSeed?: boolean
  supportsJsonObject?: boolean
  maxTokensField?: 'max_tokens' | 'max_completion_tokens'
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
}

export interface BuiltClient {
  client: LLMClient
  providerName: string
  model: string
  real: boolean
  authorization: 'mock' | 'explicit-human-flag' | 'host-authorized'
  credentialSource: string | null
  capabilities: ModelCapabilities
}

export function parsePricing(env: NodeJS.ProcessEnv = process.env): Pricing | null {
  const input = env.PLAN_DIVERGENCE_PRICE_INPUT_PER_MILLION
  const output = env.PLAN_DIVERGENCE_PRICE_OUTPUT_PER_MILLION
  if (input === undefined || output === undefined || input.trim() === '' || output.trim() === '') return null
  const inNum = Number(input)
  const outNum = Number(output)
  if (!Number.isFinite(inNum) || !Number.isFinite(outNum) || inNum < 0 || outNum < 0) return null
  return { inputUsdPerMillion: inNum, outputUsdPerMillion: outNum }
}

export function buildClient(options: ClientBuildOptions): BuiltClient {
  const env = options.env ?? process.env
  const maxOutputTokens = options.maxOutputTokens ?? (Number(env.PLAN_DIVERGENCE_MAX_OUTPUT_TOKENS) > 0 ? Number(env.PLAN_DIVERGENCE_MAX_OUTPUT_TOKENS) : undefined)
  const pricing = options.pricing === undefined ? parsePricing(env) : options.pricing

  let selector: 'mock' | 'openai-compatible' | 'anthropic'
  if (options.provider === 'configured') {
    const envProvider = (env.PLAN_DIVERGENCE_PROVIDER ?? 'mock').trim().toLowerCase()
    if (envProvider === 'mock') selector = 'mock'
    else if (envProvider === 'openai-compatible' || envProvider === 'openai' || envProvider === 'deepseek') selector = 'openai-compatible'
    else if (envProvider === 'anthropic') selector = 'anthropic'
    else throw new ValidationError(`unsupported PLAN_DIVERGENCE_PROVIDER: ${envProvider}`, undefined, 'PROVIDER_UNKNOWN')
  } else if (options.provider === 'mock') {
    selector = 'mock'
  } else if (options.provider === 'openai-compatible' || options.provider === 'anthropic') {
    selector = options.provider
  } else {
    throw new ValidationError(`unsupported provider: ${String(options.provider)}`, undefined, 'PROVIDER_UNKNOWN')
  }

  if (selector === 'mock') {
    const client = new MockLLMClient()
    return { client, providerName: 'mock', model: options.model ?? 'mock-deterministic-v1', real: false, authorization: 'mock', credentialSource: null, capabilities: client.capabilities }
  }

  if (options.allowReal !== true) {
    throw new AuthorizationError(
      'REAL_CALLS_NOT_AUTHORIZED',
      `provider "${selector}" performs remote model calls and requires explicit authorization (CLI --authorize-real flag or a host configuration that grants it); no request was sent`,
    )
  }

  if (selector === 'openai-compatible') {
    const credential = resolveEnvCredential(env, ['PLAN_DIVERGENCE_API_KEY', 'OPENAI_API_KEY', 'DEEPSEEK_API_KEY'])
    if (!credential.value) throw new AuthorizationError('MISSING_CREDENTIAL', 'no API key found in PLAN_DIVERGENCE_API_KEY / OPENAI_API_KEY / DEEPSEEK_API_KEY')
    const baseUrl = options.baseUrl ?? env.PLAN_DIVERGENCE_BASE_URL ?? 'https://api.openai.com/v1'
    const model = options.model ?? (env.PLAN_DIVERGENCE_MODEL || '')
    if (!model) throw new ValidationError('no model configured: pass --model or set PLAN_DIVERGENCE_MODEL', undefined, 'MODEL_REQUIRED')
    const client = new OpenAICompatibleClient({
      baseUrl, apiKey: credential.value, model, providerName: 'openai-compatible',
      ...(options.supportsTemperature === undefined ? {} : { supportsTemperature: options.supportsTemperature }),
      ...(options.supportsSeed === undefined ? {} : { supportsSeed: options.supportsSeed }),
      ...(options.supportsJsonObject === undefined ? {} : { supportsJsonObject: options.supportsJsonObject }),
      ...(options.maxTokensField ? { maxTokensField: options.maxTokensField } : {}),
      ...(maxOutputTokens ? { maxOutputTokens } : {}),
      pricing: pricing ?? null,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    })
    return { client, providerName: 'openai-compatible', model, real: true, authorization: 'explicit-human-flag', credentialSource: credential.source, capabilities: client.capabilities }
  }

  const credential = resolveEnvCredential(env, ['PLAN_DIVERGENCE_API_KEY', 'ANTHROPIC_API_KEY'])
  if (!credential.value) throw new AuthorizationError('MISSING_CREDENTIAL', 'no API key found in PLAN_DIVERGENCE_API_KEY / ANTHROPIC_API_KEY')
  const baseUrl = options.baseUrl ?? env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com'
  const model = options.model ?? (env.ANTHROPIC_MODEL || env.PLAN_DIVERGENCE_MODEL || '')
  if (!model) throw new ValidationError('no model configured: pass --model or set ANTHROPIC_MODEL', undefined, 'MODEL_REQUIRED')
  const client = new AnthropicClient({
    baseUrl, apiKey: credential.value, model,
    ...(options.supportsTemperature === undefined ? {} : { supportsTemperature: options.supportsTemperature }),
    ...(maxOutputTokens ? { maxOutputTokens } : {}),
    pricing: pricing ?? null,
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
  })
  return { client, providerName: 'anthropic', model, real: true, authorization: 'explicit-human-flag', credentialSource: credential.source, capabilities: client.capabilities }
}

/** Extract a JSON object from model text: strict JSON first, then a single fenced block. Never repairs truncation. */
export function parseModelJson(rawText: string, label = 'model output'): { ok: true; value: unknown } | { ok: false; error: string } {
  const trimmed = rawText.trim()
  if (trimmed === '') return { ok: false, error: `${label} is empty` }
  try {
    return { ok: true, value: JSON.parse(trimmed) }
  } catch {
    /* try one fenced block */
  }
  const fence = /^```(?:json)?\s*\n([\s\S]*?)\n```\s*$/i.exec(trimmed)
  if (fence && fence[1]) {
    try {
      return { ok: true, value: JSON.parse(fence[1]) }
    } catch {
      /* fallthrough */
    }
  }
  return { ok: false, error: `${label} is not valid JSON (possibly truncated or wrapped in extra prose)` }
}
