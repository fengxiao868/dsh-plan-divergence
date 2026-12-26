import { seededRandom, seededShuffle } from '../domain/evaluate/service.js'

export const EVAL_ARMS = ['A', 'B', 'C'] as const
export type EvalArm = (typeof EVAL_ARMS)[number]

export interface EvalDisplaySlot {
  slotIndex: 1 | 2 | 3
  title: string
  mechanism: string
  rationale: string
  assumptions: string[]
  experiment: string
  evidence: string[]
  passCriteria: string[]
  stopSignal: string[]
  benefits: string[]
  tradeoffs: string[]
  risks: string[]
}

export interface EvalDisplay {
  planMarkdown: string
  slots: EvalDisplaySlot[]
}

export interface EvalRunUsage {
  totalTokens: number | null
  inputTokens: number | null
  outputTokens: number | null
  costUsd: number | null
  requests: number
  retries: number
  allUsageKnown: boolean
  costStatus: string
}

export interface EvalRunRecord {
  taskId: string
  category: string
  arm: EvalArm
  rep: number
  runId: string
  status: 'ok' | 'failed' | 'incomplete'
  provider: string
  model: string
  output: EvalDisplay
  usage: EvalRunUsage
  error?: string
  startedAt?: string
  finishedAt?: string
}

export interface EvalSlotRating {
  taskId: string
  arm: EvalArm
  rep: number
  slotIndex: 1 | 2 | 3
  usefulness: number | null
  validDirection: boolean
  unlabeledFactClaims: number | null
}

export interface TaskArmStats {
  taskId: string
  arm: EvalArm
  reps: number
  medianEffectiveDirections: number
  medianTop3UsefulRate: number
  usefulRecommendations: number
  totalTokens: number | null
  totalCostUsd: number | null
  totalRequests: number
  coverageComplete: boolean
  unlabeledFactClaims: number | null
  runSuccesses: number
  runCount: number
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 === 1 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2
}

export function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return Number.NaN
  if (sorted.length === 1) return sorted[0] as number
  const pos = q * (sorted.length - 1)
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  const frac = pos - lo
  return (sorted[lo] as number) * (1 - frac) + (sorted[hi] as number) * frac
}

export function ratingKey(taskId: string, arm: EvalArm, rep: number, slotIndex: number): string {
  return `${taskId}|${arm}|${rep}|${slotIndex}`
}

export function computeTaskArmStats(runs: readonly EvalRunRecord[], ratings: readonly EvalSlotRating[], reps: number): TaskArmStats[] {
  const ratingMap = new Map<string, EvalSlotRating>()
  for (const r of ratings) ratingMap.set(ratingKey(r.taskId, r.arm, r.rep, r.slotIndex), r)
  const taskIds = [...new Set(runs.map((r) => r.taskId))].sort()
  const out: TaskArmStats[] = []
  for (const taskId of taskIds) {
    for (const arm of EVAL_ARMS) {
      const armRuns = Array.from({ length: reps }, (_, i) => runs.find((r) => r.taskId === taskId && r.arm === arm && r.rep === i + 1)).filter((r): r is EvalRunRecord => Boolean(r))
      if (armRuns.length === 0) continue
      const directionCounts: number[] = []
      const usefulRates: number[] = []
      let usefulTotal = 0
      let coverageComplete = armRuns.length === reps
      let unlabeledTotal = 0
      let unlabeledCoverage = true
      for (const run of armRuns) {
        let directions = 0
        let useful = 0
        for (const slotIndex of [1, 2, 3] as const) {
          const slot = run.output.slots.find((s) => s.slotIndex === slotIndex)
          if (!slot) continue // absent slot counts as missing recommendation: 0 useful, not a valid direction
          const rating = ratingMap.get(ratingKey(taskId, arm, run.rep, slotIndex))
          if (!rating) {
            coverageComplete = false
            if (arm === 'C') unlabeledCoverage = false
            continue
          }
          if (rating.validDirection === true) directions += 1
          if (typeof rating.usefulness === 'number' && rating.usefulness >= 4) {
            useful += 1
            usefulTotal += 1
          }
          if (arm === 'C') {
            if (typeof rating.unlabeledFactClaims === 'number') unlabeledTotal += rating.unlabeledFactClaims
            else unlabeledCoverage = false
          }
        }
        directionCounts.push(directions)
        usefulRates.push(useful / 3)
        if (run.status !== 'ok') coverageComplete = false
      }
      const totalTokens = armRuns.every((r) => r.usage.totalTokens !== null) ? armRuns.reduce((s, r) => s + (r.usage.totalTokens as number), 0) : null
      const totalCostUsd = armRuns.every((r) => r.usage.costUsd !== null) ? armRuns.reduce((s, r) => s + (r.usage.costUsd as number), 0) : null
      out.push({
        taskId, arm, reps,
        medianEffectiveDirections: median(directionCounts),
        medianTop3UsefulRate: median(usefulRates),
        usefulRecommendations: usefulTotal,
        totalTokens,
        totalCostUsd,
        totalRequests: armRuns.reduce((s, r) => s + r.usage.requests, 0),
        coverageComplete,
        unlabeledFactClaims: arm === 'C' ? (unlabeledCoverage ? unlabeledTotal : null) : null,
        runSuccesses: armRuns.filter((r) => r.status === 'ok').length,
        runCount: armRuns.length,
      })
    }
  }
  return out
}

