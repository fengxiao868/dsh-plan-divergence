import type { Pricing } from '../domain/contracts/budget.js'

export interface ModelCapabilities {
  /** Whether a non-default temperature may be sent. */
  supportsTemperature: boolean
  supportsSeed: boolean
  supportsJsonObject: boolean
  supportsJsonSchema: boolean
  maxOutputTokens: number
  /** Optional per-million-token prices; null/undefined when pricing is unknown. */
  pricing?: Pricing | null
  notes?: string[]
}

export interface LLMRequest {
  requestId: string
  runId: string
  /** Logical task label, e.g. diverge:contrarian, review, eval:plan_a. Never sent over the wire. */
  task: string
  model: string
  promptId: string
  promptVersion: string
  promptHash: string
  system: string
  user: string
  maxOutputTokens: number
  timeoutMs: number
  temperature?: number
  seed?: number | string
  json: boolean
  /** In-process metadata used by the deterministic mock and tests; never sent to real providers. */
  metadata?: Record<string, unknown>
}

export interface LLMUsage {
  inputTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
  source: 'provider' | 'estimated' | 'unavailable'
}

export interface LLMErrorInfo {
  code: string
  message: string
  retryable: boolean
  httpStatus?: number
}

export interface LLMResponse {
  status: 'ok' | 'error' | 'timeout' | 'cancelled'
  rawText: string | null
  providerRequestId: string | null
  usage: LLMUsage
  model: string
  latencyMs: number
  error?: LLMErrorInfo
  finishReason?: string | null
}

export interface LLMCallOptions {
  signal?: AbortSignal
}

export interface LLMClient {
  readonly provider: string
  readonly capabilities: ModelCapabilities
  generate(request: LLMRequest, options?: LLMCallOptions): Promise<LLMResponse>
}

export const UNAVAILABLE_USAGE: LLMUsage = {
  inputTokens: null,
  outputTokens: null,
  totalTokens: null,
  source: 'unavailable',
}

export function makeUsage(inputTokens: number | null, outputTokens: number | null, totalTokens: number | null, source: LLMUsage['source']): LLMUsage {
  const total = totalTokens ?? (inputTokens !== null && outputTokens !== null ? inputTokens + outputTokens : null)
  return { inputTokens, outputTokens, totalTokens: total, source }
}
