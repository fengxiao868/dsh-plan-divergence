import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { BudgetPolicySchema, type BudgetPolicy, type BudgetTotals } from '../domain/contracts/budget.js'
import { ValidationError, ConflictError, AuthorizationError } from '../domain/shared/errors.js'
import { newId, nowIso } from '../domain/shared/ids.js'
import { hashText, sha256Hex } from '../domain/shared/canonical.js'
import { parseBriefMarkdown } from '../domain/context/brief-parser.js'
import { buildClient, parseModelJson, type ProviderSelector } from '../gateway/factory.js'
import type { LLMClient, LLMRequest } from '../gateway/types.js'
import { BudgetManager } from '../orchestration/budget.js'
import { PLAN_A_PROMPT, PLAN_B_PROMPT, PLAN_B_SYNTH_PROMPT, renderTemplate, serializePromptData, type PromptTemplate } from '../prompts/index.js'
import { createRunContext, confirmRunContext, exploreRun, reviewRun, mergeRun } from '../orchestration/pipeline.js'
import { CandidateSetSchema, type CandidateSet } from '../domain/contracts/candidate.js'
import { ReviewSetSchema } from '../domain/contracts/review.js'
import { SelectionSchema } from '../domain/contracts/selection.js'
import { PlanDeltaSchema } from '../domain/contracts/delta.js'
import { analyzeEvaluation, buildBlindPackets, renderReportMarkdown, type EvalArm, type EvalDisplaySlot, type EvalRunRecord, type EvalSlotRating, type EvaluationReport } from './analysis.js'
import { FORMAL_TASKS_DEFAULT, PILOT_TASKS_DEFAULT, PROTOCOL_PATH_DEFAULT, loadTasks, resolvePackagePath, type EvalTask } from './tasks.js'
import { atomicWriteJson, ensureDir, readJsonFile } from '../security/paths.js'
import type { PromptContextData } from '../gateway/mock.js'

export const EvalRunRecordSchema = z.object({
  taskId: z.string(), category: z.string(), arm: z.enum(['A', 'B', 'C']), rep: z.number().int().positive(),
  runId: z.string(), status: z.enum(['ok', 'failed', 'incomplete']), provider: z.string(), model: z.string(),
  output: z.object({
    planMarkdown: z.string(),
    slots: z.array(z.object({
      slotIndex: z.union([z.literal(1), z.literal(2), z.literal(3)]), title: z.string(), mechanism: z.string(), rationale: z.string(),
      assumptions: z.array(z.string()), experiment: z.string(), evidence: z.array(z.string()), passCriteria: z.array(z.string()),
      stopSignal: z.array(z.string()), benefits: z.array(z.string()), tradeoffs: z.array(z.string()), risks: z.array(z.string()),
    })),
  }),
  usage: z.object({
    totalTokens: z.number().int().nonnegative().nullable(), inputTokens: z.number().int().nonnegative().nullable(), outputTokens: z.number().int().nonnegative().nullable(),
    costUsd: z.number().nonnegative().nullable(), requests: z.number().int().nonnegative(), retries: z.number().int().nonnegative(), allUsageKnown: z.boolean(), costStatus: z.string(),
  }),
  error: z.string().optional(), startedAt: z.string().optional(), finishedAt: z.string().optional(),
})

export interface RunEvaluationOptions {
  mode: 'smoke' | 'poc' | 'experiment'
  provider: ProviderSelector
  outDir: string
  tasksDir?: string
  protocolPath?: string
  reps?: number
  baseSeed?: number
  authorizeReal?: boolean
  allowReal?: boolean
  model?: string
  baseUrl?: string
  resume?: boolean
  maxTotalCostUsd?: number
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
  /** Test hook: inject a deterministic client instead of building from provider config. */
  client?: LLMClient
  signal?: AbortSignal
}

export interface RunEvaluationResult {
  mode: 'smoke' | 'poc' | 'experiment'
  outDir: string
  status: 'completed' | 'stopped_early'
  provider: string
  model: string
  evidenceType: 'mock_only' | 'real'
  taskCount: number
  reps: number
  runs: EvalRunRecord[]
  runsFile: string
  summaryFile: string
  reportFile: string
  report: EvaluationReport
  stoppedReason?: string
}

const SmokeBudgetOverride = { maxRequests: 8, maxTotalTokens: 400000 }

export const POC_PROTOCOL_DEFAULT = 'evals/protocol/poc-protocol.v1.json'

function parseProtocol(protocolPath: string): { budgetPolicy: BudgetPolicy; reps: number; bCalls: number; tasksCount: number; formal: boolean; protocolId: string; raw: Record<string, unknown> } {
  const file = resolvePackagePath(protocolPath)
  if (!fs.existsSync(file)) throw new ValidationError(`protocol not found: ${protocolPath}`, undefined, 'EVAL_PROTOCOL_MISSING')
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>
  const design = (raw.design ?? {}) as Record<string, unknown>
  const budgetRaw = (raw.budgetPolicy ?? {}) as Record<string, unknown>
  const parsedBudget = BudgetPolicySchema.safeParse(budgetRaw)
  if (!parsedBudget.success) throw new ValidationError('protocol budgetPolicy is missing or invalid', parsedBudget.error.issues.slice(0, 6), 'EVAL_PROTOCOL_INVALID')
  return {
    budgetPolicy: parsedBudget.data,
    reps: typeof design.repetitions === 'number' ? design.repetitions : 3,
    bCalls: typeof design.bCallsPerBRun === 'number' ? design.bCallsPerBRun : 3,
    tasksCount: typeof design.tasks === 'number' ? design.tasks : 12,
    formal: raw.protocolId === 'plandivergence-formal-v1',
    protocolId: typeof raw.protocolId === 'string' ? raw.protocolId : 'unknown',
    raw,
  }
}

