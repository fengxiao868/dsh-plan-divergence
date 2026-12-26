import type { BudgetManager } from '../../orchestration/budget.js'
import { parseModelJson } from '../../gateway/factory.js'
import type { LLMClient } from '../../gateway/types.js'
import type { PromptContextData } from '../../gateway/mock.js'
import { DIVERGE_PROMPTS, renderTemplate, serializePromptData, type PromptTemplate } from '../../prompts/index.js'
import { STRATEGY_IDS, type StrategyId, type StrategyRunSummary, type RawCandidateLog } from '../contracts/candidate.js'
import { SCHEMA_VERSION, type Usage } from '../contracts/primitives.js'
import { hashArtifact, hashText } from '../shared/canonical.js'
import { newId, nowIso } from '../shared/ids.js'
import { redactText } from '../../security/secrets.js'
import { ValidationError } from '../shared/errors.js'

export interface DivergeOptions {
  runId: string
  contextHash: string
  promptData: PromptContextData
  client: LLMClient
  model: string
  budget: BudgetManager
  seed: number
  temperature?: number
  /** One supplement attempt per strategy when fewer than this many candidates parse structurally. */
  minValidPerStrategy?: number
  repairAttempts?: number
  signal?: AbortSignal
  contextArtifactHash: string
}

export interface StrategyOutcome {
  strategyId: StrategyId
  summary: StrategyRunSummary
  candidates: unknown[]
  rawText?: string
  prompt: PromptTemplate
}

export interface DivergeResult {
  artifact: RawCandidateLog
  outcomes: StrategyOutcome[]
}

interface ParsedEnvelope {
  ok: boolean
  candidates: unknown[]
  error?: string
}

function parseEnvelope(rawText: string): ParsedEnvelope {
  const parsed = parseModelJson(rawText, 'divergence output')
  if (!parsed.ok) return { ok: false, candidates: [], error: parsed.error }
  const value = parsed.value as { candidates?: unknown } | null
  if (!value || typeof value !== 'object' || !Array.isArray(value.candidates)) {
    return { ok: false, candidates: [], error: 'divergence output must be a JSON object with a "candidates" array' }
  }
  return { ok: true, candidates: value.candidates }
}

function looksStructurallyValid(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false
  const c = raw as Record<string, unknown>
  const nonEmpty = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0
  const nonEmptyArray = (v: unknown): boolean => Array.isArray(v) && v.length > 0
  return nonEmpty(c.title) && nonEmpty(c.mechanism) && nonEmpty(c.rationale) && nonEmpty(c.firstExperiment)
    && nonEmptyArray(c.claims) && nonEmptyArray(c.factRefs) && nonEmptyArray(c.constraintRefs)
    && nonEmptyArray(c.expectedEvidence) && nonEmptyArray(c.passCriteria) && nonEmptyArray(c.stopSignal)
    && nonEmptyArray(c.expectedBenefit) && nonEmptyArray(c.tradeoffs) && nonEmptyArray(c.riskNotes)
}

/**
 * Execute the three strategies as independent model calls over the same frozen
 * context. Normal cases target 8–12 raw candidates (4 per strategy). Missing or
 * malformed output is recorded, never invented; at most `repairAttempts` extra
 * calls per strategy are allowed, all through the shared budget.
 */
