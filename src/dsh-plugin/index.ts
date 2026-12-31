/**
 * DeepSeek Harness (DSH) host plugin entry for PlanDivergence 规划发散引擎.
 *
 * Trust boundary: this plugin exposes only tool actions that prepare context,
 * run divergence/review, generate a proposed plan + diff for human-selected
 * candidates, relay human-recorded feedback, and read status. It never exposes
 * context confirmation, formal-plan apply, or the trusted-apply package. The
 * default provider is the offline deterministic Mock.
 */
import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { defaultBudgetPolicy, type BudgetPolicy } from '../domain/contracts/budget.js'
import { ValidationError, PlanDivergenceError } from '../domain/shared/errors.js'
import { readJsonFile, resolveInsideRoot } from '../security/paths.js'
import {
  createRunContext,
  exploreRun,
  reviewRun,
  mergeRun,
  recordFeedbackRun,
  getRunStatus,
} from '../orchestration/pipeline.js'
import type { ProviderSelector } from '../gateway/factory.js'
import type { LLMClient } from '../gateway/types.js'
import { runCreative, runCreativeReviewForExistingRun, type CreativeRunResult } from '../creative/service.js'
import { validateReviewCriteriaText, type GameDesignReviewResult } from '../creative/game-review.js'
import { runGameDesign, runGameDesignReviewForExistingRun, type GameDesignRunResult } from '../creative/game.js'
import {
  createDshClient,
  resolveDshHostOrThrow,
  resolveDshSelection,
  type DshBridgeTracer,
} from './dsh-bridge.js'

export const name = 'plan-divergence'
export const inject = ['tools', 'workingDirectory'] as const

export interface PlanDivergencePluginConfig {
  provider?: 'mock' | 'dsh' | 'configured' | 'openai-compatible' | 'anthropic'
  /** Must be explicitly enabled by the human in cordis.patch.yml before any real remote call can be made. */
  allowRealProviders?: boolean
  /** Relative to the session working directory; must stay inside it. */
  runsDir?: string
  model?: string
  baseUrl?: string
  maxRequests?: number
  maxOutputTokensPerRequest?: number
  maxTotalTokens?: number
  maxEstimatedCostUsd?: number | null
  maxConcurrency?: number
  requestTimeoutMs?: number
  maxRetries?: number
}

interface MinimalToolContext {
  tools: { register(tool: unknown): () => void }
  effect(execute: () => (() => void) | void): () => void
  workingDirectory: { ensure(agent: unknown, signal?: AbortSignal): Promise<string> }
  inject?(deps: string[], callback: (host: MinimalInjectedHost) => void): unknown
  get?(name: string): unknown
  llm?: unknown
  agentDefaultModel?: unknown
  logger?: { warn?: (message: string) => void }
}

type WorkspaceSource = string | (() => readonly { path: string }[])

/** DSH 0.4 workspace records carry an environment id; older versions carried `path` directly. */
interface RegisteredWorkspaceLike {
  path?: unknown
  id?: unknown
  defaultEnvironmentId?: unknown
}

interface MinimalInjectedHost {
  workspaceRegistry: {
    list(): readonly RegisteredWorkspaceLike[]
    environments?: { mainDirectory(id: unknown): string }
  }
  connection?: {
    fetch?: {
      register(route: { path: string; methods: string[]; requestBody: 'buffered' | 'streaming'; fetch: (request: Request) => Promise<Response> }): () => unknown
    }
  }
  effect?(execute: () => (() => void) | void): () => void
  logger?: { warn?: (message: string) => void }
}

interface MinimalToolRunContext {
  agent?: unknown
  signal: AbortSignal
}

const PROVIDERS = ['mock', 'dsh', 'configured', 'openai-compatible', 'anthropic'] as const

function resolveConfig(raw: PlanDivergencePluginConfig | undefined): Required<Pick<PlanDivergencePluginConfig, 'provider' | 'allowRealProviders' | 'runsDir'>> & PlanDivergencePluginConfig & { budgetPolicy: BudgetPolicy } {
  const config = raw ?? {}
  const provider = config.provider ?? 'mock'
  if (!PROVIDERS.includes(provider)) throw new Error(`plan-divergence: unsupported provider "${String(provider)}"`)
  const allowRealProviders = config.allowRealProviders === true
  const runsDir = config.runsDir ?? '.plan-divergence/runs'
  if (typeof runsDir !== 'string' || runsDir.trim() === '' || path.isAbsolute(runsDir) || runsDir.split(/[\\/]/).includes('..')) {
    throw new Error('plan-divergence: runsDir must be a relative path inside the session working directory')
  }
  const policy: BudgetPolicy = { ...defaultBudgetPolicy() }
  for (const key of ['maxRequests', 'maxOutputTokensPerRequest', 'maxTotalTokens', 'maxConcurrency', 'requestTimeoutMs', 'maxRetries'] as const) {
    const value = config[key]
    if (value === undefined) continue
    if (typeof value !== 'number' || !Number.isInteger(value) || value < (key === 'maxRetries' ? 0 : 1)) throw new Error(`plan-divergence: config.${key} must be a valid integer`)
    ;(policy as unknown as Record<string, number>)[key] = value
  }
  if (config.maxEstimatedCostUsd !== undefined) {
    if (config.maxEstimatedCostUsd !== null && (typeof config.maxEstimatedCostUsd !== 'number' || config.maxEstimatedCostUsd <= 0)) throw new Error('plan-divergence: config.maxEstimatedCostUsd must be a positive number or null')
    policy.maxEstimatedCostUsd = config.maxEstimatedCostUsd
  }
  return { ...config, provider, allowRealProviders, runsDir, budgetPolicy: policy }
}

const RUN_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/

const EvidenceRefInputSchema = z.object({
  evidenceId: z.string().optional(),
  source: z.string().min(1),
  summary: z.string().optional(),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
})

const FeedbackArgSchema = z.object({
  candidateId: z.string().min(1),
  assumptionId: z.string().nullable().optional(),
  reviewId: z.string().nullable().optional(),
  verificationAction: z.string().min(1),
  actualResult: z.string().min(1),
  status: z.enum(['pending', 'supported', 'refuted', 'inconclusive']),
  evidenceRefs: z.array(EvidenceRefInputSchema).min(1),
  recordedBy: z.string().min(1),
  confirmationStatement: z.string().optional(),
})

const ToolArgsSchema = z.object({
  action: z.enum(['context', 'explore', 'review', 'creative', 'delta', 'feedback', 'status', 'results']),
  brief: z.string().optional(),
  planText: z.string().optional(),
  name: z.string().optional(),
  material: z.string().optional(),
  mode: z.enum(['creative', 'direct', 'game']).optional(),
  aiReview: z.boolean().optional(),
  reviewCriteria: z.string().optional(),
  runId: z.string().optional(),
  select: z.array(z.string()).optional(),
  provider: z.enum(['mock', 'dsh', 'configured', 'openai-compatible', 'anthropic']).optional(),
  model: z.string().optional(),
  baseUrl: z.never().optional(),
  withFeedback: z.boolean().optional(),
  fullReview: z.boolean().optional(),
  force: z.boolean().optional(),
  seed: z.number().optional(),
  feedback: FeedbackArgSchema.optional(),
  kind: z.enum(['candidates', 'reviews', 'selection', 'delta', 'diff', 'context', 'all']).optional(),
})

type ToolArgs = z.infer<typeof ToolArgsSchema>
type ToolResultValue = { ok: boolean; status: string; summary: string; runId?: string; data?: unknown }