function briefToPromptContext(task: EvalTask): PromptContextData {
  const brief = parseBriefMarkdown(task.briefMarkdown, task.title)
  return {
    project: { name: brief.name, brief: brief.summary, nonGoals: brief.nonGoals ?? [] },
    planExcerpt: task.planMarkdown,
    facts: brief.facts.map((f, i) => ({ factId: f.factId ?? `F${i + 1}`, text: f.text })),
    hardConstraints: brief.hardConstraints.map((c, i) => ({ constraintId: c.constraintId ?? `H${i + 1}`, text: c.text })),
    softConstraints: brief.softConstraints.map((c, i) => ({ constraintId: c.constraintId ?? `S${i + 1}`, text: c.text })),
    assumptions: brief.assumptions.map((a, i) => ({ assumptionId: a.assumptionId ?? `A${i + 1}`, text: a.text, status: 'unverified' })),
    unknowns: brief.unknowns.map((u, i) => ({ unknownId: u.unknownId ?? `U${i + 1}`, text: u.text })),
    sources: [{ sourceId: 'SRC-brief', kind: 'brief', label: 'brief.md' }, { sourceId: 'SRC-plan', kind: 'plan', label: 'plan.md' }],
  }
}

function seedFor(baseSeed: number, ...parts: Array<string | number>): number {
  return (parseInt(sha256Hex(`${baseSeed}:${parts.join(':')}`).slice(0, 8), 16) + baseSeed) % 0x7fffffff
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** Convert a raw alternative object to the unified blind-display slot. No text is invented. */
export function alternativeToSlot(raw: unknown, slotIndex: 1 | 2 | 3): EvalDisplaySlot | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Record<string, unknown>
  const title = asString(a.title).trim()
  if (!title) return null
  return {
    slotIndex,
    title,
    mechanism: asString(a.mechanism), rationale: asString(a.rationale),
    assumptions: asStringArray(a.assumptions), experiment: asString(a.experiment ?? a.firstExperiment),
    evidence: asStringArray(a.evidence ?? a.expectedEvidence), passCriteria: asStringArray(a.passCriteria), stopSignal: asStringArray(a.stopSignal),
    benefits: asStringArray(a.benefits ?? a.expectedBenefit), tradeoffs: asStringArray(a.tradeoffs), risks: asStringArray(a.risks ?? a.riskNotes),
  }
}

function parsePlanOutput(rawText: string): { ok: boolean; planMarkdown: string; alternatives: unknown[] } {
  const parsed = parseModelJson(rawText, 'evaluation plan output')
  if (!parsed.ok) return { ok: false, planMarkdown: '', alternatives: [] }
  const value = parsed.value as { planMarkdown?: unknown; alternatives?: unknown } | null
  if (!value || typeof value !== 'object') return { ok: false, planMarkdown: '', alternatives: [] }
  return { ok: true, planMarkdown: asString(value.planMarkdown), alternatives: Array.isArray(value.alternatives) ? value.alternatives : [] }
}

async function callPlanPrompt(client: LLMClient, budget: BudgetManager, runId: string, model: string, prompt: PromptTemplate, ctx: PromptContextData, meta: Record<string, unknown>, seed: number, temperature?: number, signal?: AbortSignal): Promise<{ ok: boolean; parsed: { planMarkdown: string; alternatives: unknown[] } | null; error?: string }> {
  const user = renderTemplate(prompt.userTemplate, { DATA: serializePromptData(ctx), ...(typeof meta.INDEX === 'string' ? { INDEX: meta.INDEX } : {}), ...(typeof meta.TOTAL === 'string' ? { TOTAL: meta.TOTAL } : {}), ...(meta.INDEX === undefined ? { INDEX: '1', TOTAL: '1' } : {}) })
  const request: LLMRequest = {
    requestId: newId('req'), runId, task: `eval:${String(meta.kind ?? prompt.id)}`, model, promptId: prompt.id, promptVersion: prompt.version, promptHash: prompt.hash,
    system: prompt.system, user, maxOutputTokens: Math.min(budget.policy.maxOutputTokensPerRequest, client.capabilities.maxOutputTokens), timeoutMs: budget.policy.requestTimeoutMs,
    ...(client.capabilities.supportsTemperature && temperature !== undefined ? { temperature } : {}),
    ...(client.capabilities.supportsSeed ? { seed } : {}), json: true,
    metadata: { ...meta, context: ctx },
  }
  try {
    const { response } = await budget.callModel(client, request, { signal })
    if (response.status !== 'ok' || response.rawText === null) return { ok: false, parsed: null, error: `${response.status}: ${response.error?.message ?? 'no output'}` }
    const out = parsePlanOutput(response.rawText)
    if (!out.ok) return { ok: false, parsed: null, error: 'output is not valid JSON with planMarkdown/alternatives' }
    return { ok: true, parsed: { planMarkdown: out.planMarkdown, alternatives: out.alternatives } }
  } catch (error) {
    return { ok: false, parsed: null, error: (error as Error).message }
  }
}

