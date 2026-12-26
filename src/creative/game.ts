import fs from 'node:fs'
import path from 'node:path'
import { ConflictError, PlanDivergenceError, ValidationError } from '../domain/shared/errors.js'
import { newId, nowIso } from '../domain/shared/ids.js'
import { atomicWriteFile, atomicWriteJson, ensureDir, resolveInsideRoot } from '../security/paths.js'
import { runGameDesignReview, validateReviewCriteriaText, type GameDesignReviewResult, type GameReviewInputFinalist } from './game-review.js'
import { CreativeFinalistEnvelopeSchema } from './schemas.js'
import { runCreative, type CreativeOptions, type CreativeRunResult } from './service.js'

/** Options for the dual-track game-design workflow. Same inputs as CreativeOptions minus `mode`, plus optional AI review. */
export type GameDesignOptions = Omit<CreativeOptions, 'mode'> & {
  /** Optional AI审核: when true, two independent blind reviewer calls score all Direct + Creative proposals (2 extra model calls). Default false. */
  aiReview?: boolean
}

export interface GameDesignArtifacts {
  brief: 'brief.md'
  proposals: 'game-proposals.md'
  manifest: 'manifest.json'
  directDir: 'direct'
  creativeDir: 'creative'
  review?: 'ai-review.json'
  reviewMarkdown?: 'ai-review.md'
}

export interface GameDesignRunResult {
  runId: string
  runDir: string
  name: string
  status: 'complete'
  createdAt: string
  completedAt: string
  provider: string
  model: string
  realCalls: boolean
  materialProvided: boolean
  direct: CreativeRunResult
  creative: CreativeRunResult
  review?: GameDesignReviewResult
  reviewError?: { code: string; message: string }
  totalRequests: number
  artifacts: GameDesignArtifacts
  proposalsMarkdown: string
}

interface GameDesignManifest {
  schemaVersion: '1.0.0'
  kind: 'game_design'
  runId: string
  name: string
  status: 'complete' | 'failed'
  createdAt: string
  updatedAt: string
  provider: string | null
  model: string | null
  realCalls: boolean
  materialProvided: boolean
  tracks: {
    direct?: { runId: string; runDir: string; requests: number; status: string }
    creative?: { runId: string; runDir: string; requests: number; status: string }
  }
  review?: { enabled: boolean; status: 'complete' | 'failed'; reviewerCount?: number; requests?: number; topPick?: string; topPickTitle?: string }
  totalRequests?: number
  artifacts: string[]
  error?: { code: string; message: string }
  disclaimer: string
}

const GAME_DESIGN_NOTE = '游戏玩法设计双轨模式：同一份简报分别跑 Direct Mode（强单次直出，1 次调用）与 Creative Mode（四阶段协议，4 次调用），产出并列展示的玩法提案与一周验证建议。可选开启 AI 审核（AI审核，2 位独立盲评员再调用 2 次）；它只生成创意提案与参考性评审，不试玩、不验证、不写正式计划、不构成执行授权；各阶段各自使用独立的运行预算。'

function firstHeading(markdown: string, fallback: string): string {
  const match = /^#\s+(.+)$/m.exec(markdown)
  const raw = match?.[1]?.trim() ?? ''
  return raw.length > 0 ? raw.slice(0, 120) : fallback
}

function errorInfo(error: unknown): { code: string; message: string } {
  if (error instanceof PlanDivergenceError) return { code: error.code, message: error.message }
  return { code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : String(error) }
}