const PARAMETERS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    action: { type: 'string', enum: ['context', 'explore', 'review', 'creative', 'delta', 'feedback', 'status', 'results'], description: 'context 创建运行与待人工确认的上下文；explore 运行三路发散与归一化；review 独立评审并生成 0–3 条推荐；creative 运行 Creative Mode 创意协议（靶心逃逸采种→强制杂交→现实审稿→成品），只生成提案不改计划；delta 只为人类选定的候选生成建议计划与 Diff；feedback 记录人工提供的验证结果；status 查看阶段与完整性；results 读取产物。' },
    brief: { type: 'string', description: 'action=context：结构化项目简报 Markdown（含摘要/事实/硬约束/软约束/假设/未知项，格式见插件说明）；action=creative：创意简报全文。' },
    planText: { type: 'string', description: 'action=context：当前计划的完整 Markdown 文本，将原样保留为推荐计划前缀。' },
    name: { type: 'string', description: 'action=context/creative：可选的运行名称。' },
    material: { type: 'string', description: 'action=creative：可选的私有原料（如自己删掉的句子、未润色草稿）；只写入本次创意运行目录并随简报发送给所选模型。' },
    mode: { type: 'string', enum: ['creative', 'direct', 'game'], description: 'action=creative：creative（默认）跑四阶段 Creative Mode；direct 强单次直出 2–4 条成品（不经过审稿/精修）；game 游戏玩法设计双轨模式：同一简报同时跑 Direct（1 次调用）与 Creative（4 阶段）并把两套玩法提案并列写入 game-proposals.md 供人挑选。用来设计任何类型的方案（产品、营销、内容、课程、流程等）时用 creative 或 direct。' },
    aiReview: { type: 'boolean', description: 'action=creative 可选（creative/direct/game 均支持）：true 开启「AI审核」，由 2 位独立盲评 AI 对匿名后的全部提案按评分标准打分并给出排序（额外 2 次模型调用）；默认 false 不审核。' },
    reviewCriteria: { type: 'string', description: 'action=creative 可选：用户自定义 AI 审核标准，每行一条（最多 8 条，每条 0–10 分；可写成「维度名：说明」）。留空使用默认量表：游戏模式为玩法五维，其他模式为通用设计五维。' },
    runId: { type: 'string', description: '运行 ID（context 之外的 action 必填）。' },
    select: { type: 'array', items: { type: 'string' }, description: 'action=delta：由人明确选定进入增量的候选 ID（1–3 个），例如 ["C01","C04"]。' },
    provider: { type: 'string', enum: ['mock', 'dsh', 'configured', 'openai-compatible', 'anthropic'], description: 'action=explore/review/creative：临时覆盖提供方。dsh 表示桥接 DSH 宿主当前模型（使用 DSH 已配置的提供方/凭据，由 ctx.llm 路由；无需插件另配密钥）；外部提供方仍需人工在插件配置 allowRealProviders=true 且提供凭据环境变量。默认使用插件配置。' },
    model: { type: 'string', description: '真实提供方模型 ID；默认取配置或环境变量。' },
    withFeedback: { type: 'boolean', description: 'action=review：带着已记录的人工反馈重新评审，生成新版本。' },
    fullReview: { type: 'boolean', description: 'action=review：与 withFeedback 同用时强制全量重审所有候选；默认仅重审有具体反馈的候选（受影响子集），其余评审沿用上一完整版本。' },
    force: { type: 'boolean', description: 'action=explore/review：强制重跑（会使下游评审/选择/增量失效）。' },
    seed: { type: 'number', description: '可选的随机种子（记录在产物中）。' },
    feedback: { type: 'object', additionalProperties: false, required: ['candidateId', 'verificationAction', 'actualResult', 'status', 'evidenceRefs', 'recordedBy'], properties: { candidateId: { type: 'string' }, assumptionId: { type: 'string' }, reviewId: { type: 'string' }, verificationAction: { type: 'string' }, actualResult: { type: 'string' }, status: { type: 'string', enum: ['pending', 'supported', 'refuted', 'inconclusive'] }, recordedBy: { type: 'string', description: '向助手报告该结果的人；只记录用户明确陈述的验证结果。' }, confirmationStatement: { type: 'string' }, evidenceRefs: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['source'], properties: { evidenceId: { type: 'string' }, source: { type: 'string' }, summary: { type: 'string' } } } } } },
    kind: { type: 'string', enum: ['candidates', 'reviews', 'selection', 'delta', 'diff', 'context', 'all'], description: 'action=results：读取哪类产物。' },
  },
  required: ['action'],
}

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  properties: {
    ok: { type: 'boolean' },
    status: { type: 'string' },
    summary: { type: 'string' },
    runId: { type: 'string' },
    data: {},
  },
  required: ['ok', 'status', 'summary'],
}

function clip(text: string, max = 900): string {
  return text.length > max ? `${text.slice(0, max)}…（已截断）` : text
}

function relDir(cwd: string, dir: string): string {
  return path.relative(cwd, dir).split(path.sep).join('/')
}

function errorResult(error: unknown): ToolResultValue {
  if (error instanceof PlanDivergenceError) {
    return { ok: false, status: 'error', summary: `${error.code}: ${error.message}`, data: { error: error.toJSON() } }
  }
  const message = error instanceof Error ? error.message : String(error)
  return { ok: false, status: 'error', summary: `PlanDivergence 内部错误：${clip(message)}`, data: { error: { code: 'INTERNAL_ERROR', message } } }
}

type PluginProvider = NonNullable<PlanDivergencePluginConfig['provider']>
type ResolvedPluginConfig = ReturnType<typeof resolveConfig>

interface ExecutionStartMeta {
  via: 'dsh' | 'mock' | 'external'
  provider: string
  model: string
  upstreamProvider?: string
  upstreamModel?: string
}

interface ExecutionPlan {
  client?: LLMClient
  model?: string
  provider: PluginProvider
  allowReal: boolean
  start: ExecutionStartMeta
}

/**
 * Resolve once per operation whether the request uses the DSH host bridge or
 * PlanDivergence's standalone providers. DSH routes are pinned to the selected
 * provider/model for the entire run so all stages see a coherent model.
 */
function resolveExecution(input: {
  config: ResolvedPluginConfig
  hostCtx?: unknown
  agent?: unknown
  provider: PluginProvider
  modelOverride?: string
  tracer?: DshBridgeTracer
}): ExecutionPlan {
  const { config, provider } = input
  if (provider === 'dsh') {
    const host = resolveDshHostOrThrow(input.hostCtx)
    const selection = resolveDshSelection(host, input.agent, input.modelOverride ?? config.model)
    const client = createDshClient(host, selection, {
      ...(input.tracer ? { tracer: input.tracer } : {}),
      ...(input.agent !== undefined ? { agent: input.agent } : {}),
      purpose: 'plan-divergence',
      maxRequestOutputTokens: config.budgetPolicy.maxOutputTokensPerRequest,
    })
    return {
      client,
      model: selection.model,
      provider,
      allowReal: true,
      start: { via: 'dsh', provider: 'dsh', model: selection.model, upstreamProvider: selection.provider, upstreamModel: selection.model },
    }
  }
  if (provider === 'mock') {
    const model = input.modelOverride ?? config.model ?? 'mock-deterministic-v1'
    return { provider, model, allowReal: false, start: { via: 'mock', provider: 'mock', model } }
  }
  const model = input.modelOverride ?? config.model ?? 'configured-model'
  return {
    provider,
    model,
    allowReal: config.allowRealProviders === true,
    start: { via: 'external', provider, model },
  }
}

function modelOptionsFor(execution: ExecutionPlan, config: ResolvedPluginConfig): {
  provider?: 'mock' | 'configured' | 'openai-compatible' | 'anthropic'
  allowReal?: boolean
  model?: string
  client?: LLMClient
  baseUrl?: string
} {
  if (execution.client) {
    return { client: execution.client, ...(execution.model ? { model: execution.model } : {}) }
  }
  return {
    provider: execution.provider as 'mock' | 'configured' | 'openai-compatible' | 'anthropic',
    allowReal: execution.allowReal,
    ...(execution.model ? { model: execution.model } : {}),
    ...(config.baseUrl ? { baseUrl: config.baseUrl } : {}),
  }
}

/** Encode an async operation as newline-delimited JSON events so the panel can show live model activity. */
function ndjsonResponse(
  run: (emit: (event: unknown) => void, signal: AbortSignal) => Promise<void>,
  requestSignal?: AbortSignal,
): Response {
  const encoder = new TextEncoder()
  const abort = new AbortController()
  const onAbort = (): void => { abort.abort(requestSignal?.reason ?? new Error('request aborted')) }
  if (requestSignal) {
    if (requestSignal.aborted) abort.abort(requestSignal.reason)
    else requestSignal.addEventListener('abort', onAbort, { once: true })
  }
  let streamController: ReadableStreamDefaultController<Uint8Array> | undefined
  let closed = false
  const cleanup = (): void => { requestSignal?.removeEventListener('abort', onAbort) }
  const emit = (event: unknown): void => {
    if (closed || !streamController) return
    try {
      streamController.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
    } catch {
      /* the client went away */
    }
  }
  const close = (): void => {
    if (closed) return
    closed = true
    cleanup()
    try { streamController?.close() } catch { /* already closed */ }
  }
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      streamController = controller
      void (async () => {
        try {
          await run(emit, abort.signal)
        } catch (error) {
          emit({ type: 'error', ...errorResult(error) })
        } finally {
          close()
        }
      })()
    },
    cancel() {
      closed = true
      cleanup()
      abort.abort()
    },
  })
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      'x-accel-buffering': 'no',
    },
  })
}

