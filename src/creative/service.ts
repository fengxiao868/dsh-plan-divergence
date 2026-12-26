import fs from 'node:fs'
import path from 'node:path'
import { defaultBudgetPolicy, type BudgetPolicy, type BudgetTotals } from '../domain/contracts/budget.js'
import { sha256Hex } from '../domain/shared/canonical.js'
import { ConflictError, PlanDivergenceError, ProviderError, ValidationError } from '../domain/shared/errors.js'
import { newId, nowIso } from '../domain/shared/ids.js'
import { buildClient, parseModelJson, type ProviderSelector } from '../gateway/factory.js'
import type { LLMClient, LLMRequest } from '../gateway/types.js'
import { BudgetManager } from '../orchestration/budget.js'
import { atomicWriteFile, atomicWriteJson, ensureDir, resolveInsideRoot } from '../security/paths.js'
import { assertNoSecrets } from '../security/secrets.js'
import { assertTextWithinLimit, resolveResourceLimits } from '../security/limits.js'
import { CREATIVE_DIRECT_PROMPT, CREATIVE_PROMPTS, type CreativePromptTemplate } from './prompts.js'
import { runGameDesignReview, validateReviewCriteriaText, type GameDesignReviewResult } from './game-review.js'
import {
  checkCreativeEnvelope,
  CreativeDirectEnvelopeSchema,
  CreativeCritiqueEnvelopeSchema,
  CreativeFinalistEnvelopeSchema,
  CreativeHybridEnvelopeSchema,
  CreativeSeedEnvelopeSchema,
  type CreativeCritiqueEnvelope,
  type CreativeDirectEnvelope,
  type CreativeFinalistEnvelope,
  type CreativeHybridEnvelope,
  type CreativeSeedEnvelope,
} from './schemas.js'

export type CreativeMode = 'creative' | 'direct'
export type CreativeStageName = 'seed' | 'hybrid' | 'critique' | 'finalize' | 'direct'

export interface CreativeOptions {
  /** Creative brief in Markdown/plain text. Required. */
  briefMarkdown: string
  /** 'creative' (default) runs the four-stage protocol; 'direct' makes one strong single-shot call. */
  mode?: CreativeMode
  /** Optional user-provided private raw material (e.g. deleted sentences or unpolished notes). Kept local to the run directory. */
  material?: string
  name?: string
  /** Directory that contains run directories. Defaults to process.cwd(). Output cannot escape it. */
  runsRoot?: string
  /** Optional relative (or absolute inside runsRoot) output directory. Defaults to <runsRoot>/creative/<runId>. */
  outDir?: string
  provider?: ProviderSelector
  allowReal?: boolean
  model?: string
  baseUrl?: string
  seed?: number
  budgetPolicy?: BudgetPolicy
  /** Optional AI审核: after the proposals are generated, run two independent blind reviewer calls. */
  aiReview?: boolean
  /** Optional user-authored review criteria, one criterion per line (max 8); overrides the default rubric. */
  reviewCriteria?: string
  signal?: AbortSignal
  /** Test/embedding hook; when provided it is treated as host-authorized, same as ModelStageOptions.client. */
  client?: LLMClient
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
}

export interface CreativePromptRecord {
  id: string
  version: string
  hash: string
  task: string
  rawOutputHash: string
  attempts: number
  latencyMs: number | null
  model: string
}

export interface CreativeStageRecord {
  stage: CreativeStageName
  status: 'completed' | 'failed'
  prompt: CreativePromptRecord
  budgetAfter: BudgetTotals
  error?: string
}

export interface CreativeArtifacts {
  brief: 'brief.md'
  material?: 'material.private.md'
  seeds?: 'seeds.json'
  hybrids?: 'hybrids.json'
  critiques?: 'critiques.json'
  direct?: 'direct.json'
  finalists: 'finalists.json'
  summary: 'summary.md'
  manifest: 'manifest.json'
  review?: 'ai-review.json'
  reviewMarkdown?: 'ai-review.md'
}

export interface CreativeRunResult {
  mode: CreativeMode
  runId: string
  runDir: string
  name: string
  status: 'complete'
  createdAt: string
  completedAt: string
  provider: string
  model: string
  realCalls: boolean
  seed: number
  materialProvided: boolean
  budget: BudgetTotals
  defaultAnswer: CreativeSeedEnvelope['defaultAnswer']
  seeds: CreativeSeedEnvelope['seeds']
  hybrids: CreativeHybridEnvelope['hybrids']
  critiques: CreativeCritiqueEnvelope['reviews']
  finalists: CreativeFinalistEnvelope['finalists']
  prompts: Partial<Record<CreativeStageName, { id: string; version: string; hash: string }>>
  artifacts: CreativeArtifacts
  summaryMarkdown: string
  review?: GameDesignReviewResult
  reviewError?: { code: string; message: string }
}