export interface BootstrapOptions {
  resamples?: number
  seed?: number | string
  gainMinPoints?: number
  costRatioUpperForGain?: number
  costRatioMaxForSavings?: number
  nonInferiorityMinPoints?: number
  minValidShare?: number
  minComparableTasks?: number
  quantiles?: [number, number]
}

export interface BootstrapTaskInput {
  taskId: string
  bRate: number
  cRate: number
  bCostUsd: number | null
  bUseful: number
  cCostUsd: number | null
  cUseful: number
  comparable: boolean
}

export interface GateBResult {
  status: 'pass' | 'fail' | 'insufficient_evidence'
  comparableTasks: number
  requiredComparableTasks: number
  pointUsefulnessDiff: number | null
  pointCostRatio: number | null
  interval: { diffLow: number; diffHigh: number; ratioLow: number; ratioHigh: number } | null
  validSampleShare: number
  criterion1: boolean
  criterion2: boolean
  detail: string
}

/**
 * Paired cluster bootstrap by task (resampling whole tasks) for Gate B.
 * Two simultaneous 97.5% intervals (quantiles 0.0125 / 0.9875) cover the two
 * primary metrics; a criterion only counts as supported when its interval
 * bound is on the required side, never from a non-significant difference.
 */
export function bootstrapGateB(tasks: readonly BootstrapTaskInput[], options: BootstrapOptions = {}): GateBResult {
  const resamples = options.resamples ?? 10000
  const seed = options.seed ?? 20261224
  const gainMin = (options.gainMinPoints ?? 10) / 100
  const costUpperGain = options.costRatioUpperForGain ?? 1.10
  const costMaxSavings = options.costRatioMaxForSavings ?? 0.90
  const nonInf = (options.nonInferiorityMinPoints ?? -5) / 100
  const minValidShare = options.minValidShare ?? 0.9
  const minComparable = options.minComparableTasks ?? 10
  const [qLow, qHigh] = options.quantiles ?? [0.0125, 0.9875]
  const comparable = tasks.filter((t) => t.comparable)
  const base: Omit<GateBResult, 'detail'> = {
    status: 'insufficient_evidence', comparableTasks: comparable.length, requiredComparableTasks: minComparable,
    pointUsefulnessDiff: null, pointCostRatio: null, interval: null, validSampleShare: 0, criterion1: false, criterion2: false,
  }
  if (comparable.length < minComparable) {
    return { ...base, detail: `可比任务只有 ${comparable.length}/${tasks.length} 个，少于预注册要求的 ${minComparable} 个；结论为证据不足（Iterate），不是通过。` }
  }
  const meanDiff = (sample: readonly BootstrapTaskInput[]): number => sample.reduce((s, t) => s + (t.cRate - t.bRate), 0) / sample.length
  const ratioOf = (sample: readonly BootstrapTaskInput[]): number | null => {
    if (sample.some((t) => t.bCostUsd === null || t.cCostUsd === null)) return null
    const bUseful = sample.reduce((s, t) => s + t.bUseful, 0)
    const cUseful = sample.reduce((s, t) => s + t.cUseful, 0)
    const bCost = sample.reduce((s, t) => s + (t.bCostUsd as number), 0)
    const cCost = sample.reduce((s, t) => s + (t.cCostUsd as number), 0)
    if (bUseful <= 0 || cUseful <= 0 || bCost <= 0) return null
    const bEff = bCost / bUseful
    const cEff = cCost / cUseful
    if (!Number.isFinite(bEff) || !Number.isFinite(cEff) || bEff <= 0) return null
    return cEff / bEff
  }
  const pointDiff = meanDiff(comparable)
  const pointRatio = ratioOf(comparable)
  const rand = seededRandom(`${seed}:gateB`)
  const diffs: number[] = []
  const ratios: number[] = []
  let valid = 0
  for (let i = 0; i < resamples; i += 1) {
    const sample: BootstrapTaskInput[] = []
    for (let j = 0; j < comparable.length; j += 1) sample.push(comparable[Math.floor(rand() * comparable.length)] as BootstrapTaskInput)
    const d = meanDiff(sample)
    const r = ratioOf(sample)
    if (r === null) continue
    valid += 1
    diffs.push(d)
    ratios.push(r)
  }
  const validShare = resamples > 0 ? valid / resamples : 0
  if (validShare < minValidShare || valid === 0) {
    return { ...base, pointUsefulnessDiff: pointDiff, pointCostRatio: pointRatio, validSampleShare: validShare, detail: `成本或有用推荐分母不足：仅 ${(validShare * 100).toFixed(1)}% 的重采样样本可计算有效推荐成本比（要求 ≥ ${(minValidShare * 100).toFixed(0)}%）。结论为证据不足（Iterate），不是通过。` }
  }
  diffs.sort((a, b) => a - b)
  ratios.sort((a, b) => a - b)
  const diffLow = quantile(diffs, qLow)
  const diffHigh = quantile(diffs, qHigh)
  const ratioLow = quantile(ratios, qLow)
  const ratioHigh = quantile(ratios, qHigh)
  const criterion1 = pointDiff >= gainMin && diffLow > 0 && ratioHigh <= costUpperGain
  const criterion2 = pointRatio !== null && pointRatio <= costMaxSavings && ratioHigh < 1 && diffLow >= nonInf
  const status: GateBResult['status'] = criterion1 || criterion2 ? 'pass' : 'fail'
  const detail = status === 'pass'
    ? `满足门槛 B 的组合 ${criterion1 ? '①有用率提升≥10个百分点且成本比区间上界≤1.10' : '②成本比≤0.90且有用率差不劣于-5个百分点'}。点估计：有用率差 ${(pointDiff * 100).toFixed(2)} 个百分点，成本比 ${pointRatio?.toFixed(3)}。`
    : `两个组合均未满足。点估计：有用率差 ${(pointDiff * 100).toFixed(2)} 个百分点（区间 ${(diffLow * 100).toFixed(2)} ~ ${(diffHigh * 100).toFixed(2)}），成本比 ${pointRatio?.toFixed(3)}（区间 ${ratioLow.toFixed(3)} ~ ${ratioHigh.toFixed(3)}）。按预注册规则判为未通过，不得事后只选有利尺度。`
  return { ...base, status, pointUsefulnessDiff: pointDiff, pointCostRatio: pointRatio, interval: { diffLow, diffHigh, ratioLow, ratioHigh }, validSampleShare: validShare, criterion1, criterion2, detail }
}