function usageFromBudget(budget: BudgetManager, fallback?: { totalTokens: number | null; costUsd: number | null }): EvalRunRecord['usage'] {
  const t = budget.snapshot()
  return {
    totalTokens: fallback ? fallback.totalTokens : (t.allUsageKnown ? t.totalTokens : null),
    inputTokens: t.allUsageKnown ? t.inputTokens : null,
    outputTokens: t.allUsageKnown ? t.outputTokens : null,
    costUsd: fallback ? fallback.costUsd : (t.costStatus === 'estimated' || t.costStatus === 'partial' ? t.estimatedCostUsd : null),
    requests: t.requests, retries: t.retries, allUsageKnown: t.allUsageKnown, costStatus: t.costStatus,
  }
}

function recordPathFor(outDir: string, taskId: string, arm: EvalArm, rep: number): string {
  return path.join(outDir, 'runs', taskId, arm, `rep${rep}`, 'eval-output.json')
}

function existingRecord(file: string): EvalRunRecord | null {
  if (!fs.existsSync(file)) return null
  try {
    const parsed = EvalRunRecordSchema.safeParse(JSON.parse(fs.readFileSync(file, 'utf8')))
    return parsed.success ? parsed.data as EvalRunRecord : null
  } catch {
    return null
  }
}

function saveRecord(outDir: string, record: EvalRunRecord): void {
  atomicWriteJson(recordPathFor(outDir, record.taskId, record.arm, record.rep), record)
}

async function runArmA(task: EvalTask, rep: number, client: LLMClient, model: string, policy: BudgetPolicy, baseSeed: number, signal?: AbortSignal): Promise<EvalRunRecord> {
  const startedAt = nowIso()
  const budget = new BudgetManager(policy)
    const ctx = briefToPromptContext(task)
  const runId = `eval_${task.taskId}_A_r${rep}`
  const res = await callPlanPrompt(client, budget, runId, model, PLAN_A_PROMPT, ctx, { kind: 'eval_plan_a', taskId: task.taskId, runIndex: rep - 1 }, seedFor(baseSeed, task.taskId, 'A', rep), 0.2, signal)
  const slots: EvalDisplaySlot[] = []
  if (res.parsed) for (const raw of res.parsed.alternatives.slice(0, 3)) { const s = alternativeToSlot(raw, (slots.length + 1) as 1 | 2 | 3); if (s) slots.push(s) }
  return {
    taskId: task.taskId, category: task.category, arm: 'A', rep, runId, status: res.ok ? 'ok' : 'failed', provider: client.provider, model,
    output: { planMarkdown: res.parsed?.planMarkdown ?? '', slots }, usage: usageFromBudget(budget),
    ...(res.error ? { error: res.error } : {}), startedAt, finishedAt: nowIso(),
  }
}

async function runArmB(task: EvalTask, rep: number, client: LLMClient, model: string, policy: BudgetPolicy, baseSeed: number, bCalls: number, reps: number, signal?: AbortSignal): Promise<EvalRunRecord> {
  const startedAt = nowIso()
  const budget = new BudgetManager(policy)
  const ctx = briefToPromptContext(task)
  const runId = `eval_${task.taskId}_B_r${rep}`
  const priorResults: unknown[] = []
  const errors: string[] = []
  for (let j = 0; j < bCalls; j += 1) {
    const idx = (rep - 1) * bCalls + j + 1
    const res = await callPlanPrompt(client, budget, runId, model, PLAN_B_PROMPT, ctx, { kind: 'eval_plan_b', taskId: task.taskId, runIndex: idx - 1, INDEX: String(idx), TOTAL: String(bCalls * reps) }, seedFor(baseSeed, task.taskId, 'B', rep, j), 0.2, signal)
    if (res.ok && res.parsed) priorResults.push({ planMarkdown: res.parsed.planMarkdown, alternatives: res.parsed.alternatives })
    else errors.push(`B generation ${j + 1}: ${res.error ?? 'invalid output'}`)
  }
  if (priorResults.length === 0) {
    return { taskId: task.taskId, category: task.category, arm: 'B', rep, runId, status: 'failed', provider: client.provider, model, output: { planMarkdown: '', slots: [] }, usage: usageFromBudget(budget), error: errors.join(' | '), startedAt, finishedAt: nowIso() }
  }
  const synth = await callPlanPrompt(client, budget, runId, model, PLAN_B_SYNTH_PROMPT, ctx, { kind: 'eval_plan_b_synth', taskId: task.taskId, priorResults }, seedFor(baseSeed, task.taskId, 'B', rep, 'synth'), 0.1, signal)
  const slots: EvalDisplaySlot[] = []
  if (synth.parsed) for (const raw of synth.parsed.alternatives.slice(0, 3)) { const s = alternativeToSlot(raw, (slots.length + 1) as 1 | 2 | 3); if (s) slots.push(s) }
  const status: EvalRunRecord['status'] = synth.ok && errors.length === 0 ? 'ok' : synth.ok ? 'incomplete' : 'failed'
  return {
    taskId: task.taskId, category: task.category, arm: 'B', rep, runId, status, provider: client.provider, model,
    output: { planMarkdown: synth.parsed?.planMarkdown ?? '', slots }, usage: usageFromBudget(budget),
    ...(errors.length > 0 || synth.error ? { error: [...errors, ...(synth.error ? [`synthesis: ${synth.error}`] : [])].join(' | ') } : {}), startedAt, finishedAt: nowIso(),
  }
}