interface CreativeManifest {
  schemaVersion: '1.0.0'
  kind: 'creative'
  mode: CreativeMode
  runId: string
  name: string
  status: 'running' | 'complete' | 'failed'
  createdAt: string
  updatedAt: string
  provider: string
  model: string
  realCalls: boolean
  seed: number
  materialProvided: boolean
  budget: { policy: BudgetPolicy; totals: BudgetTotals }
  prompts: Partial<Record<CreativeStageName, CreativePromptRecord>>
  stages: CreativeStageRecord[]
  artifacts: string[]
  review?: { enabled: boolean; status: 'complete' | 'failed'; reviewerCount?: number; requests?: number; topPick?: string; topPickTitle?: string }
  /** Cumulative requests spent on AI review across generation and later re-reviews of this run. */
  reviewRequestsCumulative?: number
  error?: { code: string; message: string }
  disclaimer: string
}

const PROTOCOL_NOTE = 'Creative Mode 是多轮盲评实验后沉淀的创意生成协议（靶心逃逸→五视角采种→跨视角强制杂交→现实摩擦/冷漠行动者审稿→单点修补成品）。它只生成创意提案与一周试点建议，不写正式计划、不构成执行授权，也不自动把任何外部事实或成本数字视为已核实。'
const DIRECT_NOTE = 'Direct Mode 是强单次直出基线：一次调用直接产出 2–3 条创意成品，不经过靶心逃逸、杂交和审稿。它只生成创意提案与一周试点建议，不写正式计划、不构成执行授权；实验显示它常与 Creative Mode 互补，但本轮不足以宣称任一模式稳定胜出。'

const CREATIVE_MANIFEST_FILE = 'manifest.json'

function firstHeading(markdown: string, fallback: string): string {
  const match = /^#\s+(.+)$/m.exec(markdown)
  const raw = match?.[1]?.trim() ?? ''
  return raw.length > 0 ? raw.slice(0, 120) : fallback
}

function asError(error: unknown): { code: string; message: string } {
  if (error instanceof PlanDivergenceError) return { code: error.code, message: error.message }
  return { code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : String(error) }
}

function modelLabel(client: LLMClient, model?: string): string {
  return model || (client.provider === 'mock' ? 'mock-deterministic-v1' : 'configured-model')
}

interface StageContext {
  runId: string
  client: LLMClient
  model: string
  seed: number
  budget: BudgetManager
  signal?: AbortSignal
  mockFields: { brief: string; material: string | null }
}

async function callStage<T>(
  stage: CreativeStageName,
  data: Record<string, unknown>,
  ctx: StageContext,
): Promise<{ value: T; record: CreativePromptRecord; budgetAfter: BudgetTotals }> {
  const template: CreativePromptTemplate = templateForStage(stage)
  const user = template.userTemplate.replace('{{DATA}}', JSON.stringify(data, null, 2))
  const request: LLMRequest = {
    requestId: newId('creq'),
    runId: ctx.runId,
    task: `creative:${stage}`,
    model: ctx.model,
    promptId: template.id,
    promptVersion: template.version,
    promptHash: template.hash,
    system: template.system,
    user,
    maxOutputTokens: ctx.budget.policy.maxOutputTokensPerRequest,
    timeoutMs: ctx.budget.policy.requestTimeoutMs,
    ...(stage === 'seed' ? { seed: ctx.seed } : {}),
    json: true,
    metadata: {
      kind: `creative_${stage}`,
      ...ctx.mockFields,
      ...data,
    },
  }
  const { response, attempts } = await ctx.budget.callModel(ctx.client, request, {
    ...(ctx.signal ? { signal: ctx.signal } : {}),
    maxRetries: ctx.budget.policy.maxRetries,
    timeoutMs: ctx.budget.policy.requestTimeoutMs,
  })
  if (response.status !== 'ok' || response.rawText === null) {
    throw new ProviderError('CREATIVE_MODEL_CALL_FAILED', `Creative Mode 阶段 ${stage} 模型调用失败：${response.error?.message ?? response.status}`, {
      stage,
      error: response.error ?? null,
      attempts,
    })
  }
  const rawText = response.rawText
  const parsed = parseModelJson(rawText, `creative ${stage} output`)
  if (!parsed.ok) {
    throw new ValidationError(`Creative Mode 阶段 ${stage} 输出不是合法 JSON：${parsed.error}`, { stage, rawOutputPreview: rawText.slice(0, 2000) }, 'CREATIVE_MODEL_OUTPUT_INVALID')
  }
  const problems = checkCreativeEnvelope(stage, parsed.value)
  if (problems.length > 0) {
    throw new ValidationError(`Creative Mode 阶段 ${stage} 输出未通过结构校验：${problems.slice(0, 6).join('；')}`, { stage, problems, rawOutputPreview: rawText.slice(0, 2000) }, 'CREATIVE_MODEL_OUTPUT_INVALID')
  }
  const record: CreativePromptRecord = {
    id: template.id,
    version: template.version,
    hash: template.hash,
    task: `creative:${stage}`,
    rawOutputHash: sha256Hex(rawText),
    attempts,
    latencyMs: typeof response.latencyMs === 'number' ? response.latencyMs : null,
    model: response.model || ctx.model,
  }
  return { value: parsed.value as T, record, budgetAfter: ctx.budget.snapshot() }
}