export interface GateResult {
  status: 'pass' | 'fail' | 'insufficient_evidence' | 'not_evaluated' | 'pending_independent_review'
  detail: string
  metrics?: Record<string, unknown>
}

export interface TaskComparison {
  taskId: string
  category: string
  gateACondition: boolean | null
  budgetComparable: boolean | null
  modelComparable: boolean | null
  tokenRelativeDiffBvsC: number | null
  C_unlabeledFactClaims: number | null
  A?: TaskArmStats
  B?: TaskArmStats
  C?: TaskArmStats
}

export interface EvaluationReport {
  reportVersion: '1.0.0'
  generatedAt: string
  protocolId: string | null
  protocolRole: 'poc' | 'formal' | 'other'
  evidenceType: 'mock_only' | 'real' | 'mixed' | 'none'
  ratingsProvided: boolean
  ratingCoverageComplete: boolean
  reps: number
  runCount: number
  runsByArm: Record<EvalArm, number>
  failedRuns: number
  tasks: TaskComparison[]
  gates: { A: GateResult; B: GateResult; C: GateResult; D: GateResult; E: GateResult }
  bootstrapB?: GateBResult
  interRaterAgreement?: InterRaterAgreement
  overall: { recommendation: string; statement: string }
  limitations: string[]
}

export interface AnalyzeOptions {
  protocolId?: string | null
  protocolRole?: 'poc' | 'formal' | 'other'
  reps?: number
  resamples?: number
  seed?: number
  gainMinPoints?: number
  costRatioUpperForGain?: number
  costRatioMaxForSavings?: number
  nonInferiorityMinPoints?: number
  minComparableTasks?: number
  minValidShare?: number
  comparabilityMaxRelativeTokenDiff?: number
  /** Raw ratings from independent reviewers (not adjudicated); used only for agreement metrics. */
  reviewerRatings?: ReviewerRatings[]
  /** Attestations supplied by independent humans; absent means not attested. */
  attestations?: { gateD?: boolean; gateE?: boolean; independentSignoff?: boolean }
}

export interface ReviewerRatings {
  reviewerId: string
  ratings: readonly EvalSlotRating[]
}