function candidateToSlot(c: z.infer<typeof CandidateSetSchema>['candidates'][number], slotIndex: 1 | 2 | 3): EvalDisplaySlot {
  return {
    slotIndex, title: c.title, mechanism: c.mechanism, rationale: c.rationale,
    assumptions: c.assumptions.map((a) => a.text), experiment: c.firstExperiment, evidence: c.expectedEvidence,
    passCriteria: c.passCriteria, stopSignal: c.stopSignal, benefits: c.expectedBenefit, tradeoffs: c.tradeoffs, risks: c.riskNotes,
  }
}

async function runArmC(task: EvalTask, rep: number, outDir: string, client: LLMClient, model: string, policy: BudgetPolicy, baseSeed: number, signal?: AbortSignal): Promise<EvalRunRecord> {
  const startedAt = nowIso()
  const runId = getRunIdForC(outDir, task.taskId, rep)
  const runDirName = `runs/${task.taskId}/C/rep${rep}`
  const runDir = path.join(outDir, runDirName)
  const e = { provider: 'mock' as ProviderSelector, client, model, runsRoot: outDir }
  try {
    const created = createRunContext({ runsRoot: outDir, runDirName, briefMarkdown: task.briefMarkdown, planText: task.planMarkdown, briefLabel: 'brief.md', budgetPolicy: policy })
    confirmRunContext(created.runDir, { confirmedBy: `eval-fixture:${task.taskId}`, channel: 'eval-fixture', statement: `预注册评测夹具 ${task.taskId} v${task.fixtureVersion}：任务资料在夹具冻结时确认；运行器不代替实时人类批准。` })
    const explored = await exploreRun(created.runDir, { ...e, seed: seedFor(baseSeed, task.taskId, 'C', rep, 'explore'), ...(signal ? { signal } : {}) })
    if (explored.candidateSet.status !== 'complete') {
      return { taskId: task.taskId, category: task.category, arm: 'C', rep, runId: explored.manifest.runId, status: 'incomplete', provider: client.provider, model: explored.candidateSet.provenance.model, output: { planMarkdown: task.planMarkdown, slots: [] }, usage: usageFromBudget(new BudgetManager(policy, explored.manifest.budget.totals)), error: explored.candidateSet.incompleteReason ?? 'candidate set incomplete', startedAt, finishedAt: nowIso() }
    }
    const reviewed = await reviewRun(created.runDir, { ...e, seed: seedFor(baseSeed, task.taskId, 'C', rep, 'review'), ...(signal ? { signal } : {}) })
    if (reviewed.reviewSet.status !== 'complete' || !reviewed.selection) {
      return { taskId: task.taskId, category: task.category, arm: 'C', rep, runId: reviewed.manifest.runId, status: 'incomplete', provider: client.provider, model: reviewed.reviewSet.provenance.model, output: { planMarkdown: task.planMarkdown, slots: [] }, usage: usageFromBudget(new BudgetManager(policy, reviewed.manifest.budget.totals)), error: `review partial; missing ${reviewed.reviewSet.missingCandidateIds.join(',')}`, startedAt, finishedAt: nowIso() }
    }
    const candidateSet = CandidateSetSchema.parse(readJsonFile(path.join(created.runDir, 'candidates.json')))
    const selection = reviewed.selection
    const selectedCandidates = selection.selectedCandidateIds.map((id) => candidateSet.candidates.find((c) => c.candidateId === id)).filter((c): c is CandidateSet['candidates'][number] => Boolean(c))
    const slots = selectedCandidates.slice(0, 3).map((c, i) => candidateToSlot(c, (i + 1) as 1 | 2 | 3))
    let planMarkdown = task.planMarkdown
    let status: EvalRunRecord['status'] = 'ok'
    let error: string | undefined
    if (selection.selectedCandidateIds.length > 0) {
      const merged = mergeRun(created.runDir, { select: selection.selectedCandidateIds, runsRoot: outDir }, { throwOnBlocked: false })
      if (merged.delta.status === 'ready') planMarkdown = fs.readFileSync(path.join(created.runDir, 'plan.proposed.md'), 'utf8')
      else { status = 'failed'; error = `merge blocked: ${merged.delta.conflicts.map((c) => c.code).join(',')}` }
      const finalManifest = merged.manifest
      return { taskId: task.taskId, category: task.category, arm: 'C', rep, runId: finalManifest.runId, status, provider: client.provider, model: reviewed.reviewSet.provenance.model, output: { planMarkdown, slots }, usage: usageFromBudget(new BudgetManager(policy, finalManifest.budget.totals)), ...(error ? { error } : {}), startedAt, finishedAt: nowIso() }
    }
    return { taskId: task.taskId, category: task.category, arm: 'C', rep, runId: reviewed.manifest.runId, status, provider: client.provider, model: reviewed.reviewSet.provenance.model, output: { planMarkdown, slots: [] }, usage: usageFromBudget(new BudgetManager(policy, reviewed.manifest.budget.totals)), startedAt, finishedAt: nowIso() }
  } catch (caught) {
    // Preserve actual accounting (requests/tokens already spent) when a manifest is readable.
    let recoveredRunId = runId
    let recoveredModel = model
    let usage: EvalRunRecord['usage'] = { totalTokens: null, inputTokens: null, outputTokens: null, costUsd: null, requests: 0, retries: 0, allUsageKnown: false, costStatus: 'unavailable' }
    try {
      const manifestFile = path.join(runDir, 'manifest.json')
      if (fs.existsSync(manifestFile)) {
        const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8')) as { runId?: string; provider?: { model?: string } | null; budget?: { totals?: unknown } }
        if (typeof m.runId === 'string') recoveredRunId = m.runId
        if (m.provider && typeof m.provider.model === 'string') recoveredModel = m.provider.model
        if (m.budget && m.budget.totals) usage = usageFromBudget(new BudgetManager(policy, m.budget.totals as BudgetTotals))
      }
    } catch { /* keep conservative unavailable usage */ }
    return { taskId: task.taskId, category: task.category, arm: 'C', rep, runId: recoveredRunId, status: 'failed', provider: client.provider, model: recoveredModel, output: { planMarkdown: task.planMarkdown, slots: [] }, usage, error: (caught as Error).message, startedAt, finishedAt: nowIso() }
  }
}