function templateForStage(stage: CreativeStageName): CreativePromptTemplate {
  if (stage === 'direct') return CREATIVE_DIRECT_PROMPT
  return CREATIVE_PROMPTS[stage]
}

function renderSummary(
  result: Pick<CreativeRunResult, 'runId' | 'name' | 'provider' | 'model' | 'realCalls' | 'createdAt' | 'materialProvided' | 'defaultAnswer' | 'finalists'> & { mode?: CreativeMode; review?: GameDesignReviewResult; reviewError?: { code: string; message: string } },
): string {
  const lines: string[] = []
  const mode: CreativeMode = result.mode ?? 'creative'
  lines.push(mode === 'direct' ? `# ${result.name} · Direct Mode（强单次直出）` : `# ${result.name} · Creative Mode`)
  lines.push('')
  lines.push(`- 运行：\`${result.runId}\`（${result.createdAt}）`)
  lines.push(`- 提供方/模型：${result.provider} / ${result.model}`)
  lines.push(`- 私有原料：${result.materialProvided ? '已使用（本地 material.private.md）' : '未提供'}`)
  if (!result.realCalls) {
    lines.push('- **注意：当前使用离线 Mock，以下内容仅用于验证流程与产物结构，不代表真实模型的创意水平。**')
  }
  lines.push(`- ${mode === 'direct' ? DIRECT_NOTE : PROTOCOL_NOTE}`)
  lines.push('')
  if (mode === 'creative') {
    lines.push('## 标准答案靶心（采种时明确要逃逸）')
    lines.push('')
    lines.push(result.defaultAnswer.summary)
    lines.push('')
    for (const a of result.defaultAnswer.loadBearingAssumptions) lines.push(`- 承重假设：${a}`)
    lines.push('')
  }
  lines.push(`## 最终创意成品（${result.finalists.length} 条）`)
  lines.push('')
  for (const f of result.finalists) {
    lines.push(`### ${f.id} · ${f.title}`)
    lines.push('')
    lines.push(`- **一句话命题**：${f.oneLine}`)
    lines.push(`- **完整机制**：${f.mechanism}`)
    lines.push(`- **关键新颖点**：${f.novelty}`)
    lines.push(`- **关键行动者为何为自己行动**：${f.keyActorSelfInterest}`)
    lines.push(`- **核心反馈环**：${f.feedbackLoop}`)
    lines.push(`- **一周内最小试点**：${f.oneWeekTest}`)
    lines.push(`- **失败判据**：${f.failureCriteria}`)
    lines.push(`- **最大风险**：${f.maxRisk}`)
    lines.push(`- **来源与审稿修补**：${f.sourceHybridId}；${f.critiqueApplied}`)
    lines.push('')
  }
  lines.push('---')
  lines.push('由人决定是否采用、修改或丢弃这些成品。它们不是执行授权；进入正式计划前仍需人类确认并走原有评审/合并/批准流程。')
  lines.push('')
  if (result.review) {
    lines.push('## AI 审核')
    lines.push('')
    lines.push(`- 已完成 2 位独立 AI 盲评（标准：${result.review.rubric.preset === 'custom' ? `用户自定义 ${result.review.rubric.criteria.length} 条` : `${result.review.rubric.criteria.length} 项默认量表`}），合议首选 ${result.review.topPick}《${result.review.topPickTitle}》。完整报告见 ai-review.md / ai-review.json。`)
    lines.push('')
  } else if (result.reviewError) {
    lines.push('## AI 审核')
    lines.push('')
    lines.push(`- 已尝试但未完成（${result.reviewError.code}：${result.reviewError.message}）；提案仍可用，可在结果页稍后为当前提案重试 AI 审核。`)
    lines.push('')
  }
  return lines.join('\n')
}