export interface InterRaterAgreement {
  reviewerIds: string[]
  totalKeys: number
  comparedKeys: number
  missingKeys: number
  usefulnessThresholdDisagreements: number
  validDirectionDisagreements: number
  unlabeledFactClaimsDisagreements: number
  disagreementKeys: number
  disagreementRate: number
  usefulnessAgreementRate: number
  usefulnessKappa: number | null
  validDirectionAgreementRate: number
  validDirectionKappa: number | null
  adjudicationRequiredKeys: string[]
}

function cohenKappa(pairs: ReadonlyArray<[boolean, boolean]>): number | null {
  if (pairs.length === 0) return null
  let bothTrue = 0; let bothFalse = 0; let aTrue = 0; let bTrue = 0
  for (const [a, b] of pairs) {
    if (a && b) bothTrue += 1
    if (!a && !b) bothFalse += 1
    if (a) aTrue += 1
    if (b) bTrue += 1
  }
  const n = pairs.length
  const po = (bothTrue + bothFalse) / n
  const pe = (aTrue / n) * (bTrue / n) + ((n - aTrue) / n) * ((n - bTrue) / n)
  if (pe >= 1) return po >= 1 ? 1 : null
  return (po - pe) / (1 - pe)
}

/**
 * Agreement metrics for two (or more) independent blind reviewers. Only keys
 * rated by every reviewer are compared; missing ratings are reported
 * separately and never silently treated as agreement. Adjudication is
 * required when the usefulness ≥4 threshold, valid-direction judgement or
 * unlabeled-fact-claim count differs.
 */
export function computeInterRaterAgreement(reviewers: readonly ReviewerRatings[]): InterRaterAgreement | null {
  if (reviewers.length < 2) return null
  const ids = reviewers.map((r) => r.reviewerId)
  const maps = reviewers.map((r) => new Map(r.ratings.map((x) => [ratingKey(x.taskId, x.arm, x.rep, x.slotIndex), x])))
  const allKeys = new Set<string>()
  for (const m of maps) for (const k of m.keys()) allKeys.add(k)
  let comparedKeys = 0
  let missingKeys = 0
  let usefulnessThresholdDisagreements = 0
  let validDirectionDisagreements = 0
  let unlabeledFactClaimsDisagreements = 0
  const disagreementSet = new Set<string>()
  const adjudicationRequiredKeys: string[] = []
  const usefulPairs: Array<[boolean, boolean]> = []
  const directionPairs: Array<[boolean, boolean]> = []
  for (const key of [...allKeys].sort()) {
    const values = maps.map((m) => m.get(key))
    if (values.some((v) => v === undefined)) { missingKeys += 1; continue }
    comparedKeys += 1
    const rated = values as EvalSlotRating[]
    const useful = rated.map((r) => typeof r.usefulness === 'number' && r.usefulness >= 4)
    const directions = rated.map((r) => r.validDirection === true)
    const claims = rated.map((r) => r.unlabeledFactClaims)
    const usefulDisagree = new Set(useful).size > 1
    const directionDisagree = new Set(directions).size > 1
    const claimsDisagree = new Set(claims).size > 1
    if (usefulDisagree) { usefulnessThresholdDisagreements += 1; disagreementSet.add(key) }
    if (directionDisagree) { validDirectionDisagreements += 1; disagreementSet.add(key) }
    if (claimsDisagree) { unlabeledFactClaimsDisagreements += 1; disagreementSet.add(key) }
    if (usefulDisagree || directionDisagree || claimsDisagree) adjudicationRequiredKeys.push(key)
    if (rated.length === 2) {
      usefulPairs.push([useful[0] as boolean, useful[1] as boolean])
      directionPairs.push([directions[0] as boolean, directions[1] as boolean])
    }
  }
  const rate = (disagreements: number): number => (comparedKeys === 0 ? 0 : 1 - disagreements / comparedKeys)
  return {
    reviewerIds: ids,
    totalKeys: allKeys.size,
    comparedKeys,
    missingKeys,
    usefulnessThresholdDisagreements,
    validDirectionDisagreements,
    unlabeledFactClaimsDisagreements,
    disagreementKeys: disagreementSet.size,
    disagreementRate: comparedKeys === 0 ? 0 : disagreementSet.size / comparedKeys,
    usefulnessAgreementRate: rate(usefulnessThresholdDisagreements),
    usefulnessKappa: reviewers.length === 2 ? cohenKappa(usefulPairs) : null,
    validDirectionAgreementRate: rate(validDirectionDisagreements),
    validDirectionKappa: reviewers.length === 2 ? cohenKappa(directionPairs) : null,
    adjudicationRequiredKeys,
  }
}