function gameDesignSummary(result: GameDesignRunResult, wsCwd: string): string {
  const reviewSummary = result.review
    ? `已开启 AI 审核（2 位独立 AI 盲评，合议首选 ${result.review.topPick}《${result.review.topPickTitle}》，${result.review.budget.requests} 次调用，报告见 ai-review.md）`
    : result.reviewError ? `AI 审核已尝试但未完成（${result.reviewError.code}: ${result.reviewError.message}），双轨提案仍已生成，可稍后为当前提案重试 AI 审核` : '未开启 AI 审核'
  return `游戏玩法设计双轨模式已生成 ${result.direct.finalists.length} 条 Direct 提案 + ${result.creative.finalists.length} 条 Creative 提案（共 ${result.totalRequests} 次模型调用，各阶段各自独立预算），产物在 ${relDir(wsCwd, result.runDir)}，并列报告为 game-proposals.md。${reviewSummary}。${result.realCalls ? '' : '（离线 Mock，仅验证流程，不代表真实创意或评审水平）'}它们只是未试玩的创意提案，未写入或修改任何计划；请把两套提案并排呈现给用户，由人挑选先做哪条灰盒验证。`
}

function gameDesignData(result: GameDesignRunResult, wsCwd: string): Record<string, unknown> {
  return {
    engine: 'game',
    mode: 'game',
    gameDesignId: result.runId,
    runDir: relDir(wsCwd, result.runDir),
    workspacePath: wsCwd,
    name: result.name,
    provider: result.provider,
    model: result.model,
    realCalls: result.realCalls,
    materialProvided: result.materialProvided,
    counts: {
      directFinalists: result.direct.finalists.length,
      creativeFinalists: result.creative.finalists.length,
      totalRequests: result.totalRequests,
      reviewers: result.review?.reviewerCount ?? 0,
      seeds: result.creative.seeds.length,
      hybrids: result.creative.hybrids.length,
      critiques: result.creative.critiques.length,
    },
    tracks: {
      direct: { runId: result.direct.runId, runDir: relDir(wsCwd, result.direct.runDir), finalists: result.direct.finalists, budget: result.direct.budget },
      creative: { runId: result.creative.runId, runDir: relDir(wsCwd, result.creative.runDir), finalists: result.creative.finalists, budget: result.creative.budget },
    },
    proposalsPath: relDir(wsCwd, path.join(result.runDir, 'game-proposals.md')),
    proposalsMarkdown: result.proposalsMarkdown,
    aiReview: result.review
      ? aiReviewData(result.review, wsCwd, result.runDir)
      : { enabled: false },
    ...(result.reviewError ? { reviewError: result.reviewError } : {}),
    artifacts: result.artifacts,
    nextHumanStep: result.review
      ? '由人通读 game-proposals.md 与 ai-review.md（或上面的两套 finalists / AI 审核摘要），挑 1–2 条做一周灰盒/纸面验证；AI 审核只是参考，不是人类试玩，双轨模式不修改计划、不构成执行授权。'
      : '由人通读 game-proposals.md 或上面的两套 finalists，挑 1–2 条做一周灰盒/纸面验证；双轨模式不自动判定哪条更好，不修改计划、不构成执行授权。',
  }
}

function aiReviewData(review: GameDesignReviewResult, wsCwd: string, runDir: string): Record<string, unknown> {
  return {
    enabled: true,
    domain: review.domain,
    rubric: review.rubric,
    totalMax: review.totalMax,
    topPick: review.topPick,
    topPickTitle: review.topPickTitle,
    ranking: review.ranking,
    aggregates: review.aggregates,
    reviewers: review.reviewers,
    blindMapping: review.blindMapping,
    reportPath: relDir(wsCwd, path.join(runDir, 'ai-review.md')),
    budget: review.budget,
    realCalls: review.realCalls,
    provider: review.provider,
    model: review.model,
  }
}

function creativeSummary(result: CreativeRunResult, wsCwd: string): string {
  const label = result.mode === 'direct' ? 'Direct Mode（强单次直出）' : 'Creative Mode（四阶段协议）'
  const reviewSummary = result.review
    ? `已开启 AI 审核（合议首选 ${result.review.topPick}《${result.review.topPickTitle}》，${result.review.budget.requests} 次调用，报告见 ai-review.md）`
    : result.reviewError ? 'AI 审核已尝试但未完成，提案仍保留，可稍后追加审核' : '未开启 AI 审核'
  return `${label}已生成 ${result.finalists.length} 条提案${result.mode === 'creative' ? `（${result.seeds.length} 颗种子 → ${result.hybrids.length} 个杂交方向 → ${result.critiques.length} 条审稿）` : ''}，产物在 ${relDir(wsCwd, result.runDir)}，报告为 summary.md。${reviewSummary}。${result.realCalls ? '' : '（离线 Mock，仅验证流程，不代表真实创意或评审水平）'}它们只是创意提案，未写入或修改任何计划；请呈现给用户，由人决定是否采用、修改或丢弃。`
}

function creativeData(result: CreativeRunResult, wsCwd: string): Record<string, unknown> {
  const totalRequests = result.budget.requests + (result.review?.budget.requests ?? 0)
  const review = result.review
  return {
    engine: 'creative',
    mode: result.mode,
    creativeId: result.runId,
    runId: result.runId,
    runDir: relDir(wsCwd, result.runDir),
    workspacePath: wsCwd,
    name: result.name,
    provider: review?.provider ?? result.provider,
    model: review?.model ?? result.model,
    realCalls: Boolean(result.realCalls || review?.realCalls),
    materialProvided: result.materialProvided,
    counts: { totalRequests, reviewers: review ? review.reviewerCount : 0, seeds: result.seeds.length, hybrids: result.hybrids.length, critiques: result.critiques.length, finalists: result.finalists.length },
    defaultAnswer: result.mode === 'creative' ? result.defaultAnswer : null,
    process: result.mode === 'creative' ? { seeds: result.seeds.length, hybrids: result.hybrids.length, critiques: result.critiques.length } : null,
    finalists: result.finalists,
    aiReview: review ? aiReviewData(review, wsCwd, result.runDir) : { enabled: false },
    ...(result.reviewError ? { reviewError: result.reviewError } : {}),
    proposalsPath: relDir(wsCwd, path.join(result.runDir, 'summary.md')),
    artifacts: result.artifacts,
    nextHumanStep: '由人阅读提案与参考性 AI 审核（如有），决定是否做一周小范围验证；不修改正式计划，不构成执行授权。',
  }
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function resolveWorkspaceDir(value: unknown, source: WorkspaceSource): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError('workspacePath 不能为空：请先在侧边栏选择工作区', undefined, 'GAME_HTTP_WORKSPACE_REQUIRED')
  }
  const allowed = typeof source === 'string' ? [{ path: source }] : source()
  if (!path.isAbsolute(value) || !allowed.some(item => item.path === value)) {
    throw new ValidationError('请重新选择已打开的工作区', undefined, 'GAME_HTTP_WORKSPACE_INVALID')
  }
  const candidate = path.resolve(value)
  let stat: fs.Stats
  try {
    if (path.relative(candidate, fs.realpathSync.native(candidate)) !== '') throw new Error('Workspace changed')
    stat = fs.statSync(candidate)
  } catch {
    throw new ValidationError('workspacePath 不存在或不可访问', { workspacePath: value }, 'GAME_HTTP_WORKSPACE_INVALID')
  }
  if (!stat.isDirectory()) throw new ValidationError('workspacePath 不是目录', { workspacePath: value }, 'GAME_HTTP_WORKSPACE_INVALID')
  return candidate
}

function assertReviewCriteriaLines(value: unknown): void {
  if (typeof value !== 'string') return
  validateReviewCriteriaText(value)
}