function getRunIdForC(outDir: string, taskId: string, rep: number): string {
  const file = path.join(outDir, 'runs', taskId, 'C', `rep${rep}`, 'manifest.json')
  if (fs.existsSync(file)) {
    try {
      return (JSON.parse(fs.readFileSync(file, 'utf8')) as { runId?: string }).runId ?? `eval_${taskId}_C_r${rep}`
    } catch { /* ignore */ }
  }
  return `eval_${taskId}_C_r${rep}`
}

export async function runEvaluation(options: RunEvaluationOptions): Promise<RunEvaluationResult> {
  const outDir = path.resolve(options.outDir)
  ensureDir(outDir)
  const mode = options.mode
  if (mode !== 'smoke' && mode !== 'poc' && mode !== 'experiment') throw new ValidationError('eval mode must be smoke, poc or experiment', undefined, 'EVAL_MODE_INVALID')
  const protocolFile = options.protocolPath ?? (mode === 'poc' ? POC_PROTOCOL_DEFAULT : PROTOCOL_PATH_DEFAULT)
  const protocol = parseProtocol(protocolFile)
  const testsDir = options.tasksDir ?? (mode === 'smoke' ? PILOT_TASKS_DEFAULT : mode === 'poc' ? (typeof protocol.raw.taskSet === 'string' ? protocol.raw.taskSet : PILOT_TASKS_DEFAULT) : FORMAL_TASKS_DEFAULT)
  const tasks = loadTasks(resolvePackagePath(testsDir))
  let reps: number
  let policy: BudgetPolicy = protocol.budgetPolicy
  const bCalls = protocol.bCalls

  if (mode === 'experiment' || mode === 'poc') {
    const raw = protocol.raw
    const approvedBy = (raw.approvedBy ?? {}) as Record<string, unknown>
    const frozenAtOk = typeof raw.frozenAt === 'string' && raw.frozenAt.trim() !== '' && !Number.isNaN(Date.parse(raw.frozenAt))
    const approvalsOk = typeof approvedBy.projectOwner === 'string' && approvedBy.projectOwner.trim() !== '' && typeof approvedBy.evaluationLead === 'string' && approvedBy.evaluationLead.trim() !== '' && raw.approved === true && frozenAtOk
    if (!approvalsOk) {
      throw new AuthorizationError('PROTOCOL_NOT_APPROVED', `${mode === 'poc' ? 'PoC 试点' : '正式评测'}协议尚未由项目负责人与评测负责人批准并冻结（approved=false 或缺少批准人/frozenAt）；拒绝启动 ${mode}。任何自动化流程都不得代签。`)
    }
    if (mode === 'experiment' && protocol.protocolId !== 'plandivergence-formal-v1') {
      throw new ValidationError('experiment mode requires the formal protocol plandivergence-formal-v1', { protocolId: protocol.protocolId }, 'EVAL_PROTOCOL_MISMATCH')
    }
    if (mode === 'poc' && protocol.protocolId !== 'plandivergence-poc-v1') {
      throw new ValidationError('poc mode requires the PoC protocol plandivergence-poc-v1 (formal protocol is only for --mode experiment)', { protocolId: protocol.protocolId }, 'EVAL_PROTOCOL_MISMATCH')
    }
    if (options.provider === 'mock' || (options.client && options.client.provider === 'mock')) {
      throw new ConflictError('MOCK_NOT_EVIDENCE', 'Mock 运行不得用作正式 effect experiment；--mode experiment 需要真实模型提供方与显式授权')
    }
    const allowReal = options.allowReal === true || options.authorizeReal === true || options.client !== undefined
    if (!allowReal) throw new AuthorizationError('REAL_CALLS_NOT_AUTHORIZED', 'formal experiment performs paid remote model calls; pass --authorize-real or configure host authorization')
    reps = options.reps ?? protocol.reps
    if (reps !== protocol.reps) throw new ValidationError(`formal experiment repetitions are fixed to ${protocol.reps} by the approved protocol`, { reps }, 'EVAL_PROTOCOL_MISMATCH')
    const expectedRuns = tasks.length * 3 * reps
    if (mode === 'experiment') {
      if (tasks.length !== 12 || expectedRuns !== 108) throw new ValidationError(`formal experiment requires 12 tasks × 3 arms × 3 reps = 108 runs (got ${tasks.length} tasks, ${reps} reps)`, undefined, 'EVAL_PROTOCOL_MISMATCH')
    } else {
      const expectedPocRuns = protocol.tasksCount * 3 * protocol.reps
      if (tasks.length !== protocol.tasksCount || expectedRuns !== expectedPocRuns) throw new ValidationError(`PoC protocol requires ${protocol.tasksCount} tasks × 3 arms × ${protocol.reps} reps = ${expectedPocRuns} runs (got ${tasks.length} tasks, ${reps} reps)`, undefined, 'EVAL_PROTOCOL_MISMATCH')
    }
  } else {
    reps = options.reps ?? 1
    if (reps < 1 || !Number.isInteger(reps)) throw new ValidationError('--reps must be a positive integer', undefined, 'EVAL_ARGUMENT_INVALID')
    if (options.provider !== 'mock' && !(options.client && options.client.provider === 'mock')) {
      if (!(options.allowReal === true || options.authorizeReal === true)) throw new AuthorizationError('REAL_CALLS_NOT_AUTHORIZED', 'non-mock smoke run performs remote calls and requires explicit authorization; use --provider mock for offline smoke')
    }
    policy = { ...policy, ...SmokeBudgetOverride }
  }

  let client: LLMClient
  let model: string
  if (options.client) {
    client = options.client
    model = options.model ?? 'injected-model'
  } else {
    const built = buildClient({
      provider: options.provider,
      allowReal: options.allowReal === true || options.authorizeReal === true,
      ...(options.model ? { model: options.model } : {}),
      ...(options.baseUrl ? { baseUrl: options.baseUrl } : {}),
      ...(options.env ? { env: options.env } : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    })
    client = built.client
    model = built.model
  }
  const evidenceType: RunEvaluationResult['evidenceType'] = client.provider === 'mock' ? 'mock_only' : 'real'
  if ((mode === 'experiment' || mode === 'poc') && client.provider === 'mock') {
    throw new ConflictError('MOCK_NOT_EVIDENCE', 'the configured provider resolved to the offline mock; mock runs cannot be used as formal effect evidence')
  }
  const baseSeed = options.baseSeed ?? 20261224
  const resume = options.resume !== false
  const records: EvalRunRecord[] = []
  let stoppedReason: string | undefined
  const totalOrder: Array<{ task: EvalTask; arm: EvalArm; rep: number }> = []
  for (const task of tasks) {
    for (const rep of Array.from({ length: reps }, (_, i) => i + 1)) {
      for (const arm of ['A', 'B', 'C'] as const) totalOrder.push({ task, arm, rep })
    }
  }
  for (const { task, arm, rep } of totalOrder) {
    if (options.signal?.aborted) { stoppedReason = 'cancelled by caller'; break }
    const file = recordPathFor(outDir, task.taskId, arm, rep)
    if (resume) {
      const existing = existingRecord(file)
      if (existing) { records.push(existing); continue }
    }
    if (options.maxTotalCostUsd !== undefined) {
      const knownCost = records.reduce((s, r) => s + (r.usage.costUsd ?? 0), 0)
      if (knownCost >= options.maxTotalCostUsd) { stoppedReason = `total cost guard reached ($${options.maxTotalCostUsd}); remaining runs were not started`; break }
    }
    let record: EvalRunRecord
    if (arm === 'A') record = await runArmA(task, rep, client, model, policy, baseSeed, options.signal)
    else if (arm === 'B') record = await runArmB(task, rep, client, model, policy, baseSeed, bCalls, reps, options.signal)
    else record = await runArmC(task, rep, outDir, client, model, policy, baseSeed, options.signal)
    saveRecord(outDir, record)
    records.push(record)
  }
  // Sort deterministically for output.
  records.sort((a, b) => a.taskId.localeCompare(b.taskId) || a.arm.localeCompare(b.arm) || a.rep - b.rep)
  const runsFile = path.join(outDir, 'runs.json')
  atomicWriteJson(runsFile, records)
  const blind = buildBlindPackets(records, baseSeed)
  atomicWriteJson(path.join(outDir, 'blind.packets.json'), blind.packets)
  atomicWriteJson(path.join(outDir, 'blind.mapping.private.json'), blind.mapping)
  const report = analyzeEvaluation(records, [], { protocolId: protocol.protocolId, reps, protocolRole: mode === 'poc' ? 'poc' : mode === 'experiment' ? 'formal' : 'other', ...(mode === 'experiment' || mode === 'poc' ? { seed: baseSeed } : {}) })
  const reportFile = path.join(outDir, 'analysis', 'no-ratings-report.json')
  ensureDir(path.dirname(reportFile))
  atomicWriteJson(reportFile, report)
  atomicWriteJson(path.join(outDir, 'analysis', 'no-ratings-report.md.txt'), renderReportMarkdown(report))
  const summaryFile = path.join(outDir, 'summary.json')
  const summary = {
    schemaVersion: '1.0.0', mode, status: stoppedReason ? 'stopped_early' : 'completed', ...(stoppedReason ? { stoppedReason } : {}),
    evidenceType, provider: client.provider, model, generatedAt: nowIso(), taskCount: tasks.length, reps, arms: ['A', 'B', 'C'],
    expectedRuns: totalOrder.length, completedRecords: records.length, okRuns: records.filter((r) => r.status === 'ok').length, failedOrIncomplete: records.filter((r) => r.status !== 'ok').length,
    policy: { ...policy, pricing: policy.pricing }, note: mode === 'smoke' ? 'Smoke 冒烟运行只验证评测流程可执行；Mock 结果不构成真实模型效果证据。' : mode === 'poc' ? 'PoC 试点结果仅用于核心价值门（G1P），不替代正式 G4 效果门；须完成双人盲评与独立评审才可形成结论。' : '若提供方为真实模型，仍须完成双人盲评与独立门禁签署才可形成效果结论。',
    files: { runs: 'runs.json', blindPackets: 'blind.packets.json', blindMapping: 'blind.mapping.private.json', report: 'analysis/no-ratings-report.json' },
  }
  atomicWriteJson(summaryFile, summary)
  return { mode, outDir, status: stoppedReason ? 'stopped_early' : 'completed', provider: client.provider, model, evidenceType, taskCount: tasks.length, reps, runs: records, runsFile, summaryFile, reportFile, report, ...(stoppedReason ? { stoppedReason } : {}) }
}

/** Load an adjudicated blind-ratings file into typed slot ratings. */
export function loadRatingsFile(file: string, mapping?: Record<string, { taskId: string; arm: EvalArm; rep: number }>): EvalSlotRating[] {
  if (!fs.existsSync(file)) throw new ValidationError(`ratings file not found: ${file}`, undefined, 'EVAL_RATINGS_MISSING')
  let parsed: unknown
  try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { throw new ValidationError('ratings file is not valid JSON', { file }, 'EVAL_RATINGS_INVALID') }
  const items = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' && Array.isArray((parsed as { ratings?: unknown }).ratings) ? (parsed as { ratings: unknown[] }).ratings : null)
  if (!items) throw new ValidationError('ratings file must be an array or { "ratings": [...] }', undefined, 'EVAL_RATINGS_INVALID')
  const out: EvalSlotRating[] = []
  const seen = new Set<string>()
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') throw new ValidationError('rating item must be an object', undefined, 'EVAL_RATINGS_INVALID')
    const r = raw as Record<string, unknown>
    let taskId = typeof r.taskId === 'string' ? r.taskId : undefined
    let arm = r.arm === 'A' || r.arm === 'B' || r.arm === 'C' ? r.arm as EvalArm : undefined
    let rep = typeof r.rep === 'number' && Number.isInteger(r.rep) && r.rep >= 1 ? r.rep : undefined
    if ((!taskId || !arm || !rep) && typeof r.itemId === 'string' && mapping) {
      const m = mapping[r.itemId]
      if (m) { taskId = m.taskId; arm = m.arm; rep = m.rep }
    }
    if (!taskId || !arm || !rep) throw new ValidationError('rating item is missing taskId/arm/rep (or a known itemId)', { raw: r }, 'EVAL_RATINGS_INVALID')
    const slotIndex = r.slotIndex === 1 || r.slotIndex === 2 || r.slotIndex === 3 ? r.slotIndex : null
    if (!slotIndex) throw new ValidationError('rating slotIndex must be 1, 2 or 3', undefined, 'EVAL_RATINGS_INVALID')
    const usefulness = r.usefulness === null || r.usefulness === undefined ? null : Number(r.usefulness)
    if (usefulness !== null && (!Number.isInteger(usefulness) || usefulness < 1 || usefulness > 5)) throw new ValidationError('usefulness must be 1..5 or null', { raw: r }, 'EVAL_RATINGS_INVALID')
    if (typeof r.validDirection !== 'boolean') throw new ValidationError('validDirection must be boolean', undefined, 'EVAL_RATINGS_INVALID')
    const claims = r.unlabeledFactClaims === null || r.unlabeledFactClaims === undefined ? null : Number(r.unlabeledFactClaims)
    if (claims !== null && (!Number.isInteger(claims) || claims < 0)) throw new ValidationError('unlabeledFactClaims must be a non-negative integer or null', undefined, 'EVAL_RATINGS_INVALID')
    const key = `${taskId}|${arm}|${rep}|${slotIndex}`
    if (seen.has(key)) throw new ValidationError(`duplicate rating for ${key}`, { key }, 'EVAL_RATINGS_DUPLICATE')
    seen.add(key)
    out.push({ taskId, arm, rep, slotIndex, usefulness, validDirection: r.validDirection, unlabeledFactClaims: claims })
  }
  return out
}