function finalistBlock(trackLabel: string, finalists: CreativeRunResult['finalists']): string[] {
  const lines: string[] = []
  lines.push(`## ${trackLabel}（${finalists.length} 条）`)
  lines.push('')
  for (const f of finalists) {
    lines.push(`### ${f.id} · ${f.title}`)
    lines.push('')
    lines.push(`- **一句话命题**：${f.oneLine}`)
    lines.push(`- **完整玩法机制**：${f.mechanism}`)
    lines.push(`- **核心新颖点**：${f.novelty}`)
    lines.push(`- **玩家为何会玩**：${f.keyActorSelfInterest}`)
    lines.push(`- **核心反馈环**：${f.feedbackLoop}`)
    lines.push(`- **一周内最小测试**：${f.oneWeekTest}`)
    lines.push(`- **失败判据**：${f.failureCriteria}`)
    lines.push(`- **最大风险**：${f.maxRisk}`)
    lines.push('')
  }
  return lines
}

function renderProposals(result: Pick<GameDesignRunResult, 'runId' | 'name' | 'createdAt' | 'provider' | 'model' | 'realCalls' | 'materialProvided' | 'direct' | 'creative' | 'review' | 'reviewError' | 'totalRequests'>): string {
  const lines: string[] = []
  lines.push(`# ${result.name} · 游戏玩法设计双轨提案`)
  lines.push('')
  lines.push(`- 运行：\`${result.runId}\`（${result.createdAt}）`)
  lines.push(`- 提供方/模型：${result.provider} / ${result.model}`)
  lines.push(`- 私有原料：${result.materialProvided ? '已使用（见各轨运行目录中的 material.private.md）' : '未提供'}`)
  const callParts = [`Direct ${result.direct.budget.requests} 次`, `Creative ${result.creative.budget.requests} 次`]
  if (result.review) callParts.push(`AI 审核 ${result.review.budget.requests} 次`)
  lines.push(`- 调用次数：${callParts.join(' + ')} = 共 ${result.totalRequests} 次（各阶段各自独立预算）`)
  lines.push(`- AI 审核：${result.review ? `已开启（2 位独立 AI 评审，合议首选 ${result.review.topPick}《${result.review.topPickTitle}》）` : result.reviewError ? `已尝试但未完成（${result.reviewError.code}: ${result.reviewError.message}）；双轨提案已生成，可在结果页稍后为当前提案重试 AI 审核` : '未开启（如需 AI 评审，在侧边栏打开「AI审核」或传 --ai-review / aiReview: true）'}`)
  if (!result.realCalls) {
    lines.push('- **注意：当前使用离线 Mock，以下内容仅用于验证流程与产物结构，不代表真实模型创意水平，也不是已试玩的游戏。**')
  }
  lines.push(`- ${GAME_DESIGN_NOTE}`)
  lines.push('')
  lines.push('## 标准答案靶心（Creative Mode 采种时明确要逃逸）')
  lines.push('')
  lines.push(result.creative.defaultAnswer.summary)
  lines.push('')
  for (const a of result.creative.defaultAnswer.loadBearingAssumptions) lines.push(`- 承重假设：${a}`)
  lines.push('')
  lines.push(...finalistBlock('Track A · Direct Mode（强单次直出）', result.direct.finalists))
  lines.push(...finalistBlock('Track B · Creative Mode（四阶段协议）', result.creative.finalists))
  lines.push('---')
  lines.push('')
  lines.push('## 怎么选')
  lines.push('')
  lines.push('- 两轨都只是未试玩的创意提案。建议先由人通读，挑 1–2 条做一周灰盒/纸面验证；不要因为条目多或术语多而加分。')
  lines.push('- Direct Mode 通常更快、更省调用；Creative Mode 偶尔会给出更意外的机制方向，但也可能停在比喻或模块层。两者并列展示，本工具不自动判定哪条更好。')
  lines.push('- 进入正式计划前仍需人类确认，并走原有评审/合并/批准流程。')
  lines.push('')
  if (result.review) {
    lines.push('---')
    lines.push('')
    lines.push(result.review.markdown)
  }
  return lines.join('\n')
}

/**
 * Game-design workflow: run Direct Mode and Creative Mode on the same brief and
 * write both sets plus a combined proposal document. Never writes a plan.
 */