export async function runDivergence(options: DivergeOptions): Promise<DivergeResult> {
  const { client, budget, promptData, contextHash, runId } = options
  const maxOutputTokens = Math.min(budget.policy.maxOutputTokensPerRequest, client.capabilities.maxOutputTokens)
  const minValidPerStrategy = options.minValidPerStrategy ?? 2
  const repairAttempts = Math.max(0, options.repairAttempts ?? 1)
  const outcomes: StrategyOutcome[] = []

  for (let strategyIndex = 0; strategyIndex < STRATEGY_IDS.length; strategyIndex += 1) {
    const strategyId = STRATEGY_IDS[strategyIndex] as StrategyId
    const prompt = DIVERGE_PROMPTS[strategyId]
    const user = renderTemplate(prompt.userTemplate, { DATA: serializePromptData(promptData) })
    const candidates: unknown[] = []
    const rawTexts: string[] = []
    const usageList: Usage[] = []
    let attempts = 0
    let lastError: string | undefined
    let provider: string | undefined
    let model: string | undefined
    let seedUsed: number | string | null = client.capabilities.supportsSeed ? options.seed + strategyIndex : null
    let structurallyValid = 0
    let repair = 0
    let status: StrategyRunSummary['status'] = 'ok'

    for (;;) {
      const isRepair = repair > 0
      const repairNote = isRepair
        ? `\n\n重要补充：上一次回复无法解析为合法信封或有效候选不足（${lastError ?? '数量不足'}）。请重新完整输出 {"candidates":[...]}，确保是严格 JSON、不要截断；只输出新的、不重复的候选，最多 4 个。`
        : ''
      const request: import('../../gateway/types.js').LLMRequest = {
        requestId: newId('req'),
        runId,
        task: `diverge:${strategyId}`,
        model: options.model,
        promptId: prompt.id,
        promptVersion: prompt.version,
        promptHash: prompt.hash,
        system: prompt.system,
        user: user + repairNote,
        maxOutputTokens,
        timeoutMs: budget.policy.requestTimeoutMs,
        ...(client.capabilities.supportsTemperature && options.temperature !== undefined ? { temperature: options.temperature } : {}),
        ...(client.capabilities.supportsSeed ? { seed: options.seed + strategyIndex * 10 + repair } : {}),
        json: true,
        metadata: { kind: 'diverge', strategyId, context: promptData },
      }
      let response
      try {
        const result = await budget.callModel(client, request, { signal: options.signal })
        attempts += result.attempts
        response = result.response
      } catch (error) {
        lastError = (error as Error).message
        status = 'failed'
        break
      }
      provider = client.provider
      model = response.model || options.model
      seedUsed = request.seed ?? seedUsed
      usageList.push({ ...response.usage, estimatedCostUsd: null })
      if (response.rawText) rawTexts.push(redactText(response.rawText))
      if (response.status !== 'ok' || response.rawText === null) {
        lastError = response.error ? `${response.error.code}: ${response.error.message}` : `provider status ${response.status}`
        if (response.status === 'cancelled') { status = 'failed'; break }
        // transport/provider errors already consumed their retry budget inside BudgetManager
        status = 'failed'
        break
      }
      const envelope = parseEnvelope(response.rawText)
      if (!envelope.ok) {
        lastError = envelope.error
        status = 'invalid_output'
      } else {
        const before = candidates.length
        for (const raw of envelope.candidates) {
          // Preserve all raw entries for audit; count structurally plausible ones only.
          if (candidates.length - before >= 4) break
          candidates.push(raw)
          if (looksStructurallyValid(raw)) structurallyValid += 1
        }
        const parsedCount = candidates.length - before
        if (parsedCount === 0) {
          lastError = 'no candidates were returned'
          status = 'invalid_output'
        } else if (structurallyValid >= minValidPerStrategy) {
          status = 'ok'
          lastError = undefined
          break
        } else {
          lastError = `only ${structurallyValid} structurally plausible candidates returned (need ${minValidPerStrategy})`
          status = 'partial'
        }
      }
      if (repair >= repairAttempts) break
      repair += 1
    }
    if (status === 'ok' && structurallyValid < minValidPerStrategy) status = 'partial'
    if (status === 'ok' && candidates.length === 0) status = 'invalid_output'
    const summary: StrategyRunSummary = {
      strategyId,
      status,
      attempts,
      promptId: prompt.id,
      promptVersion: prompt.version,
      promptHash: prompt.hash,
      ...(provider ? { provider } : {}),
      ...(model ? { model } : {}),
      rawCandidateCount: candidates.length,
      validCount: structurallyValid,
      ...(lastError ? { error: lastError } : {}),
      ...(usageList.length > 0 ? {
        usage: {
          inputTokens: usageList.some((u) => u.inputTokens === null) ? null : usageList.reduce((s, u) => s + (u.inputTokens ?? 0), 0),
          outputTokens: usageList.some((u) => u.outputTokens === null) ? null : usageList.reduce((s, u) => s + (u.outputTokens ?? 0), 0),
          totalTokens: usageList.some((u) => u.totalTokens === null) ? null : usageList.reduce((s, u) => s + (u.totalTokens ?? 0), 0),
          source: usageList.some((u) => u.source === 'unavailable') ? 'unavailable' : usageList.some((u) => u.source === 'estimated') && usageList.some((u) => u.source === 'provider') ? 'estimated' : usageList[0]?.source ?? 'unavailable',
          estimatedCostUsd: null,
        },
      } : {}),
    }
    outcomes.push({ strategyId, summary, candidates, ...(rawTexts.length > 0 ? { rawText: rawTexts.join('\n\n--- attempt ---\n\n') } : {}), prompt })
  }

  const allUsages = outcomes.flatMap((o) => (o.summary.usage ? [o.summary.usage] : []))
  const first = outcomes[0]
  const artifactBase: Omit<RawCandidateLog, 'artifactHash'> = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'RawCandidateLog',
    artifactId: newId('raw'),
    runId,
    contextHash,
    createdAt: nowIso(),
    provider: first?.summary.provider ?? client.provider,
    model: first?.summary.model ?? options.model,
    seed: client.capabilities.supportsSeed ? options.seed : null,
    strategies: outcomes.map((o) => ({
      summary: o.summary,
      ...(o.rawText !== undefined ? { rawText: o.rawText.slice(0, 200_000) } : {}),
      candidates: o.candidates,
    })),
    usage: allUsages,
  }
  const artifact: RawCandidateLog = { ...artifactBase, artifactHash: hashArtifact(artifactBase as unknown as Record<string, unknown>) }
  return { artifact, outcomes }
}

export { hashText, ValidationError }