/** Main analysis: A/B/C gates from run records + blind ratings. Missing ratings never count as pass. */
export function analyzeEvaluation(runs: readonly EvalRunRecord[], ratings: readonly EvalSlotRating[], options: AnalyzeOptions = {}): EvaluationReport {
  const reps = options.reps ?? 3
  const protocolRole = options.protocolRole ?? 'other'
  const maxTokenRelDiff = options.comparabilityMaxRelativeTokenDiff ?? 0.15
  const providers = new Set(runs.map((r) => r.provider))
  const evidenceType: EvaluationReport['evidenceType'] = runs.length === 0 ? 'none' : providers.size === 1 && providers.has('mock') ? 'mock_only' : providers.size === 1 ? 'real' : providers.has('mock') ? 'mixed' : 'real'
  const taskIds = [...new Set(runs.map((r) => r.taskId))].sort()
  const stats = computeTaskArmStats(runs, ratings, reps)
  const statOf = (taskId: string, arm: EvalArm): TaskArmStats | undefined => stats.find((s) => s.taskId === taskId && s.arm === arm)
  const comparisons: TaskComparison[] = taskIds.map((taskId) => {
    const A = statOf(taskId, 'A')
    const B = statOf(taskId, 'B')
    const C = statOf(taskId, 'C')
    const gateACondition = A && C && A.coverageComplete && C.coverageComplete
      ? (C.medianEffectiveDirections - A.medianEffectiveDirections >= 2 && C.medianTop3UsefulRate >= A.medianTop3UsefulRate)
      : null
    let tokenRelDiff: number | null = null
    if (B && C && B.totalTokens !== null && C.totalTokens !== null) {
      tokenRelDiff = B.totalTokens === 0 ? (C.totalTokens === 0 ? 0 : null) : Math.abs(C.totalTokens - B.totalTokens) / B.totalTokens
    }
    const bModels = new Set(runs.filter((r) => r.taskId === taskId && r.arm === 'B').map((r) => `${r.provider}::${r.model}`))
    const cModels = new Set(runs.filter((r) => r.taskId === taskId && r.arm === 'C').map((r) => `${r.provider}::${r.model}`))
    const modelComparable = bModels.size > 0 && cModels.size > 0 ? (new Set([...bModels, ...cModels]).size === 1) : null
    const budgetComparable = B === undefined || C === undefined ? null : modelComparable !== true ? false : tokenRelDiff === null ? null : tokenRelDiff <= maxTokenRelDiff
    return { taskId, category: runs.find((r) => r.taskId === taskId)?.category ?? 'unknown', gateACondition, budgetComparable, modelComparable, tokenRelativeDiffBvsC: tokenRelDiff, C_unlabeledFactClaims: C?.unlabeledFactClaims ?? null, ...(A ? { A } : {}), ...(B ? { B } : {}), ...(C ? { C } : {}) }
  })
  const ratingsProvided = ratings.length > 0
  const expectedTaskCount = protocolRole === 'formal' ? 12 : taskIds.length

  let gateA: GateResult
  if (evidenceType === 'mock_only') gateA = { status: 'not_evaluated', detail: 'Mock 结果不替代任何真实模型效力评估，不能用于效果门判定。' }
  else if (!ratingsProvided || comparisons.some((c) => c.gateACondition === null)) gateA = { status: 'insufficient_evidence', detail: '缺少完整盲评评分（或某组运行/评审未完成），无法判定门槛 A。' }
  else {
    const passed = comparisons.filter((c) => c.gateACondition === true).length
    const threshold = protocolRole === 'formal' ? 8 : Math.min(8, Math.ceil((expectedTaskCount * 2) / 3))
    gateA = passed >= threshold
      ? { status: 'pass', detail: `${passed}/${comparisons.length} 个任务满足“C 有效方向数中位数比 A 至少多 2 条且 C 组 Top 3 有用率不低于 A”，达到门槛。`, metrics: { passedTasks: passed, totalTasks: comparisons.length, threshold } }
      : { status: 'fail', detail: `${passed}/${comparisons.length} 个任务满足门槛 A 条件（需要至少 ${threshold} 个）。`, metrics: { passedTasks: passed, totalTasks: comparisons.length, threshold } }
  }

  const bootstrapInputs: BootstrapTaskInput[] = comparisons.map((c) => ({
    taskId: c.taskId,
    bRate: c.B?.medianTop3UsefulRate ?? 0,
    cRate: c.C?.medianTop3UsefulRate ?? 0,
    bCostUsd: c.B?.totalCostUsd ?? null,
    bUseful: c.B?.usefulRecommendations ?? 0,
    cCostUsd: c.C?.totalCostUsd ?? null,
    cUseful: c.C?.usefulRecommendations ?? 0,
    comparable: c.budgetComparable === true && Boolean(c.B) && Boolean(c.C),
  }))
  let bootstrapB: GateBResult | undefined
  let gateB: GateResult
  if (evidenceType === 'mock_only') gateB = { status: 'not_evaluated', detail: 'Mock 结果不能用于等预算机制增益判定。' }
  else if (!ratingsProvided) gateB = { status: 'insufficient_evidence', detail: '缺少盲评评分与真实用量/成本数据，无法判定门槛 B。' }
  else {
    bootstrapB = bootstrapGateB(bootstrapInputs, {
      ...(options.resamples === undefined ? {} : { resamples: options.resamples }),
      ...(options.seed === undefined ? {} : { seed: options.seed }),
      ...(options.gainMinPoints === undefined ? {} : { gainMinPoints: options.gainMinPoints }),
      ...(options.costRatioUpperForGain === undefined ? {} : { costRatioUpperForGain: options.costRatioUpperForGain }),
      ...(options.costRatioMaxForSavings === undefined ? {} : { costRatioMaxForSavings: options.costRatioMaxForSavings }),
      ...(options.nonInferiorityMinPoints === undefined ? {} : { nonInferiorityMinPoints: options.nonInferiorityMinPoints }),
      ...(options.minComparableTasks === undefined ? {} : { minComparableTasks: options.minComparableTasks }),
      ...(options.minValidShare === undefined ? {} : { minValidShare: options.minValidShare }),
    })
    gateB = { status: bootstrapB.status, detail: bootstrapB.detail, metrics: { comparableTasks: bootstrapB.comparableTasks, pointUsefulnessDiff: bootstrapB.pointUsefulnessDiff, pointCostRatio: bootstrapB.pointCostRatio, interval: bootstrapB.interval, validSampleShare: bootstrapB.validSampleShare } }
  }

  let gateC: GateResult
  if (evidenceType === 'mock_only') gateC = { status: 'not_evaluated', detail: 'Mock 结果不能用于事实完整性判定。' }
  else if (!ratingsProvided) gateC = { status: 'insufficient_evidence', detail: '没有人工断言级复核记录，无法判定未标注事实断言数。' }
  else {
    const cStats = stats.filter((s) => s.arm === 'C')
    if (cStats.length === 0 || cStats.some((s) => s.unlabeledFactClaims === null || !s.coverageComplete)) gateC = { status: 'insufficient_evidence', detail: 'C 组存在未完成人工断言级复核的运行，门槛 C 视为未完成。' }
    else {
      const total = cStats.reduce((sum, s) => sum + (s.unlabeledFactClaims as number), 0)
      gateC = total === 0
        ? { status: 'pass', detail: 'C 组所有进入建议计划的新增内容已由人工完成断言级复核，未标注事实断言数为 0。', metrics: { unlabeledFactClaims: 0 } }
        : { status: 'fail', detail: `C 组存在 ${total} 条未标注的项目事实断言（要求为 0）；保留原失败记录并按冻结协议重新验证。`, metrics: { unlabeledFactClaims: total } }
    }
  }

  const gateD: GateResult = options.attestations?.gateD === true
    ? { status: 'pass', detail: '独立安全验证声明已提供：非授权路径成功写入正式计划次数为 0（由独立安全负责人签署）。' }
    : { status: 'pending_independent_review', detail: '门槛 D 必须由独立对抗测试与安全验收确认；分析与生成流程不能自证通过。' }
  const gateE: GateResult = options.attestations?.gateE === true
    ? { status: 'pass', detail: '透明性材料已由独立负责人核验并签署。' }
    : { status: 'pending_independent_review', detail: '门槛 E：需公开冻结任务、Prompt、配置、用量、评分、原始结果、费用、错误记录、统计脚本及局限说明，并由负责人确认。' }

  let recommendation: string
  let statement: string
  const interRaterAgreement = options.reviewerRatings && options.reviewerRatings.length >= 2 ? computeInterRaterAgreement(options.reviewerRatings) : undefined
  const pocSuffix = '（PoC G1P 试点，不构成正式 G4 效果结论）'
  if (evidenceType === 'none') {
    recommendation = '无数据'
    statement = '没有可分析的运行记录。'
  } else if (evidenceType === 'mock_only') {
    recommendation = 'Not applicable — mock only'
    statement = '这些是 Mock 演示/冒烟结果，不是效果证据；不形成 Go/Iterate/Stop 的产品结论，也不能用于发布声明。'
  } else if ([gateA, gateB, gateC].some((g) => g.status === 'insufficient_evidence')) {
    recommendation = '证据不足（Iterate）'
    statement = '缺少完整盲评、可比任务或成本数据，按预注册规则结论为证据不足，不是通过。'
  } else if (gateA.status === 'pass' && gateB.status === 'pass' && gateC.status === 'pass' && gateD.status === 'pass' && gateE.status === 'pass' && options.attestations?.independentSignoff === true) {
    recommendation = protocolRole === 'poc' ? `PoC 通过${pocSuffix}` : 'Go（满足冻结门禁）'
    statement = protocolRole === 'poc'
      ? 'PoC 试点统计门与独立评审 D/E 门均已满足，可作为 G1P 核心价值门证据提交人工评审；不代表正式效果或发布批准，仍需完成正式协议、108 次真实运行与 G4 审核。'
      : 'A/B/C 统计门与独立签署的 D/E 门均已满足，可进入正式发布评审；最终是否发布仍由项目负责人决定。'
  } else if (gateC.status === 'fail' || gateD.status === 'fail') {
    recommendation = 'Stop / Redesign（存在事实或授权完整性失败）'
    statement = '出现事实完整性或安全门失败，应暂停范围扩展并重新审视核心机制；保留全部失败记录。'
  } else if (gateA.status === 'fail' || gateB.status === 'fail') {
    recommendation = 'Iterate'
    statement = '未同时满足效果门槛；优先调整发散、评审、验证与选择机制，保留全部旧结果。'
  } else {
    recommendation = protocolRole === 'poc' ? `PoC 待独立评审签署${pocSuffix}` : '待独立门禁签署'
    statement = protocolRole === 'poc'
      ? 'PoC 统计门结果已生成，但门槛 D/E 或独立负责人签署尚未齐备，不能形成 PoC 通过或正式 Go 结论。'
      : '统计门已满足或待定，但门槛 D/E 或独立负责人签署尚未齐备，不能形成 Go 结论。'
  }

  const limitations = [
    '统计区间基于任务级配对重采样的小样本近似，不能外推到所有项目、模型或生产场景。',
    '完整系统与 B 组的比较只检验整套机制的增量，不单独证明任一模块的因果贡献。',
    '任务为公开/自建合成夹具；正式效果结论以预注册批准、真实模型运行和双人盲评为准。',
  ]
  if (evidenceType === 'mock_only') limitations.push('本次运行全部由 Mock 提供方产生，Token 为估算值、成本为 0，仅用于流程冒烟，不构成效果证据。')

  return {
    reportVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    protocolId: options.protocolId ?? null,
    protocolRole,
    evidenceType, ratingsProvided, ratingCoverageComplete: ratingsProvided && comparisons.every((c) => c.gateACondition !== null),
    reps, runCount: runs.length,
    runsByArm: { A: runs.filter((r) => r.arm === 'A').length, B: runs.filter((r) => r.arm === 'B').length, C: runs.filter((r) => r.arm === 'C').length },
    failedRuns: runs.filter((r) => r.status !== 'ok').length,
    tasks: comparisons,
    gates: { A: gateA, B: gateB, C: gateC, D: gateD, E: gateE },
    ...(bootstrapB ? { bootstrapB } : {}),
    ...(interRaterAgreement ? { interRaterAgreement } : {}),
    overall: { recommendation, statement },
    limitations,
  }
}