export function analyzeEvaluationDirectory(outDirInput: string, options: { ratingsFiles?: string[]; reviewerRatingsFiles?: Array<{ reviewerId: string; file: string }>; resamples?: number; seed?: number } = {}): { report: EvaluationReport; markdown: string } {
  const outDir = path.resolve(outDirInput)
  const runsFile = path.join(outDir, 'runs.json')
  if (!fs.existsSync(runsFile)) throw new ValidationError(`results directory has no runs.json: ${outDir}`, undefined, 'EVAL_RESULTS_MISSING')
  const runs = z.array(EvalRunRecordSchema).parse(JSON.parse(fs.readFileSync(runsFile, 'utf8'))) as unknown as EvalRunRecord[]
  const summary = fs.existsSync(path.join(outDir, 'summary.json')) ? JSON.parse(fs.readFileSync(path.join(outDir, 'summary.json'), 'utf8')) as { reps?: number; mode?: string } : {}
  const mappingFile = path.join(outDir, 'blind.mapping.private.json')
  const mapping = fs.existsSync(mappingFile) ? JSON.parse(fs.readFileSync(mappingFile, 'utf8')) as Record<string, { taskId: string; arm: EvalArm; rep: number }> : undefined
  const ratings: EvalSlotRating[] = []
  const seenRatingKeys = new Set<string>()
  for (const file of options.ratingsFiles ?? []) {
    for (const r of loadRatingsFile(path.resolve(file), mapping)) {
      const key = `${r.taskId}|${r.arm}|${r.rep}|${r.slotIndex}`
      if (seenRatingKeys.has(key)) throw new ValidationError(`duplicate rating for ${key} across --ratings files`, { key }, 'EVAL_RATINGS_DUPLICATE')
      seenRatingKeys.add(key)
      ratings.push(r)
    }
  }
  const reviewerRatings = (options.reviewerRatingsFiles ?? []).map((entry) => ({ reviewerId: entry.reviewerId, ratings: loadRatingsFile(path.resolve(entry.file), mapping) }))
  const reps = summary.reps ?? (runs.length > 0 ? Math.max(...runs.map((r) => r.rep)) : 3)
  const protocolFile = path.join(resolvePackagePath(PROTOCOL_PATH_DEFAULT))
  let protocolId: string | null = null
  let protocolRole: 'poc' | 'formal' | 'other' = 'other'
  let comparabilityMaxRelativeTokenDiff: number | undefined
  let bootOpts: Record<string, number> = {}
  if (fs.existsSync(protocolFile)) {
    const raw = JSON.parse(fs.readFileSync(protocolFile, 'utf8')) as Record<string, unknown>
    protocolId = typeof raw.protocolId === 'string' ? raw.protocolId : null
    const gates = raw.gates as { B?: Record<string, unknown> } | undefined
    const gateBTolerance = gates?.B?.comparabilityMaxRelativeTokenDiff ?? gates?.B?.maxRelativeTokenDiffBvsC
    if (typeof gateBTolerance === 'number') comparabilityMaxRelativeTokenDiff = gateBTolerance
    if (raw.kind === 'poc' || protocolId === 'plandivergence-poc-v1') protocolRole = 'poc'
    else if (protocolId === 'plandivergence-formal-v1') protocolRole = 'formal'
    const analysis = raw.analysis as { bootstrap?: { resamples?: number; seed?: number }; gateB?: Record<string, number> } | undefined
    bootOpts = {
      ...(analysis?.bootstrap?.resamples ? { resamples: analysis.bootstrap.resamples } : {}),
      ...(analysis?.bootstrap?.seed !== undefined ? { seed: analysis.bootstrap.seed } : {}),
      ...(analysis?.gateB?.usefulnessGainMinPoints !== undefined ? { gainMinPoints: analysis.gateB.usefulnessGainMinPoints } : {}),
      ...(analysis?.gateB?.costRatioUpperForGain !== undefined ? { costRatioUpperForGain: analysis.gateB.costRatioUpperForGain } : {}),
      ...(analysis?.gateB?.costRatioMaxForSavings !== undefined ? { costRatioMaxForSavings: analysis.gateB.costRatioMaxForSavings } : {}),
      ...(analysis?.gateB?.usefulnessNonInferiorityMinPoints !== undefined ? { nonInferiorityMinPoints: analysis.gateB.usefulnessNonInferiorityMinPoints } : {}),
      ...(analysis?.gateB?.minComparableTasks !== undefined ? { minComparableTasks: analysis.gateB.minComparableTasks } : {}),
      ...(analysis?.gateB?.requiresValidBootstrapSampleShare !== undefined ? { minValidShare: analysis.gateB.requiresValidBootstrapSampleShare } : {}),
    }
  }
  if (summary.mode === 'smoke') protocolRole = 'other'
  else if (summary.mode === 'poc') protocolRole = 'poc'
  else if (summary.mode === 'experiment') protocolRole = 'formal'
  const report = analyzeEvaluation(runs, ratings, {
    protocolId, protocolRole, reps, ...bootOpts,
    ...(comparabilityMaxRelativeTokenDiff !== undefined ? { comparabilityMaxRelativeTokenDiff } : {}),
    ...(reviewerRatings.length > 0 ? { reviewerRatings } : {}),
    ...(options.resamples !== undefined ? { resamples: options.resamples } : {}),
    ...(options.seed !== undefined ? { seed: options.seed } : {}),
  })
  return { report, markdown: renderReportMarkdown(report) }
}

export { hashText, ReviewSetSchema, SelectionSchema, PlanDeltaSchema }