/**
 * Run the four-stage Creative Mode protocol and write artifacts under the
 * configured runs root. This service never touches any target plan and never
 * creates a PlanDelta/approval request.
 */
export async function runCreative(options: CreativeOptions): Promise<CreativeRunResult> {
  const briefMarkdown = options.briefMarkdown
  if (typeof briefMarkdown !== 'string' || briefMarkdown.trim() === '') {
    throw new ValidationError('Creative Mode 需要非空的 briefMarkdown', undefined, 'CREATIVE_BRIEF_REQUIRED')
  }
  const limits = resolveResourceLimits({})
  assertTextWithinLimit(briefMarkdown, 'creative brief', limits.maxBriefBytes, 'INPUT_TOO_LARGE')
  assertNoSecrets(briefMarkdown, 'creative brief')
  let material: string | null = null
  if (options.material !== undefined && options.material !== null) {
    if (typeof options.material !== 'string') throw new ValidationError('material must be a string', undefined, 'CREATIVE_MATERIAL_INVALID')
    if (options.material.trim().length > 0) {
      material = options.material
      assertTextWithinLimit(material, 'creative material', limits.maxBriefBytes, 'INPUT_TOO_LARGE')
      assertNoSecrets(material, 'creative material')
    }
  }
  const mode: CreativeMode = options.mode ?? 'creative'
  if (mode !== 'creative' && mode !== 'direct') {
    throw new ValidationError(`unknown creative mode: ${String(mode)}`, undefined, 'CREATIVE_MODE_INVALID')
  }
  if (options.aiReview === true && options.reviewCriteria && options.reviewCriteria.trim() !== '') {
    validateReviewCriteriaText(options.reviewCriteria)
  }

  const runsRoot = path.resolve(options.runsRoot ?? process.cwd())
  ensureDir(runsRoot)
  const runId = newId('creative')
  const createdAt = nowIso()
  const name = (options.name?.trim() || firstHeading(briefMarkdown, '创意简报')).slice(0, 120)

  let built: { client: LLMClient; providerName: string; model: string; real: boolean }
  if (options.client) {
    built = {
      client: options.client,
      providerName: options.client.provider,
      model: options.model ?? 'injected-model',
      real: options.client.provider !== 'mock',
    }
  } else {
    const provider = options.provider ?? 'mock'
    const clientBuilt = buildClient({
      provider,
      ...(options.allowReal === undefined ? {} : { allowReal: options.allowReal }),
      ...(options.model ? { model: options.model } : {}),
      ...(options.baseUrl ? { baseUrl: options.baseUrl } : {}),
      ...(options.env ? { env: options.env } : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    })
    built = { client: clientBuilt.client, providerName: clientBuilt.providerName, model: clientBuilt.model, real: clientBuilt.real }
  }
  const model = modelLabel(built.client, options.model ?? built.model)

  const outCandidate = options.outDir
    ? (path.isAbsolute(options.outDir) ? options.outDir : path.resolve(runsRoot, options.outDir))
    : path.resolve(runsRoot, 'creative', runId)
  const outDir = resolveInsideRoot(runsRoot, outCandidate, { label: 'creative output directory', createRoot: true })
  if (fs.existsSync(outDir) && fs.readdirSync(outDir).length > 0) {
    throw new ConflictError('CREATIVE_OUTPUT_EXISTS', `creative output directory is not empty: ${outDir}`)
  }
  ensureDir(outDir)

  const budget = new BudgetManager(options.budgetPolicy ?? defaultBudgetPolicy())
  const seed = options.seed ?? parseInt(sha256Hex(`${runId}:creative`).slice(0, 8), 16) % 0x7fffffff
  const manifestPath = path.join(outDir, CREATIVE_MANIFEST_FILE)
  const manifest: CreativeManifest = {
    schemaVersion: '1.0.0',
    kind: 'creative',
    mode,
    runId,
    name,
    status: 'running',
    createdAt,
    updatedAt: createdAt,
    provider: built.providerName,
    model,
    realCalls: built.real,
    seed,
    materialProvided: material !== null,
    budget: { policy: budget.policy, totals: budget.snapshot() },
    prompts: {},
    stages: [],
    artifacts: ['brief.md', ...(material !== null ? ['material.private.md'] : []), CREATIVE_MANIFEST_FILE],
    disclaimer: PROTOCOL_NOTE,
  }
  const saveManifest = (): void => {
    manifest.updatedAt = nowIso()
    manifest.budget.totals = budget.snapshot()
    atomicWriteJson(manifestPath, manifest)
  }
  const attachReview = async (result: CreativeRunResult, resultMode: CreativeMode, briefMarkdown: string): Promise<void> => {
    if (options.aiReview !== true) return
    const arm = resultMode === 'direct' ? 'direct' as const : 'creative' as const
    try {
      const review = await runGameDesignReview({
        runId: result.runId,
        name: result.name,
        briefMarkdown,
        candidates: result.finalists.map((finalist) => ({ arm, finalist })),
        outDir: result.runDir,
        reviewDomain: 'general',
        ...(options.reviewCriteria && options.reviewCriteria.trim() ? { customCriteria: options.reviewCriteria.trim() } : {}),
        ...(options.client
          ? { client: options.client, model: options.model ?? result.model }
          : {
              ...(options.provider !== undefined ? { provider: options.provider } : {}),
              ...(options.allowReal !== undefined ? { allowReal: options.allowReal } : {}),
              ...(options.model !== undefined ? { model: options.model } : {}),
              ...(options.baseUrl !== undefined ? { baseUrl: options.baseUrl } : {}),
              ...(options.env !== undefined ? { env: options.env } : {}),
              ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
            }),
        ...(options.seed !== undefined ? { seed: options.seed } : {}),
        ...(options.budgetPolicy !== undefined ? { budgetPolicy: options.budgetPolicy } : {}),
        ...(options.signal !== undefined ? { signal: options.signal } : {}),
      })
      result.review = review
      result.artifacts.review = 'ai-review.json'
      result.artifacts.reviewMarkdown = 'ai-review.md'
      manifest.review = { enabled: true, status: 'complete', reviewerCount: 2, requests: review.budget.requests, topPick: review.topPick, topPickTitle: review.topPickTitle }
      manifest.reviewRequestsCumulative = (typeof manifest.reviewRequestsCumulative === 'number' ? manifest.reviewRequestsCumulative : 0) + review.budget.requests
      if (!manifest.artifacts.includes('ai-review.json')) manifest.artifacts.push('ai-review.json', 'ai-review.md')
      saveManifest()
    } catch (error) {
      const err = error as { code?: unknown; message?: unknown }
      result.reviewError = { code: typeof err?.code === 'string' ? err.code : 'GAME_REVIEW_FAILED', message: typeof err?.message === 'string' ? err.message : String(error) }
      manifest.review = { enabled: true, status: 'failed' }
      saveManifest()
    }
  }

  atomicWriteFile(path.join(outDir, 'brief.md'), briefMarkdown)
  if (material !== null) atomicWriteFile(path.join(outDir, 'material.private.md'), material, 0o600)
  saveManifest()

  const ctx: StageContext = {
    runId,
    client: built.client,
    model,
    seed,
    budget,
    ...(options.signal ? { signal: options.signal } : {}),
    mockFields: { brief: briefMarkdown, material },
  }
  let currentStage: CreativeStageName = mode === 'direct' ? 'direct' : 'seed'
  try {
    if (mode === 'direct') {
      const directCall = await callStage<CreativeDirectEnvelope>('direct', { brief: briefMarkdown, material }, ctx)
      manifest.prompts.direct = directCall.record
      const directEnvelope = CreativeDirectEnvelopeSchema.parse(directCall.value)
      const finalists = directEnvelope.ideas.map((idea) => ({
        ...idea,
        sourceHybridId: 'direct',
        critiqueApplied: 'Direct Mode：强单次直出，未经过审稿或精修',
      }))
      atomicWriteJson(path.join(outDir, 'direct.json'), { ...directEnvelope, prompt: directCall.record })
      atomicWriteJson(path.join(outDir, 'finalists.json'), { finalists, prompt: directCall.record })
      manifest.stages.push({ stage: 'direct', status: 'completed', prompt: directCall.record, budgetAfter: directCall.budgetAfter })
      manifest.artifacts.push('direct.json', 'finalists.json')
      saveManifest()
      const completedAt = nowIso()
      const result: CreativeRunResult = {
        mode,
        runId,
        runDir: outDir,
        name,
        status: 'complete',
        createdAt,
        completedAt,
        provider: built.providerName,
        model,
        realCalls: built.real,
        seed,
        materialProvided: material !== null,
        budget: budget.snapshot(),
        defaultAnswer: { summary: '', loadBearingAssumptions: [] },
        seeds: [],
        hybrids: [],
        critiques: [],
        finalists,
        prompts: { direct: { id: directCall.record.id, version: directCall.record.version, hash: directCall.record.hash } },
        artifacts: {
          brief: 'brief.md',
          ...(material !== null ? { material: 'material.private.md' as const } : {}),
          direct: 'direct.json',
          finalists: 'finalists.json',
          summary: 'summary.md',
          manifest: 'manifest.json',
        },
        summaryMarkdown: '',
      }
      await attachReview(result, mode, briefMarkdown)
      result.summaryMarkdown = renderSummary(result)
      atomicWriteFile(path.join(outDir, 'summary.md'), result.summaryMarkdown)
      manifest.artifacts.push('summary.md')
      manifest.status = 'complete'
      saveManifest()
      return result
    }

    const seedData = { brief: briefMarkdown, material }
    const seedCall = await callStage<CreativeSeedEnvelope>('seed', seedData, ctx)
    manifest.prompts.seed = seedCall.record
    const seedEnvelope = CreativeSeedEnvelopeSchema.parse(seedCall.value)
    atomicWriteJson(path.join(outDir, 'seeds.json'), { ...seedEnvelope, prompt: seedCall.record })
    manifest.stages.push({ stage: 'seed', status: 'completed', prompt: seedCall.record, budgetAfter: seedCall.budgetAfter })
    manifest.artifacts.push('seeds.json')
    saveManifest()

    currentStage = 'hybrid'
    const hybridData = { brief: briefMarkdown, material, defaultAnswer: seedEnvelope.defaultAnswer, seeds: seedEnvelope.seeds }
    const hybridCall = await callStage<CreativeHybridEnvelope>('hybrid', hybridData, ctx)
    manifest.prompts.hybrid = hybridCall.record
    const hybridEnvelope = CreativeHybridEnvelopeSchema.parse(hybridCall.value)
    // Parent ids must refer to real seeds and come from different lenses.
    const lensById = new Map(seedEnvelope.seeds.map((s) => [s.id, s.lens]))
    for (const h of hybridEnvelope.hybrids) {
      for (const pid of h.parentIds) {
        if (!lensById.has(pid)) throw new ValidationError(`Creative Mode 阶段 hybrid 引用了不存在的种子 ${pid}`, { hybridId: h.id, parentIds: h.parentIds }, 'CREATIVE_MODEL_OUTPUT_INVALID')
      }
      if (lensById.get(h.parentIds[0]) === lensById.get(h.parentIds[1])) {
        throw new ValidationError(`Creative Mode 阶段 hybrid 必须跨视角配对（${h.id} 的两个亲本视角相同）`, { hybridId: h.id, parentIds: h.parentIds }, 'CREATIVE_MODEL_OUTPUT_INVALID')
      }
    }
    atomicWriteJson(path.join(outDir, 'hybrids.json'), { ...hybridEnvelope, prompt: hybridCall.record })
    manifest.stages.push({ stage: 'hybrid', status: 'completed', prompt: hybridCall.record, budgetAfter: hybridCall.budgetAfter })
    manifest.artifacts.push('hybrids.json')
    saveManifest()

    currentStage = 'critique'
    const critiqueData = { brief: briefMarkdown, material, hybrids: hybridEnvelope.hybrids }
    const critiqueCall = await callStage<CreativeCritiqueEnvelope>('critique', critiqueData, ctx)
    manifest.prompts.critique = critiqueCall.record
    const critiqueEnvelope = CreativeCritiqueEnvelopeSchema.parse(critiqueCall.value)
    const hybridIds = new Set(hybridEnvelope.hybrids.map((h) => h.id))
    const missing = hybridEnvelope.hybrids.filter((h) => !critiqueEnvelope.reviews.some((r) => r.hybridId === h.id)).map((h) => h.id)
    const extra = critiqueEnvelope.reviews.filter((r) => !hybridIds.has(r.hybridId)).map((r) => r.hybridId)
    if (missing.length > 0 || extra.length > 0) {
      throw new ValidationError('Creative Mode 阶段 critique 必须逐一覆盖所有杂交方向', { missing, extra }, 'CREATIVE_MODEL_OUTPUT_INVALID')
    }
    atomicWriteJson(path.join(outDir, 'critiques.json'), { ...critiqueEnvelope, prompt: critiqueCall.record })
    manifest.stages.push({ stage: 'critique', status: 'completed', prompt: critiqueCall.record, budgetAfter: critiqueCall.budgetAfter })
    manifest.artifacts.push('critiques.json')
    saveManifest()

    currentStage = 'finalize'
    const finalizeData = { brief: briefMarkdown, material, hybrids: hybridEnvelope.hybrids, reviews: critiqueEnvelope.reviews }
    const finalizeCall = await callStage<CreativeFinalistEnvelope>('finalize', finalizeData, ctx)
    manifest.prompts.finalize = finalizeCall.record
    const finalistEnvelope = CreativeFinalistEnvelopeSchema.parse(finalizeCall.value)
    for (const f of finalistEnvelope.finalists) {
      if (!hybridIds.has(f.sourceHybridId)) throw new ValidationError(`Creative Mode 阶段 finalize 引用了不存在的杂交方向 ${f.sourceHybridId}`, { finalistId: f.id }, 'CREATIVE_MODEL_OUTPUT_INVALID')
    }
    atomicWriteJson(path.join(outDir, 'finalists.json'), { ...finalistEnvelope, prompt: finalizeCall.record })
    manifest.stages.push({ stage: 'finalize', status: 'completed', prompt: finalizeCall.record, budgetAfter: finalizeCall.budgetAfter })
    manifest.artifacts.push('finalists.json')
    saveManifest()

    const completedAt = nowIso()
    const result: CreativeRunResult = {
      mode,
      runId,
      runDir: outDir,
      name,
      status: 'complete',
      createdAt,
      completedAt,
      provider: built.providerName,
      model,
      realCalls: built.real,
      seed,
      materialProvided: material !== null,
      budget: budget.snapshot(),
      defaultAnswer: seedEnvelope.defaultAnswer,
      seeds: seedEnvelope.seeds,
      hybrids: hybridEnvelope.hybrids,
      critiques: critiqueEnvelope.reviews,
      finalists: finalistEnvelope.finalists,
      prompts: {
        seed: { id: seedCall.record.id, version: seedCall.record.version, hash: seedCall.record.hash },
        hybrid: { id: hybridCall.record.id, version: hybridCall.record.version, hash: hybridCall.record.hash },
        critique: { id: critiqueCall.record.id, version: critiqueCall.record.version, hash: critiqueCall.record.hash },
        finalize: { id: finalizeCall.record.id, version: finalizeCall.record.version, hash: finalizeCall.record.hash },
      },
      artifacts: {
        brief: 'brief.md',
        ...(material !== null ? { material: 'material.private.md' as const } : {}),
        seeds: 'seeds.json',
        hybrids: 'hybrids.json',
        critiques: 'critiques.json',
        finalists: 'finalists.json',
        summary: 'summary.md',
        manifest: 'manifest.json',
      },
      summaryMarkdown: '',
    }
    await attachReview(result, mode, briefMarkdown)
    result.summaryMarkdown = renderSummary(result)
    atomicWriteFile(path.join(outDir, 'summary.md'), result.summaryMarkdown)
    manifest.artifacts.push('summary.md')
    manifest.status = 'complete'
    saveManifest()
    return result
  } catch (error) {
    manifest.status = 'failed'
    manifest.error = asError(error)
    manifest.stages.push({
      stage: currentStage,
      status: 'failed',
      prompt: (() => {
        const template = templateForStage(currentStage)
        return { id: template.id, version: template.version, hash: template.hash, task: `creative:${currentStage}`, rawOutputHash: '', attempts: 0, latencyMs: null, model }
      })(),
      budgetAfter: budget.snapshot(),
      error: manifest.error.message,
    })
    try { saveManifest() } catch { /* preserve the original error */ }
    throw error
  }
}

export interface CreativeReviewExistingOptions {
  /** Existing standalone creative/direct run directory containing manifest.json, brief.md and finalists.json. */
  runDir: string
  /** Optional user-authored review criteria, one criterion per line (max 8); overrides the default generic rubric. */
  reviewCriteria?: string
  provider?: ProviderSelector
  allowReal?: boolean
  model?: string
  baseUrl?: string
  seed?: number
  budgetPolicy?: BudgetPolicy
  signal?: AbortSignal
  client?: LLMClient
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
}

export interface CreativeReviewExistingResult {
  runId: string
  runDir: string
  name: string
  mode: CreativeMode
  realCalls: boolean
  totalRequests: number
  review: GameDesignReviewResult
  artifacts: CreativeArtifacts
}

/**
 * Optional AI审核 against an already-generated standalone Creative/Direct run:
 * only the two blind reviewer calls run; proposals are reused as-is.
 */
export async function runCreativeReviewForExistingRun(options: CreativeReviewExistingOptions): Promise<CreativeReviewExistingResult> {
  if (options.reviewCriteria && options.reviewCriteria.trim() !== '') validateReviewCriteriaText(options.reviewCriteria)
  const runDir = path.resolve(options.runDir)
  const artifactPath = (file: string) => resolveInsideRoot(runDir, file, { createRoot: false })
  const manifestPath = artifactPath('manifest.json')
  let manifest: CreativeManifest
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as CreativeManifest
  } catch {
    throw new ValidationError('无法读取已有创意运行的 manifest.json', undefined, 'CREATIVE_REVIEW_RUN_INVALID')
  }
  if (!manifest || manifest.kind !== 'creative' || manifest.status !== 'complete' || (manifest.mode !== 'creative' && manifest.mode !== 'direct')) {
    throw new ValidationError('该运行不是已完成的 Creative/Direct 运行，无法追加 AI 审核', { status: manifest?.status ?? null }, 'CREATIVE_REVIEW_RUN_NOT_READY')
  }
  const briefMarkdown = fs.readFileSync(artifactPath('brief.md'), 'utf8')
  let finalists: CreativeFinalistEnvelope['finalists']
  try {
    const parsed = CreativeFinalistEnvelopeSchema.safeParse(JSON.parse(fs.readFileSync(artifactPath('finalists.json'), 'utf8')))
    if (!parsed.success) throw new Error('invalid finalists')
    finalists = parsed.data.finalists
  } catch {
    throw new ValidationError('该运行缺少完整的 finalists.json，无法追加 AI 审核', undefined, 'CREATIVE_REVIEW_RUN_INVALID')
  }
  const arm = manifest.mode === 'direct' ? 'direct' as const : 'creative' as const
  const review = await runGameDesignReview({
    runId: manifest.runId,
    name: manifest.name,
    briefMarkdown,
    candidates: finalists.map((finalist) => ({ arm, finalist })),
    outDir: runDir,
    reviewDomain: 'general',
    ...(options.reviewCriteria && options.reviewCriteria.trim() ? { customCriteria: options.reviewCriteria.trim() } : {}),
    ...(options.provider !== undefined ? { provider: options.provider } : {}),
    ...(options.allowReal !== undefined ? { allowReal: options.allowReal } : {}),
    ...(options.model !== undefined ? { model: options.model } : {}),
    ...(options.baseUrl !== undefined ? { baseUrl: options.baseUrl } : {}),
    ...(options.seed !== undefined ? { seed: options.seed } : {}),
    ...(options.budgetPolicy !== undefined ? { budgetPolicy: options.budgetPolicy } : {}),
    ...(options.signal !== undefined ? { signal: options.signal } : {}),
    ...(options.client !== undefined ? { client: options.client } : {}),
    ...(options.env !== undefined ? { env: options.env } : {}),
    ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
  })
  const previousReviewRequests = typeof manifest.reviewRequestsCumulative === 'number'
    ? manifest.reviewRequestsCumulative
    : (manifest.review?.status === 'complete' && typeof manifest.review.requests === 'number' ? manifest.review.requests : 0)
  const reviewRequestsCumulative = previousReviewRequests + review.budget.requests
  manifest.reviewRequestsCumulative = reviewRequestsCumulative
  const totalRequests = manifest.budget.totals.requests + reviewRequestsCumulative
  manifest.review = { enabled: true, status: 'complete', reviewerCount: 2, requests: review.budget.requests, topPick: review.topPick, topPickTitle: review.topPickTitle }
  for (const artifact of ['ai-review.json', 'ai-review.md']) if (!manifest.artifacts.includes(artifact)) manifest.artifacts.push(artifact)
  manifest.updatedAt = nowIso()
  atomicWriteJson(manifestPath, manifest)
  const summaryPath = artifactPath('summary.md')
  if (fs.existsSync(summaryPath)) {
    let summary = fs.readFileSync(summaryPath, 'utf8')
    const marker = '\n## AI 审核\n'
    const idx = summary.indexOf(marker)
    if (idx >= 0) summary = summary.slice(0, idx)
    summary = `${summary.trimEnd()}\n\n## AI 审核\n\n- 已完成 2 位独立 AI 盲评（标准：${review.rubric.preset === 'custom' ? `用户自定义 ${review.rubric.criteria.length} 条` : `${review.rubric.criteria.length} 项默认量表`}），合议首选 ${review.topPick}《${review.topPickTitle}》（${review.budget.requests} 次调用）。完整报告见 ai-review.md / ai-review.json。\n`
    atomicWriteFile(summaryPath, summary)
  }
  const artifacts: CreativeArtifacts = {
    brief: 'brief.md',
    ...(manifest.mode === 'direct' ? { direct: 'direct.json' as const } : { seeds: 'seeds.json' as const, hybrids: 'hybrids.json' as const, critiques: 'critiques.json' as const }),
    finalists: 'finalists.json',
    summary: 'summary.md',
    manifest: 'manifest.json',
    review: 'ai-review.json',
    reviewMarkdown: 'ai-review.md',
  }
  if (fs.existsSync(artifactPath('material.private.md'))) artifacts.material = 'material.private.md'
  return { runId: manifest.runId, runDir, name: manifest.name, mode: manifest.mode, realCalls: Boolean(manifest.realCalls || review.realCalls), totalRequests, review, artifacts }
}