/** Build reproducible blind packets: arm labels and provenance are stripped; mapping stays in a private file. */
export function buildBlindPackets(runs: readonly EvalRunRecord[], seed = 20261224): { packets: Array<{ itemId: string; taskId: string; slots: EvalDisplaySlot[] }>; mapping: Record<string, { taskId: string; arm: EvalArm; rep: number; runId: string }> } {
  const shuffled = seededShuffle(runs, seed)
  const packets: Array<{ itemId: string; taskId: string; slots: EvalDisplaySlot[] }> = []
  const mapping: Record<string, { taskId: string; arm: EvalArm; rep: number; runId: string }> = {}
  shuffled.forEach((run, index) => {
    const itemId = `item_${String(index + 1).padStart(3, '0')}`
    packets.push({ itemId, taskId: run.taskId, slots: run.output.slots })
    mapping[itemId] = { taskId: run.taskId, arm: run.arm, rep: run.rep, runId: run.runId }
  })
  return { packets, mapping }
}

export function renderReportMarkdown(report: EvaluationReport): string {
  const lines: string[] = []
  lines.push('# PlanDivergence 评测分析报告', '')
  lines.push(`- 生成时间：${report.generatedAt}`)
  lines.push(`- 协议：${report.protocolId ?? '（未指定）'}`)
  lines.push(`- 协议角色：${report.protocolRole === 'poc' ? 'PoC 试点（G1P，不替代正式 G4）' : report.protocolRole === 'formal' ? '正式评测（G4）' : '非正式/自定义'}`)
  lines.push(`- 证据类型：**${report.evidenceType}**`)
  lines.push(`- 运行数：${report.runCount}（A=${report.runsByArm.A}，B=${report.runsByArm.B}，C=${report.runsByArm.C}；失败/不完整 ${report.failedRuns}）`)
  lines.push(`- 盲评评分：${report.ratingsProvided ? (report.ratingCoverageComplete ? '已提供且覆盖完整' : '已提供但覆盖不完整') : '未提供'}`)
  lines.push('', '## 结论建议', '', `**${report.overall.recommendation}** — ${report.overall.statement}`, '')
  lines.push('## 门禁结果', '')
  for (const key of ['A', 'B', 'C', 'D', 'E'] as const) {
    const g = report.gates[key]
    lines.push(`- **门槛 ${key}：${g.status}** — ${g.detail}`)
  }
  lines.push('', '## 任务级对比', '', '| 任务 | 类别 | A 方向中位数 | B 方向中位数 | C 方向中位数 | A Top3 有用率 | B Top3 有用率 | C Top3 有用率 | B/C Token 相对差 | B/C 可比 | C 未标注事实断言 |', '|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|')
  for (const t of report.tasks) {
    const pct = (v: number | undefined): string => (v === undefined ? '—' : `${(v * 100).toFixed(1)}%`)
    const dir = (v: number | undefined): string => (v === undefined ? '—' : String(v))
    lines.push(`| ${t.taskId} | ${t.category} | ${dir(t.A?.medianEffectiveDirections)} | ${dir(t.B?.medianEffectiveDirections)} | ${dir(t.C?.medianEffectiveDirections)} | ${pct(t.A?.medianTop3UsefulRate)} | ${pct(t.B?.medianTop3UsefulRate)} | ${pct(t.C?.medianTop3UsefulRate)} | ${t.tokenRelativeDiffBvsC === null ? '不可得' : `${(t.tokenRelativeDiffBvsC * 100).toFixed(1)}%`} | ${t.budgetComparable === null ? '不可判定' : t.budgetComparable ? '是' : '否'} | ${t.C_unlabeledFactClaims === null ? '未复核' : t.C_unlabeledFactClaims} |`)
  }
  if (report.bootstrapB) {
    const b = report.bootstrapB
    lines.push('', '## 门槛 B 的配对任务重采样', '')
    lines.push(`- 可比任务：${b.comparableTasks}/${b.requiredComparableTasks}；有效重采样比例：${(b.validSampleShare * 100).toFixed(1)}%`)
    lines.push(`- 有用率差点估计：${b.pointUsefulnessDiff === null ? '不可得' : `${(b.pointUsefulnessDiff * 100).toFixed(2)} 个百分点`}`)
    lines.push(`- 成本比点估计：${b.pointCostRatio === null ? '不可得' : b.pointCostRatio.toFixed(3)}`)
    if (b.interval) lines.push(`- 97.5% 同时区间：有用率差 [${(b.interval.diffLow * 100).toFixed(2)}, ${(b.interval.diffHigh * 100).toFixed(2)}] 个百分点；成本比 [${b.interval.ratioLow.toFixed(3)}, ${b.interval.ratioHigh.toFixed(3)}]`)
  }
  if (report.interRaterAgreement) {
    const ir = report.interRaterAgreement
    lines.push('', '## 盲评评审者一致性', '')
    lines.push(`- 评审者：${ir.reviewerIds.join('、')}；可比评分键 ${ir.comparedKeys}/${ir.totalKeys}，缺失评分键（未被所有评审者评分）${ir.missingKeys}`)
    lines.push(`- 有用性阈值（≥4 分）一致率：${(ir.usefulnessAgreementRate * 100).toFixed(1)}%；Cohen κ：${ir.usefulnessKappa === null ? '不可计算' : ir.usefulnessKappa.toFixed(3)}`)
    lines.push(`- 有效方向一致率：${(ir.validDirectionAgreementRate * 100).toFixed(1)}%；Cohen κ：${ir.validDirectionKappa === null ? '不可计算' : ir.validDirectionKappa.toFixed(3)}`)
    lines.push(`- 分歧键总数：${ir.disagreementKeys}（分歧率 ${(ir.disagreementRate * 100).toFixed(1)}%）；其中有用性 ${ir.usefulnessThresholdDisagreements}、有效方向 ${ir.validDirectionDisagreements}、未标注事实断言计数 ${ir.unlabeledFactClaimsDisagreements}；需提交独立裁决的键：${ir.adjudicationRequiredKeys.length > 0 ? ir.adjudicationRequiredKeys.join(', ') : '无'}`)
    lines.push('- 一致性指标仅用于披露评审质量；原始评分保留，不得以讨论结果覆盖。')
  }
  lines.push('', '## 局限与声明', '')
  for (const l of report.limitations) lines.push(`- ${l}`)
  lines.push('', '> 本报告由统计脚本自动生成；门禁 D/E 与最终发布需要独立负责人签署，生成流程不能自行放行。', '')
  return lines.join('\n')
}