/** Exact POST route for the sidebar panel; only owner Peers reach connection.fetch routes. */
export function createGameDesignFetchHandler(rawConfig?: PlanDivergencePluginConfig, source: WorkspaceSource = process.cwd(), hostCtx?: unknown): (request: Request) => Promise<Response> {
  const config = resolveConfig(rawConfig)
  return async (request: Request): Promise<Response> => {
    try {
      if (request.method !== 'POST') {
        return jsonResponse(405, { ok: false, status: 'error', summary: '仅支持 POST 请求', data: { error: { code: 'GAME_HTTP_METHOD_NOT_ALLOWED' } } })
      }
      let body: unknown
      try {
        body = await request.json()
      } catch {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体不是合法 JSON', data: { error: { code: 'GAME_HTTP_BODY_INVALID' } } })
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体必须是 JSON 对象', data: { error: { code: 'GAME_HTTP_BODY_INVALID' } } })
      }
      const input = body as Record<string, unknown>
      if (typeof input.brief !== 'string' || input.brief.trim() === '') {
        throw new ValidationError('brief 不能为空', undefined, 'GAME_HTTP_BRIEF_REQUIRED')
      }
      const brief = input.brief
      if (input.aiReview !== undefined && typeof input.aiReview !== 'boolean') {
        throw new ValidationError('aiReview 必须是布尔值', undefined, 'GAME_HTTP_AI_REVIEW_INVALID')
      }
      if (input.aiReview === true) {
        if (input.reviewCriteria !== undefined && typeof input.reviewCriteria !== 'string') {
          throw new ValidationError('reviewCriteria 必须是字符串（每行一条审核标准）', undefined, 'GAME_HTTP_REVIEW_CRITERIA_INVALID')
        }
        assertReviewCriteriaLines(input.reviewCriteria)
      }
      if (input.name !== undefined && typeof input.name !== 'string') {
        throw new ValidationError('name 必须是字符串', undefined, 'GAME_HTTP_NAME_INVALID')
      }
      if (input.stream !== undefined && typeof input.stream !== 'boolean') {
        throw new ValidationError('stream 必须是布尔值', undefined, 'GAME_HTTP_STREAM_INVALID')
      }
      const wsCwd = resolveWorkspaceDir(input.workspacePath, source)
      const runsRoot = resolveInsideRoot(wsCwd, config.runsDir, { label: 'runsDir' })
      const streaming = input.stream === true
      const executeWith = async (execution: ExecutionPlan, signal?: AbortSignal) => {
        const result = await runGameDesign({
          briefMarkdown: brief,
          ...(typeof input.name === 'string' && input.name.trim() !== '' ? { name: input.name } : {}),
          ...(input.aiReview === true ? { aiReview: true } : {}),
          ...(typeof input.reviewCriteria === 'string' && input.reviewCriteria.trim() !== '' ? { reviewCriteria: input.reviewCriteria } : {}),
          runsRoot,
          ...modelOptionsFor(execution, config),
          budgetPolicy: config.budgetPolicy,
          ...(signal ? { signal } : {}),
        })
        return { ok: true, status: 'complete', runId: result.runId, summary: gameDesignSummary(result, wsCwd), data: gameDesignData(result, wsCwd) }
      }
      if (streaming) {
        return ndjsonResponse(async (emit, signal) => {
          const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider, tracer: (event) => emit(event) })
          emit({ type: 'start', ...execution.start })
          const payload = await executeWith(execution, signal)
          emit({ type: 'result', payload })
        }, request.signal)
      }
      const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider })
      const payload = await executeWith(execution, request.signal)
      return jsonResponse(200, payload)
    } catch (error) {
      const result = errorResult(error)
      const status = error instanceof PlanDivergenceError && !error.code.startsWith('INTERNAL') ? 400 : 500
      return jsonResponse(status, { ok: false, status: 'error', summary: result.summary, data: result.data })
    }
  }
}

/** Exact POST route: run optional AI审核 against an existing game-design run without regenerating proposals. */
export function createGameDesignReviewFetchHandler(rawConfig?: PlanDivergencePluginConfig, source: WorkspaceSource = process.cwd(), hostCtx?: unknown): (request: Request) => Promise<Response> {
  const config = resolveConfig(rawConfig)
  return async (request: Request): Promise<Response> => {
    try {
      if (request.method !== 'POST') {
        return jsonResponse(405, { ok: false, status: 'error', summary: '仅支持 POST 请求', data: { error: { code: 'GAME_HTTP_METHOD_NOT_ALLOWED' } } })
      }
      let body: unknown
      try {
        body = await request.json()
      } catch {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体不是合法 JSON', data: { error: { code: 'GAME_HTTP_BODY_INVALID' } } })
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体必须是 JSON 对象', data: { error: { code: 'GAME_HTTP_BODY_INVALID' } } })
      }
      const input = body as Record<string, unknown>
      if (typeof input.runId !== 'string' || !/^game_[0-9a-zA-Z]+$/.test(input.runId)) {
        throw new ValidationError('runId 无效：需要已有双轨游戏设计运行的 game_… 编号', { runId: input.runId ?? null }, 'GAME_HTTP_RUN_ID_INVALID')
      }
      if (input.reviewCriteria !== undefined && typeof input.reviewCriteria !== 'string') {
        throw new ValidationError('reviewCriteria 必须是字符串（每行一条审核标准）', undefined, 'GAME_HTTP_REVIEW_CRITERIA_INVALID')
      }
      assertReviewCriteriaLines(input.reviewCriteria)
      if (input.stream !== undefined && typeof input.stream !== 'boolean') {
        throw new ValidationError('stream 必须是布尔值', undefined, 'GAME_HTTP_STREAM_INVALID')
      }
      const wsCwd = resolveWorkspaceDir(input.workspacePath, source)
      const runsRoot = resolveInsideRoot(wsCwd, config.runsDir, { label: 'runsDir' })
      const runDir = resolveInsideRoot(runsRoot, path.join('game', input.runId), { label: 'runId' })
      if (!fs.existsSync(runDir)) throw new ValidationError('找不到对应的双轨游戏设计运行', { runId: input.runId }, 'GAME_HTTP_RUN_NOT_FOUND')
      const streaming = input.stream === true
      const executeWith = async (execution: ExecutionPlan, signal?: AbortSignal) => {
        const result = await runGameDesignReviewForExistingRun({
          runDir,
          ...modelOptionsFor(execution, config),
          budgetPolicy: config.budgetPolicy,
          ...(typeof input.reviewCriteria === 'string' && input.reviewCriteria.trim() !== '' ? { reviewCriteria: input.reviewCriteria } : {}),
          ...(signal ? { signal } : {}),
        })
        const review = result.review
        return {
          ok: true,
          status: 'complete',
          runId: result.runId,
          summary: `AI 审核完成（2 位独立 AI 盲评，合议首选 ${review.topPick}《${review.topPickTitle}》，${review.budget.requests} 次调用；未重新生成玩法提案）。${result.realCalls ? '' : '（离线 Mock，仅验证流程，不代表真实评审水平）'}报告写入 ${relDir(wsCwd, path.join(runDir, 'ai-review.md'))}。`,
          data: {
            gameDesignId: result.runId,
            runId: result.runId,
            runDir: relDir(wsCwd, runDir),
            workspacePath: wsCwd,
            name: result.name,
            provider: review.provider,
            model: review.model,
            realCalls: result.realCalls,
            counts: { totalRequests: result.totalRequests, reviewers: review.reviewerCount, reviewRequests: review.budget.requests },
            aiReview: aiReviewData(review, wsCwd, runDir),
            artifacts: result.artifacts,
          },
        }
      }
      if (streaming) {
        return ndjsonResponse(async (emit, signal) => {
          const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider, tracer: (event) => emit(event) })
          emit({ type: 'start', ...execution.start })
          const payload = await executeWith(execution, signal)
          emit({ type: 'result', payload })
        }, request.signal)
      }
      const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider })
      const payload = await executeWith(execution, request.signal)
      return jsonResponse(200, payload)
    } catch (error) {
      const result = errorResult(error)
      const status = error instanceof PlanDivergenceError && !error.code.startsWith('INTERNAL') ? 400 : 500
      return jsonResponse(status, { ok: false, status: 'error', summary: result.summary, data: result.data })
    }
  }
}