export async function runGameDesign(options: GameDesignOptions): Promise<GameDesignRunResult> {
  if (options.aiReview === true && options.reviewCriteria && options.reviewCriteria.trim() !== '') {
    validateReviewCriteriaText(options.reviewCriteria)
  }
  const runsRoot = path.resolve(options.runsRoot ?? process.cwd())
  ensureDir(runsRoot)
  const runId = newId('game')
  const createdAt = nowIso()
  const name = (options.name?.trim() || firstHeading(options.briefMarkdown ?? '', '游戏玩法设计')).slice(0, 120)
  const outCandidate = options.outDir
    ? (path.isAbsolute(options.outDir) ? options.outDir : path.resolve(runsRoot, options.outDir))
    : path.resolve(runsRoot, 'game', runId)
  const runDir = resolveInsideRoot(runsRoot, outCandidate, { label: 'game design output directory', createRoot: true })
  if (fs.existsSync(runDir) && fs.readdirSync(runDir).length > 0) {
    throw new ConflictError('GAME_OUTPUT_EXISTS', `game design output directory is not empty: ${runDir}`)
  }
  ensureDir(runDir)
  const manifestPath = path.join(runDir, 'manifest.json')
  const manifest: GameDesignManifest = {
    schemaVersion: '1.0.0',
    kind: 'game_design',
    runId,
    name,
    status: 'failed',
    createdAt,
    updatedAt: createdAt,
    provider: null,
    model: null,
    realCalls: false,
    materialProvided: typeof options.material === 'string' && options.material.trim().length > 0,
    tracks: {},
    artifacts: ['brief.md', 'game-proposals.md', 'manifest.json'],
    disclaimer: GAME_DESIGN_NOTE,
  }
  const saveManifest = (): void => {
    manifest.updatedAt = nowIso()
    atomicWriteJson(manifestPath, manifest)
  }
  const baseOptions: Omit<CreativeOptions, 'mode' | 'outDir'> = {
    briefMarkdown: options.briefMarkdown,
    ...(options.material !== undefined ? { material: options.material } : {}),
    ...(options.name !== undefined ? { name: options.name } : {}),
    runsRoot: runDir,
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
  }
  let direct: CreativeRunResult | undefined
  let creative: CreativeRunResult | undefined
  try {
    direct = await runCreative({ ...baseOptions, mode: 'direct', outDir: 'direct' })
    manifest.tracks.direct = { runId: direct.runId, runDir: 'direct', requests: direct.budget.requests, status: direct.status }
    manifest.provider = direct.provider
    manifest.model = direct.model
    manifest.realCalls = direct.realCalls
    saveManifest()

    creative = await runCreative({ ...baseOptions, mode: 'creative', outDir: 'creative' })
    manifest.tracks.creative = { runId: creative.runId, runDir: 'creative', requests: creative.budget.requests, status: creative.status }
    manifest.provider = creative.provider
    manifest.model = creative.model
    manifest.realCalls = direct.realCalls || creative.realCalls
    saveManifest()

    let review: GameDesignReviewResult | undefined
    let reviewError: { code: string; message: string } | undefined
    if (options.aiReview === true) {
      const candidates: GameReviewInputFinalist[] = [
        ...direct.finalists.map((finalist) => ({ arm: 'direct' as const, finalist })),
        ...creative.finalists.map((finalist) => ({ arm: 'creative' as const, finalist })),
      ]
      try {
        review = await runGameDesignReview({
          runId,
          name,
          briefMarkdown: options.briefMarkdown,
          candidates,
          outDir: runDir,
          reviewDomain: 'game',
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
        manifest.review = {
          enabled: true,
          status: 'complete',
          reviewerCount: review.reviewerCount,
          requests: review.budget.requests,
          topPick: review.topPick,
          topPickTitle: review.topPickTitle,
        }
        manifest.provider = review.provider
        manifest.model = review.model
        manifest.realCalls = direct.realCalls || creative.realCalls || review.realCalls
        manifest.artifacts.push('ai-review.json', 'ai-review.md')
        saveManifest()
      } catch (error) {
        reviewError = errorInfo(error)
        manifest.review = { enabled: true, status: 'failed' }
        saveManifest()
      }
    }

    const completedAt = nowIso()
    const totalRequests = direct.budget.requests + creative.budget.requests + (review?.budget.requests ?? 0)
    const result: GameDesignRunResult = {
      runId,
      runDir,
      name,
      status: 'complete',
      createdAt,
      completedAt,
      provider: review?.provider ?? creative.provider,
      model: review?.model ?? creative.model,
      realCalls: direct.realCalls || creative.realCalls || (review?.realCalls ?? false),
      materialProvided: direct.materialProvided || creative.materialProvided,
      direct,
      creative,
      ...(review ? { review } : {}),
      ...(reviewError ? { reviewError } : {}),
      totalRequests,
      artifacts: {
        brief: 'brief.md',
        proposals: 'game-proposals.md',
        manifest: 'manifest.json',
        directDir: 'direct',
        creativeDir: 'creative',
        ...(review ? { review: 'ai-review.json', reviewMarkdown: 'ai-review.md' } : {}),
      },
      proposalsMarkdown: '',
    }
    result.proposalsMarkdown = renderProposals(result)
    atomicWriteFile(path.join(runDir, 'brief.md'), options.briefMarkdown)
    atomicWriteFile(path.join(runDir, 'game-proposals.md'), result.proposalsMarkdown)
    manifest.status = 'complete'
    manifest.totalRequests = totalRequests
    saveManifest()
    return result
  } catch (error) {
    manifest.status = 'failed'
    if (options.aiReview === true && !manifest.review) manifest.review = { enabled: true, status: 'failed' }
    manifest.error = errorInfo(error)
    try { saveManifest() } catch { /* preserve the original error */ }
    throw error
  }
}

export interface GameDesignReviewExistingOptions {
  /** Existing game-design run directory (contains manifest.json, direct/finalists.json, creative/finalists.json, brief.md). */
  runDir: string
  provider?: CreativeOptions['provider']
  allowReal?: boolean
  model?: string
  baseUrl?: string
  seed?: number
  budgetPolicy?: CreativeOptions['budgetPolicy']
  /** Optional user-authored AI review criteria, one criterion per line. */
  reviewCriteria?: string
  signal?: AbortSignal
  client?: CreativeOptions['client']
  env?: CreativeOptions['env']
  fetchImpl?: CreativeOptions['fetchImpl']
}

export interface GameDesignReviewExistingResult {
  runId: string
  runDir: string
  name: string
  realCalls: boolean
  totalRequests: number
  review: GameDesignReviewResult
  artifacts: GameDesignArtifacts
}

/**
 * Optional AI审核 against an already-generated game-design run: only the two
 * blind reviewer calls run; Direct/Creative proposals are reused as-is.
 */
export async function runGameDesignReviewForExistingRun(options: GameDesignReviewExistingOptions): Promise<GameDesignReviewExistingResult> {
  if (options.reviewCriteria && options.reviewCriteria.trim() !== '') validateReviewCriteriaText(options.reviewCriteria)
  const runDir = path.resolve(options.runDir)
  const artifactPath = (file: string) => resolveInsideRoot(runDir, file, { createRoot: false })
  const readJson = (file: string): unknown => {
    try {
      return JSON.parse(fs.readFileSync(artifactPath(file), 'utf8'))
    } catch {
      throw new ValidationError(`无法读取已有游戏设计运行的 ${file}`, { file }, 'GAME_REVIEW_RUN_INVALID')
    }
  }
  let manifest: GameDesignManifest
  try {
    manifest = readJson('manifest.json') as GameDesignManifest
  } catch (error) {
    if (error instanceof PlanDivergenceError) throw error
    throw new ValidationError('无法读取已有游戏设计运行的 manifest.json', undefined, 'GAME_REVIEW_RUN_INVALID')
  }
  if (!manifest || manifest.kind !== 'game_design' || manifest.status !== 'complete' || typeof manifest.runId !== 'string') {
    throw new ValidationError('该运行不是已完成的双轨游戏设计运行，无法追加 AI 审核', { kind: manifest?.kind ?? null, status: manifest?.status ?? null }, 'GAME_REVIEW_RUN_NOT_READY')
  }
  const briefMarkdown = fs.readFileSync(artifactPath('brief.md'), 'utf8')
  const directParsed = CreativeFinalistEnvelopeSchema.safeParse(readJson('direct/finalists.json'))
  const creativeParsed = CreativeFinalistEnvelopeSchema.safeParse(readJson('creative/finalists.json'))
  if (!directParsed.success || !creativeParsed.success) {
    throw new ValidationError('该运行缺少完整的 Direct/Creative 提案成品，无法追加 AI 审核', undefined, 'GAME_REVIEW_RUN_INVALID')
  }
  const candidates: GameReviewInputFinalist[] = [
    ...directParsed.data.finalists.map((finalist) => ({ arm: 'direct' as const, finalist })),
    ...creativeParsed.data.finalists.map((finalist) => ({ arm: 'creative' as const, finalist })),
  ]
  const review = await runGameDesignReview({
    runId: manifest.runId,
    name: manifest.name,
    briefMarkdown,
    candidates,
    outDir: runDir,
    reviewDomain: 'game',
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
  const subRequests = (sub: 'direct' | 'creative'): number => {
    try {
      const m = JSON.parse(fs.readFileSync(artifactPath(path.join(sub, 'manifest.json')), 'utf8')) as { budget?: { totals?: { requests?: number } } }
      return typeof m.budget?.totals?.requests === 'number' ? m.budget.totals.requests : 0
    } catch {
      return 0
    }
  }
  const previousTotal = typeof manifest.totalRequests === 'number' ? manifest.totalRequests : subRequests('direct') + subRequests('creative')
  const totalRequests = previousTotal + review.budget.requests
  manifest.totalRequests = totalRequests
  manifest.review = { enabled: true, status: 'complete', reviewerCount: review.reviewerCount, requests: review.budget.requests, topPick: review.topPick, topPickTitle: review.topPickTitle }
  manifest.provider = review.provider
  manifest.model = review.model
  manifest.realCalls = Boolean(manifest.realCalls || review.realCalls)
  manifest.updatedAt = nowIso()
  for (const artifact of ['ai-review.json', 'ai-review.md']) {
    if (!manifest.artifacts.includes(artifact)) manifest.artifacts.push(artifact)
  }
  atomicWriteJson(artifactPath('manifest.json'), manifest)
  const proposalsPath = artifactPath('game-proposals.md')
  let proposals = fs.existsSync(proposalsPath) ? fs.readFileSync(proposalsPath, 'utf8') : ''
  const marker = `\n---\n\n# ${manifest.name} · AI 审核（2 位独立 AI 评审）`
  const markerIndex = proposals.indexOf(marker)
  if (markerIndex >= 0) proposals = proposals.slice(0, markerIndex).trimEnd()
  proposals = proposals.replace(/^- AI 审核：已尝试但未完成.*$/m, `- AI 审核：已开启（2 位独立 AI 评审，合议首选 ${review.topPick}《${review.topPickTitle}》）`)
  atomicWriteFile(proposalsPath, `${proposals.trimEnd()}\n\n---\n\n${review.markdown}`)
  return {
    runId: manifest.runId,
    runDir,
    name: manifest.name,
    realCalls: Boolean(manifest.realCalls),
    totalRequests,
    review,
    artifacts: {
      brief: 'brief.md',
      proposals: 'game-proposals.md',
      manifest: 'manifest.json',
      directDir: 'direct',
      creativeDir: 'creative',
      review: 'ai-review.json',
      reviewMarkdown: 'ai-review.md',
    },
  }
}