/** Exact POST route for non-game sidebar modes: Creative Mode (4 calls) or Direct Mode (1 call), optional AI review (+2). */
export function createCreativeFetchHandler(rawConfig?: PlanDivergencePluginConfig, source: WorkspaceSource = process.cwd(), hostCtx?: unknown): (request: Request) => Promise<Response> {
  const config = resolveConfig(rawConfig)
  return async (request: Request): Promise<Response> => {
    try {
      if (request.method !== 'POST') {
        return jsonResponse(405, { ok: false, status: 'error', summary: '仅支持 POST 请求', data: { error: { code: 'CREATIVE_HTTP_METHOD_NOT_ALLOWED' } } })
      }
      let body: unknown
      try {
        body = await request.json()
      } catch {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体不是合法 JSON', data: { error: { code: 'CREATIVE_HTTP_BODY_INVALID' } } })
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体必须是 JSON 对象', data: { error: { code: 'CREATIVE_HTTP_BODY_INVALID' } } })
      }
      const input = body as Record<string, unknown>
      if (typeof input.brief !== 'string' || input.brief.trim() === '') {
        throw new ValidationError('brief 不能为空', undefined, 'CREATIVE_HTTP_BRIEF_REQUIRED')
      }
      const brief = input.brief
      if (input.mode !== undefined && input.mode !== 'creative' && input.mode !== 'direct') {
        throw new ValidationError('mode 仅支持 creative 或 direct', { mode: input.mode }, 'CREATIVE_HTTP_MODE_INVALID')
      }
      if (input.aiReview !== undefined && typeof input.aiReview !== 'boolean') {
        throw new ValidationError('aiReview 必须是布尔值', undefined, 'CREATIVE_HTTP_AI_REVIEW_INVALID')
      }
      if (input.aiReview === true) {
        if (input.reviewCriteria !== undefined && typeof input.reviewCriteria !== 'string') {
          throw new ValidationError('reviewCriteria 必须是字符串（每行一条审核标准）', undefined, 'CREATIVE_HTTP_REVIEW_CRITERIA_INVALID')
        }
        assertReviewCriteriaLines(input.reviewCriteria)
      }
      if (input.name !== undefined && typeof input.name !== 'string') {
        throw new ValidationError('name 必须是字符串', undefined, 'CREATIVE_HTTP_NAME_INVALID')
      }
      if (input.stream !== undefined && typeof input.stream !== 'boolean') {
        throw new ValidationError('stream 必须是布尔值', undefined, 'CREATIVE_HTTP_STREAM_INVALID')
      }
      const wsCwd = resolveWorkspaceDir(input.workspacePath, source)
      const runsRoot = resolveInsideRoot(wsCwd, config.runsDir, { label: 'runsDir' })
      const streaming = input.stream === true
      const executeWith = async (execution: ExecutionPlan, signal?: AbortSignal) => {
        const result = await runCreative({
          briefMarkdown: brief,
          mode: input.mode === 'direct' ? 'direct' : 'creative',
          ...(typeof input.name === 'string' && input.name.trim() !== '' ? { name: input.name } : {}),
          runsRoot,
          ...modelOptionsFor(execution, config),
          budgetPolicy: config.budgetPolicy,
          ...(input.aiReview === true ? { aiReview: true } : {}),
          ...(typeof input.reviewCriteria === 'string' && input.reviewCriteria.trim() !== '' ? { reviewCriteria: input.reviewCriteria } : {}),
          ...(signal ? { signal } : {}),
        })
        return { ok: true, status: 'complete', runId: result.runId, summary: creativeSummary(result, wsCwd), data: creativeData(result, wsCwd) }
      }
      if (streaming) {
        return ndjsonResponse(async (emit, signal) => {
          const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider, tracer: (event) => emit(event) })
          emit({ type: 'start', ...execution.start })
          const payload = await executeWith(execution, signal)
          emit({ type: 'result', payload })
        }, request.signal)
      }
      const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider })
      const payload = await executeWith(execution, request.signal)
      return jsonResponse(200, payload)
    } catch (error) {
      const result = errorResult(error)
      const status = error instanceof PlanDivergenceError && !error.code.startsWith('INTERNAL') ? 400 : 500
      return jsonResponse(status, { ok: false, status: 'error', summary: result.summary, data: result.data })
    }
  }
}

/** Exact POST route: run optional AI审核 against an existing standalone Creative/Direct run without regenerating proposals. */
export function createCreativeReviewFetchHandler(rawConfig?: PlanDivergencePluginConfig, source: WorkspaceSource = process.cwd(), hostCtx?: unknown): (request: Request) => Promise<Response> {
  const config = resolveConfig(rawConfig)
  return async (request: Request): Promise<Response> => {
    try {
      if (request.method !== 'POST') {
        return jsonResponse(405, { ok: false, status: 'error', summary: '仅支持 POST 请求', data: { error: { code: 'CREATIVE_HTTP_METHOD_NOT_ALLOWED' } } })
      }
      let body: unknown
      try {
        body = await request.json()
      } catch {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体不是合法 JSON', data: { error: { code: 'CREATIVE_HTTP_BODY_INVALID' } } })
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse(400, { ok: false, status: 'error', summary: '请求体必须是 JSON 对象', data: { error: { code: 'CREATIVE_HTTP_BODY_INVALID' } } })
      }
      const input = body as Record<string, unknown>
      if (typeof input.runId !== 'string' || !/^creative_[0-9a-zA-Z]+$/.test(input.runId)) {
        throw new ValidationError('runId 无效：需要已有 Creative/Direct 运行的 creative_… 编号', { runId: input.runId ?? null }, 'CREATIVE_HTTP_RUN_ID_INVALID')
      }
      if (input.reviewCriteria !== undefined && typeof input.reviewCriteria !== 'string') {
        throw new ValidationError('reviewCriteria 必须是字符串（每行一条审核标准）', undefined, 'CREATIVE_HTTP_REVIEW_CRITERIA_INVALID')
      }
      assertReviewCriteriaLines(input.reviewCriteria)
      if (input.stream !== undefined && typeof input.stream !== 'boolean') {
        throw new ValidationError('stream 必须是布尔值', undefined, 'CREATIVE_HTTP_STREAM_INVALID')
      }
      const wsCwd = resolveWorkspaceDir(input.workspacePath, source)
      const runsRoot = resolveInsideRoot(wsCwd, config.runsDir, { label: 'runsDir' })
      const runDir = resolveInsideRoot(runsRoot, path.join('creative', input.runId), { label: 'runId' })
      if (!fs.existsSync(runDir)) throw new ValidationError('找不到对应的 Creative/Direct 运行', { runId: input.runId }, 'CREATIVE_HTTP_RUN_NOT_FOUND')
      const streaming = input.stream === true
      const executeWith = async (execution: ExecutionPlan, signal?: AbortSignal) => {
        const result = await runCreativeReviewForExistingRun({
          runDir,
          ...modelOptionsFor(execution, config),
          budgetPolicy: config.budgetPolicy,
          ...(typeof input.reviewCriteria === 'string' && input.reviewCriteria.trim() !== '' ? { reviewCriteria: input.reviewCriteria } : {}),
          ...(signal ? { signal } : {}),
        })
        const review = result.review
        return {
          ok: true,
          status: 'complete',
          runId: result.runId,
          summary: `AI 审核完成（2 位独立 AI 盲评，合议首选 ${review.topPick}《${review.topPickTitle}》，${review.budget.requests} 次调用；未重新生成提案）。${result.realCalls ? '' : '（离线 Mock，仅验证流程，不代表真实评审水平）'}报告写入 ${relDir(wsCwd, path.join(runDir, 'ai-review.md'))}。`,
          data: {
            engine: 'creative',
            runId: result.runId,
            runDir: relDir(wsCwd, runDir),
            workspacePath: wsCwd,
            name: result.name,
            provider: review.provider,
            model: review.model,
            realCalls: result.realCalls,
            counts: { totalRequests: result.totalRequests, reviewers: review.reviewerCount, reviewRequests: review.budget.requests },
            aiReview: aiReviewData(review, wsCwd, runDir),
            artifacts: result.artifacts,
          },
        }
      }
      if (streaming) {
        return ndjsonResponse(async (emit, signal) => {
          const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider, tracer: (event) => emit(event) })
          emit({ type: 'start', ...execution.start })
          const payload = await executeWith(execution, signal)
          emit({ type: 'result', payload })
        }, request.signal)
      }
      const execution = resolveExecution({ config, ...(hostCtx !== undefined ? { hostCtx } : {}), provider: config.provider })
      const payload = await executeWith(execution, request.signal)
      return jsonResponse(200, payload)
    } catch (error) {
      const result = errorResult(error)
      const status = error instanceof PlanDivergenceError && !error.code.startsWith('INTERNAL') ? 400 : 500
      return jsonResponse(status, { ok: false, status: 'error', summary: result.summary, data: result.data })
    }
  }
}

function installGameDesignRoute(ctx: MinimalToolContext, rawConfig?: PlanDivergencePluginConfig): void {
  if (typeof ctx.inject !== 'function') return
  ctx.inject(['connection', 'workspaceRegistry'], (host) => {
    const workspaces = (): readonly { path: string }[] => {
      const registry = host.workspaceRegistry
      const result: { path: string }[] = []
      for (const item of registry.list()) {
        if (item && typeof item.path === 'string' && item.path !== '') {
          result.push({ path: item.path })
          continue
        }
        const environmentId = item && typeof item.defaultEnvironmentId === 'string'
          ? item.defaultEnvironmentId
          : (item && typeof item.id === 'string' ? item.id : null)
        if (environmentId === null) continue
        const environments = registry.environments
        if (!environments || typeof environments.mainDirectory !== 'function') continue
        try {
          const dir = environments.mainDirectory(environmentId)
          if (typeof dir === 'string' && dir !== '') result.push({ path: dir })
        } catch {
          // A workspace whose environment cannot be resolved is treated as unavailable.
        }
      }
      return result
    }
    const registry = host.connection?.fetch
    if (!registry || typeof registry.register !== 'function') return
    const setup = (): (() => void) => {
      const disposeGeneration = registry.register({
        path: '/api/plan-divergence/game',
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: createGameDesignFetchHandler(rawConfig, workspaces, ctx),
      })
      const disposeReview = registry.register({
        path: '/api/plan-divergence/game/review',
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: createGameDesignReviewFetchHandler(rawConfig, workspaces, ctx),
      })
      const disposeCreative = registry.register({
        path: '/api/plan-divergence/creative',
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: createCreativeFetchHandler(rawConfig, workspaces, ctx),
      })
      const disposeCreativeReview = registry.register({
        path: '/api/plan-divergence/creative/review',
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: createCreativeReviewFetchHandler(rawConfig, workspaces, ctx),
      })
      const disposers = [disposeGeneration, disposeReview, disposeCreative, disposeCreativeReview]
      return () => {
        for (const dispose of disposers) {
          try {
            const result = dispose()
            if (result && typeof (result as Promise<unknown>).catch === 'function') (result as Promise<unknown>).catch(() => undefined)
          } catch { /* route already gone */ }
        }
      }
    }
    if (typeof host.effect === 'function') host.effect(setup)
    else setup()
  })
}

export function createPlanDivergenceTool(ctx: MinimalToolContext, rawConfig?: PlanDivergencePluginConfig): Record<string, unknown> {
  const config = resolveConfig(rawConfig)
  const neededRun = (args: ToolArgs): string => {
    if (!args.runId || !RUN_ID_RE.test(args.runId)) throw new ValidationError('runId is required and must look like run_xxx', { runId: args.runId ?? null }, 'TOOL_RUN_ID_INVALID')
    return args.runId
  }
  const workspace = async (cwdInput: string, runId?: string): Promise<{ cwd: string; runsRoot: string; runDir?: string }> => {
    const cwd = path.resolve(cwdInput)
    const runsRoot = resolveInsideRoot(cwd, config.runsDir, { label: 'runsDir' })
    if (runId === undefined) return { cwd, runsRoot }
    const runDir = resolveInsideRoot(runsRoot, runId, { label: 'runId', createRoot: false })
    return { cwd, runsRoot, runDir }
  }
  const effectiveProvider = (args: ToolArgs): PluginProvider => args.provider ?? config.provider
  const ensureRealAllowed = (args: ToolArgs): void => {
    const provider = effectiveProvider(args)
    if (provider === 'dsh') {
      if (config.provider !== 'dsh' && !config.allowRealProviders) {
        throw new ValidationError('DSH 模型桥接未获宿主配置授权：仅当插件配置 provider=dsh，或 allowRealProviders=true 时才允许临时使用 provider=dsh。', { provider }, 'REAL_CALLS_NOT_AUTHORIZED')
      }
      return
    }
    if (provider !== 'mock' && !config.allowRealProviders) {
      throw new ValidationError('真实模型提供方未获宿主配置授权：插件配置中 allowRealProviders=false；默认只能使用离线 Mock。请由人工在 DSH 插件配置中显式启用。', { provider }, 'REAL_CALLS_NOT_AUTHORIZED')
    }
  }

  const execute = async (rawArgs: unknown, exec: MinimalToolRunContext): Promise<ToolResultValue> => {
    try {
      const parsed = ToolArgsSchema.safeParse(rawArgs)
      if (!parsed.success) {
        return { ok: false, status: 'error', summary: `参数校验失败：${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).slice(0, 5).join('；')}`, data: { error: { code: 'TOOL_ARGS_INVALID' } } }
      }
      const args = parsed.data
      if (typeof (ctx.workingDirectory?.ensure) !== 'function') throw new ValidationError('workingDirectory 服务不可用', undefined, 'TOOL_CWD_UNAVAILABLE')
      const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)

      switch (args.action) {
        case 'context': {
          if (!args.brief || args.brief.trim() === '') throw new ValidationError('action=context 需要 brief（结构化简报 Markdown）', undefined, 'TOOL_BRIEF_REQUIRED')
          if (typeof args.planText !== 'string' || args.planText.trim() === '') throw new ValidationError('action=context 需要 planText（当前计划全文）', undefined, 'TOOL_PLAN_REQUIRED')
          const { cwd: wsCwd, runsRoot } = await workspace(cwd)
          const created = createRunContext({ runsRoot, briefMarkdown: args.brief, planText: args.planText, briefLabel: 'dsh-brief.md', budgetPolicy: config.budgetPolicy, ...(args.name && args.name.trim() ? { name: args.name } : {}) })
          // createRunContext derives the run name from the brief; an explicit name is applied to the manifest.
          const rel = relDir(wsCwd, created.runDir)
          const snapshot = created.context
          return {
            ok: true, status: 'awaiting_context_confirmation', runId: created.manifest.runId,
            summary: `已创建运行 ${created.manifest.runId} 与待人工确认的上下文草稿（${snapshot.facts.length} 条事实、${snapshot.hardConstraints.length} 条硬约束、${snapshot.softConstraints.length} 条软约束、${snapshot.assumptions.length} 条假设、${snapshot.unknowns.length} 个未知项）。草稿未冻结，explore 会失败关闭直到人类确认。请在会话工作区终端由人执行：plan-divergence confirm-context --run ${rel} --by <确认人>`,
            data: {
              runDir: rel, contextHash: snapshot.contextHash,
              counts: { facts: snapshot.facts.length, hardConstraints: snapshot.hardConstraints.length, softConstraints: snapshot.softConstraints.length, assumptions: snapshot.assumptions.length, unknowns: snapshot.unknowns.length },
              nextHumanCommand: `plan-divergence confirm-context --run ${rel} --by <确认人>`,
              note: '确认必须由真实人类在独立终端执行；本插件的任何工具都不提供上下文确认或计划写入能力。',
            },
          }
        }
        case 'explore': {
          const runId = neededRun(args)
          ensureRealAllowed(args)
          const { cwd: wsCwd, runsRoot, runDir } = await workspace(cwd, runId)
          const provider = effectiveProvider(args)
          const execution = resolveExecution({ config, hostCtx: ctx, agent: exec.agent, provider, modelOverride: args.model ?? config.model })
          const result = await exploreRun(runDir as string, {
            provider: execution.client ? 'mock' : (provider as ProviderSelector),
            allowReal: execution.allowReal,
            ...modelOptionsFor(execution, config),
            ...(args.seed !== undefined ? { seed: Math.trunc(args.seed) } : {}), ...(args.force ? { force: true } : {}), runsRoot,
          })
          const ok = result.candidateSet.status === 'complete'
          const counts = result.candidateSet.counts
          return {
            ok, status: result.candidateSet.status, runId,
            summary: ok
              ? `发散与归一化完成：${counts.accepted} 条合法候选（原始 ${counts.raw}，重复 ${counts.duplicates}，拒绝 ${counts.rejected}），机制分组 ${counts.groups} 个。下一步：调用 review。`
              : `候选不足或策略失败，状态标记为 incomplete：合法候选 ${counts.accepted}/${result.candidateSet.requiredMinimum}。系统不会虚构候选；可查看 data.strategies 后新建运行或由人工重试。`,
            data: {
              counts, groups: result.candidateSet.groups.map((g) => ({ groupId: g.groupId, candidateIds: g.candidateIds })),
              candidates: result.candidateSet.candidates.map((c) => ({ candidateId: c.candidateId, strategyId: c.strategyId, title: c.title, group: c.normalizationGroup })),
              strategies: result.candidateSet.strategyRuns.map((s) => ({ strategyId: s.strategyId, status: s.status, rawCandidateCount: s.rawCandidateCount, validCount: s.validCount, ...(s.error ? { error: clip(s.error, 300) } : {}) })),
              duplicates: result.candidateSet.duplicates, rejectedCount: result.candidateSet.rejected.length,
              incompleteReason: result.candidateSet.incompleteReason ?? null, budget: result.manifest.budget.totals,
              runDir: relDir(wsCwd, result.runDir),
            },
          }
        }
        case 'review': {
          const runId = neededRun(args)
          ensureRealAllowed(args)
          const { cwd: wsCwd, runsRoot, runDir } = await workspace(cwd, runId)
          const provider = effectiveProvider(args)
          const execution = resolveExecution({ config, hostCtx: ctx, agent: exec.agent, provider, modelOverride: args.model ?? config.model })
          const result = await reviewRun(runDir as string, {
            provider: execution.client ? 'mock' : (provider as ProviderSelector),
            allowReal: execution.allowReal,
            ...modelOptionsFor(execution, config),
            ...(args.seed !== undefined ? { seed: Math.trunc(args.seed) } : {}), ...(args.withFeedback ? { withFeedback: true } : {}), ...(args.fullReview ? { fullReview: true } : {}), ...(args.force ? { force: true } : {}), runsRoot,
          })
          const ok = result.reviewSet.status === 'complete' && result.selection !== null
          const selection = result.selection
          const verdicts = result.reviewSet.reviews.map((r) => ({ candidateId: r.candidateId, verdict: r.verdict, weightedScore: r.weightedScore, ...(r.blockingIssues.length > 0 ? { blocking: r.blockingIssues.filter((b) => b.severity === 'blocking').map((b) => clip(b.description, 160)) } : {}) }))
          return {
            ok, status: result.manifest.status, runId,
            summary: ok
              ? `独立评审 v${result.reviewSet.version}（${result.reviewSet.reviewMode === 'affected_only' ? `仅重审受影响候选 ${result.reviewSet.reReviewedCandidateIds?.join(', ') ?? ''}，其余 ${result.reviewSet.reviews.length - (result.reviewSet.reReviewedCandidateIds?.length ?? 0)} 条沿用上一版本` : '全量重审'}）完成：${verdicts.filter((v) => v.verdict === 'adopt').length} adopt、${verdicts.filter((v) => v.verdict === 'experiment').length} experiment、${verdicts.filter((v) => v.verdict === 'reject').length} reject；推荐组合 ${selection?.recommendations.length ?? 0} 条（${selection?.recommendationStatus ?? 'empty'}）。候选方案不是执行授权；请把推荐与候选信息呈现给用户，由用户明确选择后再调用 delta。`
              : `评审不完整（${result.reviewSet.reviews.length} 条评审；缺失 ${result.reviewSet.missingCandidateIds.join(', ') || '无'}），未生成推荐组合。可重试 review（非强制情况下需人工决定）。`,
            data: {
              reviewVersion: result.reviewSet.version, reviewStatus: result.reviewSet.status, reviewMode: result.reviewSet.reviewMode ?? 'full', reReviewedCandidateIds: result.reviewSet.reReviewedCandidateIds ?? result.reviewSet.reviewOrder, missingCandidateIds: result.reviewSet.missingCandidateIds,
              verdicts, recommendations: selection?.recommendations.map((r) => ({ slot: r.slot, label: r.label, candidateId: r.candidateId, mechanismGroup: r.mechanismGroup, basis: r.selectionBasis, conditions: r.conditions, requiredApprovals: r.requiredApprovals })) ?? [],
              deferred: selection?.deferred ?? [], rejected: selection?.rejected ?? [], blockingIssues: selection?.blockingIssues ?? [],
              selectionHash: result.manifest.selectionHash, budget: result.manifest.budget.totals, runDir: relDir(wsCwd, result.runDir),
              nextHumanStep: ok ? '由用户选择候选（1–3 个，逗号分隔或数组）后调用 action=delta；最终合并由人在独立环境完成。' : '检查缺失评审或提供人工反馈后重试。',
            },
          }
        }
        case 'creative': {
          if (!args.brief || args.brief.trim() === '') throw new ValidationError('action=creative 需要 brief（创意简报文本）', undefined, 'TOOL_BRIEF_REQUIRED')
          ensureRealAllowed(args)
          const { cwd: wsCwd, runsRoot } = await workspace(cwd)
          const provider = effectiveProvider(args)
          const execution = resolveExecution({ config, hostCtx: ctx, agent: exec.agent, provider, modelOverride: args.model ?? config.model })
          if (args.mode === 'game') {
            const result = await runGameDesign({
              briefMarkdown: args.brief,
              ...(args.material && args.material.trim() !== '' ? { material: args.material } : {}),
              ...(args.name ? { name: args.name } : {}),
              runsRoot,
              ...modelOptionsFor(execution, config),
              ...(args.seed !== undefined ? { seed: Math.trunc(args.seed) } : {}),
              ...(args.aiReview === true ? { aiReview: true } : {}),
              ...(args.reviewCriteria && args.reviewCriteria.trim() !== '' ? { reviewCriteria: args.reviewCriteria } : {}),
              budgetPolicy: config.budgetPolicy,
            })
            return {
              ok: true,
              status: 'complete',
              runId: result.runId,
              summary: gameDesignSummary(result, wsCwd),
              data: gameDesignData(result, wsCwd),
            }
          }
          const result = await runCreative({
            briefMarkdown: args.brief,
            mode: args.mode ?? 'creative',
            ...(args.material && args.material.trim() !== '' ? { material: args.material } : {}),
            ...(args.name ? { name: args.name } : {}),
            runsRoot,
            ...modelOptionsFor(execution, config),
            ...(args.seed !== undefined ? { seed: Math.trunc(args.seed) } : {}),
            ...(args.aiReview === true ? { aiReview: true } : {}),
            ...(args.reviewCriteria && args.reviewCriteria.trim() !== '' ? { reviewCriteria: args.reviewCriteria } : {}),
            budgetPolicy: config.budgetPolicy,
          })
          return {
            ok: true,
            status: 'complete',
            runId: result.runId,
            summary: creativeSummary(result, wsCwd),
            data: {
              mode: result.mode,
              creativeId: result.runId,
              runDir: relDir(wsCwd, result.runDir),
              name: result.name,
              provider: result.provider,
              model: result.model,
              realCalls: result.realCalls,
              materialProvided: result.materialProvided,
              counts: { seeds: result.seeds.length, hybrids: result.hybrids.length, critiques: result.critiques.length, finalists: result.finalists.length },
              defaultAnswer: result.defaultAnswer,
              finalists: result.finalists,
              budget: result.budget,
              artifacts: result.artifacts,
              aiReview: result.review ? aiReviewData(result.review, wsCwd, result.runDir) : { enabled: false },
              ...(result.reviewError ? { reviewError: result.reviewError } : {}),
              nextHumanStep: '由人阅读成品并决定是否采用、修改或丢弃；Creative Mode 不修改计划、不构成执行授权。',
            },
          }
        }
        case 'delta': {
          const runId = neededRun(args)
          if (!args.select || args.select.length === 0) throw new ValidationError('action=delta 需要 select：由人明确选定的候选 ID 列表', undefined, 'TOOL_SELECT_REQUIRED')
          const { cwd: wsCwd, runsRoot, runDir } = await workspace(cwd, runId)
          const result = mergeRun(runDir as string, { select: args.select, runsRoot }, { throwOnBlocked: false })
          const ready = result.delta.status === 'ready'
          const rel = relDir(wsCwd, result.runDir)
          return {
            ok: ready, status: result.delta.status, runId,
            summary: ready
              ? `已生成待人工批准的建议计划增量 ${result.delta.deltaId}（${result.delta.sections.length} 个新增区块，仅追加、不改写原计划）。目标计划未被修改。请由人在独立环境审阅 ${rel}/plan.proposed.md 与 ${rel}/plan.diff，并手动合并；本插件与普通 CLI 均不提供自动应用。`
              : `合并被阻断：${result.delta.conflicts.map((c) => `${c.code}: ${c.description}`).join('；')}`,
            data: {
              deltaId: result.delta.deltaId, status: result.delta.status, deltaHash: result.delta.deltaHash, previewHash: result.delta.previewHash, planHash: result.delta.planHash, contextHash: result.delta.contextHash, selectionHash: result.delta.selectionHash,
              selected: result.delta.humanSelectedCandidateIds, sections: result.delta.sections.map((s) => s.heading), verificationTasks: result.delta.verificationTasks,
              conflicts: result.delta.conflicts, blockingIssues: result.delta.blockingIssues,
              files: ready ? { proposedPlan: `${rel}/plan.proposed.md`, diff: `${rel}/plan.diff`, delta: `${rel}/plan.delta.json`, approvalRequest: `${rel}/approval-request.json` } : { delta: `${rel}/plan.delta.json` },
              approvalRequest: result.approvalRequest ? { approvalRequestId: result.approvalRequest.approvalRequestId, state: result.approvalRequest.state, warnings: result.approvalRequest.warnings } : null,
              note: '本工具不写入目标计划，也不请求或签发批准。',
            },
          }
        }
        case 'feedback': {
          const runId = neededRun(args)
          if (!args.feedback) throw new ValidationError('action=feedback 需要 feedback 对象', undefined, 'TOOL_FEEDBACK_REQUIRED')
          const { runsRoot, runDir } = await workspace(cwd, runId)
          const result = recordFeedbackRun(runDir as string, { input: args.feedback, channel: 'manual', runsRoot })
          const r = result.record
          return {
            ok: true, status: 'recorded', runId,
            summary: `已记录人工反馈 ${r.feedbackId}（候选 ${r.candidateId}，状态 ${r.status}，记录人 ${r.recordedBy}）。证据不会自动提升为项目事实；如需重新评审，请调用 review 且 withFeedback=true（默认仅重审受影响候选；fullReview=true 可全量重审）。`,
            data: { feedbackId: r.feedbackId, candidateId: r.candidateId, assumptionId: r.assumptionId, status: r.status, promotesToFact: r.promotesToFact, feedbackCount: result.manifest.feedbackCount, feedbackHash: result.manifest.feedbackHash, next: '调用 review，withFeedback=true，重新生成评审与推荐版本（默认受影响候选增量重审，可传 fullReview=true 全量重审）。' },
          }
        }
        case 'status': {
          const runId = neededRun(args)
          const { runsRoot, runDir } = await workspace(cwd, runId)
          const view = getRunStatus(runDir as string, { runsRoot })
          const ok = view.integrity.ok && view.audit.ok
          return {
            ok, status: view.status, runId,
            summary: `运行 ${view.runId} 状态：${view.status}；上下文 ${view.contextStatus}，候选 ${view.candidateSetStatus}，评审 ${view.reviewStatus}，增量 ${view.deltaStatus}；完整性 ${view.integrity.ok ? '通过' : '异常'}，审计链 ${view.audit.ok ? '通过' : '异常'}。${view.nextActions.length > 0 ? `下一步：${view.nextActions.join('；')}` : ''}`,
            data: view,
          }
        }
        case 'results': {
          const runId = neededRun(args)
          const { cwd: wsCwd, runDir } = await workspace(cwd, runId)
          const dir = runDir as string
          const kind = args.kind ?? 'all'
          const read = <T = unknown>(name: string): T | null => {
            try { return readJsonFile<T>(resolveInsideRoot(dir, name, { createRoot: false })) } catch { return null }
          }
          const data: Record<string, unknown> = { runDir: relDir(wsCwd, dir) }
          const manifest = read<{ status?: string }>('manifest.json')
          data.status = manifest?.status ?? 'unknown'
          if (kind === 'context' || kind === 'all') {
            const ctx = read<{ status?: string; project?: unknown; facts?: unknown[]; hardConstraints?: unknown[]; softConstraints?: unknown[]; assumptions?: unknown[]; unknowns?: unknown[]; confirmation?: unknown }>('context.json')
            if (ctx) data.context = { status: ctx.status, project: ctx.project, facts: ctx.facts, hardConstraints: ctx.hardConstraints, softConstraints: ctx.softConstraints, assumptions: ctx.assumptions, unknowns: ctx.unknowns, confirmation: ctx.confirmation }
          }
          if (kind === 'candidates' || kind === 'all') {
            const cs = read<{ status?: string; counts?: unknown; candidates?: Array<Record<string, unknown>>; groups?: unknown[]; duplicates?: unknown[]; rejected?: unknown[]; incompleteReason?: string }>('candidates.json')
            if (cs) data.candidates = {
              status: cs.status, counts: cs.counts, groups: cs.groups, duplicates: cs.duplicates, incompleteReason: cs.incompleteReason ?? null, rejectedCount: cs.rejected?.length ?? 0,
              items: (cs.candidates ?? []).map((c) => ({
                candidateId: c.candidateId, strategyId: c.strategyId, title: c.title, mechanism: c.mechanism, rationale: c.rationale, normalizationGroup: c.normalizationGroup,
                factRefs: c.factRefs, constraintRefs: c.constraintRefs, assumptions: c.assumptions, firstExperiment: c.firstExperiment, expectedEvidence: c.expectedEvidence,
                passCriteria: c.passCriteria, stopSignal: c.stopSignal, expectedBenefit: c.expectedBenefit, tradeoffs: c.tradeoffs, riskNotes: c.riskNotes,
                claims: Array.isArray(c.claims) ? (c.claims as Array<Record<string, unknown>>).map((k) => ({ kind: k.kind, text: k.text, factRefs: k.factRefs, assumptionRefs: k.assumptionRefs, conditions: k.conditions })) : [],
              })),
            }
          }
          if (kind === 'reviews' || kind === 'all') {
            const rs = read<{ status?: string; version?: number; missingCandidateIds?: string[]; reviews?: Array<Record<string, unknown>> }>('reviews.json')
            if (rs) data.reviews = { status: rs.status, version: rs.version, missingCandidateIds: rs.missingCandidateIds, items: (rs.reviews ?? []).map((r) => ({ candidateId: r.candidateId, verdict: r.verdict, weightedScore: r.weightedScore, rationale: r.rationale, scores: r.scores, unsupportedClaims: r.unsupportedClaims, blockingIssues: r.blockingIssues, hardConstraintViolations: r.hardConstraintViolations, policyAdjustments: r.policyAdjustments, verificationItems: r.verificationItems })) }
          }
          if (kind === 'selection' || kind === 'all') {
            const sel = read<Record<string, unknown>>('selection.json')
            if (sel) data.selection = { recommendationStatus: sel.recommendationStatus, recommendations: sel.recommendations, selectedCandidateIds: sel.selectedCandidateIds, selectionReasons: sel.selectionReasons, deferred: sel.deferred, rejected: sel.rejected, blockingIssues: sel.blockingIssues, version: sel.version, selectionHash: sel.selectionHash }
          }
          if (kind === 'delta' || kind === 'diff' || kind === 'all') {
            const delta = read<{ status?: string; sections?: unknown[]; conflicts?: unknown[]; blockingIssues?: unknown[]; verificationTasks?: unknown[]; sources?: unknown[] }>('plan.delta.json')
            if (delta && kind !== 'diff') data.delta = { status: delta.status, sections: delta.sections, conflicts: delta.conflicts, blockingIssues: delta.blockingIssues, verificationTasks: delta.verificationTasks, sources: delta.sources }
            if (kind === 'diff' || kind === 'all') {
              try { data.diff = fsRead(resolveInsideRoot(dir, 'plan.diff', { createRoot: false })) } catch { data.diff = null }
            }
          }
          const ok = manifest !== null
          return { ok, status: String(data.status), runId, summary: ok ? `已读取运行 ${runId} 的 ${kind} 产物。` : `运行 ${runId} 的产物不存在或不可读。`, data }
        }
        default:
          return { ok: false, status: 'error', summary: 'unsupported action' }
      }
    } catch (error) {
      return errorResult(error)
    }
  }

  const render = (_args: unknown, value: unknown): Array<{ type: 'text'; text: string }> => {
    const v = value as ToolResultValue
    let text = v.summary
    if (v.data !== undefined) {
      let json: string
      try { json = JSON.stringify(v.data, null, 2) } catch { json = '"[unserializable data]"' }
      const limit = 24000
      const truncated = json.length > limit
      text += `\n\n\`\`\`json\n${truncated ? `${json.slice(0, limit)}\n…（输出已截断，完整内容见运行目录产物）` : json}\n\`\`\``
    }
    return [{ type: 'text', text }]
  }

  return {
    name: 'plan_divergence',
    description: '规划发散引擎（PlanDivergence）：在制定或修改计划前，先冻结项目事实与约束，用三种独立视角发散候选，独立评审并给出 0–3 条差异化推荐，再只为人类选定的候选生成仅追加的建议计划与 Diff；另提供 Creative Mode（action=creative，默认四阶段：靶心逃逸采种→跨视角强制杂交→现实摩擦/冷漠行动者审稿→单点修补成品）、Direct Mode（action=creative + mode=direct：强单次直出，一次调用产出 2–4 条成品）与游戏玩法设计双轨模式（action=creative + mode=game：同一简报同时跑 Direct 与 Creative，把两套玩法提案并列写入 game-proposals.md 供人挑选；可选 aiReview=true 开启「AI审核」，由 2 位独立盲评 AI 额外 2 次调用打分与排序），只产出创意提案，不改计划。用 action 选择操作：context→explore→（由人确认上下文）→review→creative（可选创意分支）或 delta（由人选择候选）；feedback 记录人工验证结果，status/results 查看状态与产物。provider=dsh 时模型请求经由 DSH 宿主 LLM 服务（ctx.llm）路由，跟随 DSH 当前模型/账号；插件 bundle 默认 provider=dsh，非 DSH 环境或显式指定 mock 时使用离线 Mock；外部提供方仍需宿主显式授权。不确认上下文、不写正式计划、不签发批准。',
    parameters: PARAMETERS_SCHEMA,
    output: { schema: OUTPUT_SCHEMA, render },
    isConcurrencySafe: (args: unknown): boolean => {
      const a = args as { action?: string } | null
      return Boolean(a && (a.action === 'status' || a.action === 'results'))
    },
    execute,
  }
}

function fsRead(file: string): string { return fs.readFileSync(file, 'utf8') }

export function apply(ctx: MinimalToolContext, config?: PlanDivergencePluginConfig): void {
  const tool = createPlanDivergenceTool(ctx, config)
  ctx.effect(() => ctx.tools.register(tool))
  installGameDesignRoute(ctx, config)
}

export default { name, inject, apply }
