import {
  CandidateDraftSchema,
  CandidateSchema,
  CandidateSetSchema,
  type Candidate,
  type CandidateSet,
  type DuplicateRecord,
  type MechanismGroup,
  type RawCandidateLog,
  type RejectedCandidate,
  type StrategyRunSummary,
} from '../contracts/candidate.js'
import type { ContextSnapshot } from '../contracts/context.js'
import { SCHEMA_VERSION } from '../contracts/primitives.js'
import { hashArtifact } from '../shared/canonical.js'
import { newId, nowIso } from '../shared/ids.js'
import { textSimilarity } from '../shared/text-similarity.js'
import { issueSummary } from '../contracts/primitives.js'
import type { z } from 'zod'

export const NORMALIZATION_POLICY = {
  version: '1.0.0',
  similarityThreshold: 0.62,
  mechanismGroupingThreshold: 0.5,
} as const

export const REQUIRED_MINIMUM_CANDIDATES = 8
export const TARGET_MAXIMUM_CANDIDATES = 12

export interface NormalizeOptions {
  raw: RawCandidateLog
  context: ContextSnapshot
  requiredMinimum?: number
  targetMaximum?: number
  similarityThreshold?: number
  groupingThreshold?: number
}

interface ValidatedDraft {
  rawRef: string
  strategyId: string
  index: number
  draft: z.infer<typeof CandidateDraftSchema>
}

function validateBusinessRules(raw: unknown, strategyId: string, index: number, context: ContextSnapshot): { draft?: z.infer<typeof CandidateDraftSchema>; reasons: string[] } {
  const parsed = CandidateDraftSchema.safeParse(raw)
  if (!parsed.success) return { reasons: issueSummary(parsed.error) }
  const draft = parsed.data
  const reasons: string[] = []
  const factIds = new Set(context.facts.filter((f) => f.confirmationStatus === 'confirmed').map((f) => f.factId))
  const constraintIds = new Set([...context.hardConstraints, ...context.softConstraints].map((c) => c.constraintId))
  const contextAssumptionIds = new Set(context.assumptions.map((a) => a.assumptionId))
  const knownEvidence = new Set<string>([
    ...factIds,
    ...constraintIds,
    ...context.assumptions.map((a) => a.assumptionId),
    ...context.unknowns.map((u) => u.unknownId),
    ...context.sources.map((s) => s.sourceId),
  ])
  const candidateAssumptionIds = new Set<string>()
  draft.assumptions.forEach((a, i) => {
    const id = a.assumptionId ?? `A${i + 1}`
    if (candidateAssumptionIds.has(id)) reasons.push(`duplicate candidate assumption id: ${id}`)
    candidateAssumptionIds.add(id)
  })
  for (const id of draft.factRefs) {
    if (!factIds.has(id)) reasons.push(`factRefs references unknown or unconfirmed fact: ${id}`)
  }
  const hardIds = context.hardConstraints.map((c) => c.constraintId)
  const hasHard = draft.constraintRefs.some((id) => hardIds.includes(id))
  if (!hasHard) reasons.push('constraintRefs does not acknowledge any confirmed hard constraint')
  for (const id of draft.constraintRefs) {
    if (!constraintIds.has(id)) reasons.push(`constraintRefs references unknown constraint: ${id}`)
  }
  draft.claims.forEach((claim, ci) => {
    for (const id of claim.factRefs) {
      if (!factIds.has(id)) reasons.push(`claim ${ci + 1} references unknown or unconfirmed fact: ${id}`)
    }
    for (const id of claim.assumptionRefs) {
      if (!candidateAssumptionIds.has(id) && !contextAssumptionIds.has(id)) reasons.push(`claim ${ci + 1} references unknown assumption: ${id}`)
    }
    for (const id of claim.evidenceRefs) {
      if (!knownEvidence.has(id)) reasons.push(`claim ${ci + 1} references unknown evidence/source id: ${id}`)
    }
    if (claim.kind === 'fact' && claim.factRefs.length === 0) reasons.push(`claim ${ci + 1} of kind "fact" must cite at least one confirmed factId`)
    if (claim.kind === 'assumption' && claim.assumptionRefs.length === 0) reasons.push(`claim ${ci + 1} of kind "assumption" must reference an assumption`)
  })
  return reasons.length > 0 ? { reasons } : { draft, reasons: [] }
}

function toCandidate(validated: ValidatedDraft, candidateId: string, contextHash: string): Candidate {
  const { draft, strategyId } = validated
  const assumptionIds = draft.assumptions.map((a, i) => a.assumptionId ?? `A${i + 1}`)
  const claims = draft.claims.map((claim, i) => ({
    ...claim,
    claimId: `${candidateId}.claim${i + 1}`,
    sourceCandidateId: candidateId,
    ...(claim.kind === 'validation' || claim.kind === 'action' ? { verificationStatus: 'pending' as const } : {}),
  }))
  return CandidateSchema.parse({
    candidateId,
    strategyId,
    title: draft.title,
    mechanism: draft.mechanism,
    rationale: draft.rationale,
    claims,
    factRefs: draft.factRefs,
    constraintRefs: draft.constraintRefs,
    assumptions: draft.assumptions.map((a, i) => ({
      assumptionId: assumptionIds[i] as string,
      text: a.text,
      ...(a.validationAction ? { validationAction: a.validationAction } : {}),
    })),
    firstExperiment: draft.firstExperiment,
    expectedEvidence: draft.expectedEvidence,
    passCriteria: draft.passCriteria,
    stopSignal: draft.stopSignal,
    expectedBenefit: draft.expectedBenefit,
    tradeoffs: draft.tradeoffs,
    riskNotes: draft.riskNotes,
    contextHash,
    normalizationGroup: null,
  })
}

function candidateText(c: Candidate): string {
  return `${c.title}\n${c.mechanism}\n${c.rationale}`
}

/**
 * Pure, deterministic normalization: schema validation, referential integrity,
 * hard-constraint acknowledgment, near-duplicate removal and mechanism grouping.
 * Every rejected or duplicate candidate keeps its reason for audit.
 */
export function normalizeCandidates(options: NormalizeOptions): CandidateSet {
  const { raw, context } = options
  const requiredMinimum = options.requiredMinimum ?? REQUIRED_MINIMUM_CANDIDATES
  const targetMaximum = options.targetMaximum ?? TARGET_MAXIMUM_CANDIDATES
  const simThreshold = options.similarityThreshold ?? NORMALIZATION_POLICY.similarityThreshold
  const groupThreshold = options.groupingThreshold ?? NORMALIZATION_POLICY.mechanismGroupingThreshold
  const contextHash = context.contextHash

  const rejected: RejectedCandidate[] = []
  const validated: ValidatedDraft[] = []
  let rawCount = 0
  let validStructureCount = 0
  const strategySummaries: StrategyRunSummary[] = []

  for (const strategy of raw.strategies) {
    strategySummaries.push(strategy.summary)
    strategy.candidates.forEach((item, index) => {
      rawCount += 1
      const result = validateBusinessRules(item, strategy.summary.strategyId, index, context)
      const title = item && typeof item === 'object' && typeof (item as { title?: unknown }).title === 'string' ? (item as { title: string }).title : undefined
      if (!result.draft) {
        rejected.push({ strategyId: strategy.summary.strategyId, ...(title ? { title } : {}), reasons: result.reasons.length > 0 ? result.reasons : ['candidate failed validation'], raw: item })
      } else {
        validStructureCount += 1
        validated.push({ rawRef: `R${String(validated.length + 1).padStart(2, '0')}`, strategyId: strategy.summary.strategyId, index, draft: result.draft })
      }
    })
  }

  // Deduplicate near-identical candidates; the first one (strategy order) wins.
  const accepted: Candidate[] = []
  const acceptedTexts: string[] = []
  const duplicates: DuplicateRecord[] = []
  for (const item of validated) {
    let best = 0
    let bestIndex = -1
    for (let i = 0; i < accepted.length; i += 1) {
      const sim = textSimilarity(`${item.draft.title}\n${item.draft.mechanism}\n${item.draft.rationale}`, acceptedTexts[i] as string)
      if (sim > best) {
        best = sim
        bestIndex = i
      }
    }
    if (bestIndex >= 0 && best >= simThreshold) {
      duplicates.push({
        candidateId: item.rawRef,
        duplicateOf: (accepted[bestIndex] as Candidate).candidateId,
        similarity: Number(best.toFixed(4)),
        reason: `text similarity ${best.toFixed(2)} ≥ threshold ${simThreshold} across title/mechanism/rationale`,
      })
      continue
    }
    const candidateId = `C${String(accepted.length + 1).padStart(2, '0')}`
    const candidate = toCandidate(item, candidateId, contextHash)
    accepted.push(candidate)
    acceptedTexts.push(candidateText(candidate))
  }
  for (const c of accepted) if (c.normalizationGroup === null) c.normalizationGroup = null

  // Mechanism grouping: union-find over pairwise mechanism similarity.
  const parent = accepted.map((_, i) => i)
  const find = (i: number): number => {
    let x = i
    while (parent[x] !== x) {
      parent[x] = parent[parent[x] as number] as number
      x = parent[x] as number
    }
    return x
  }
  const union = (a: number, b: number): void => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb)
  }
  for (let i = 0; i < accepted.length; i += 1) {
    for (let j = i + 1; j < accepted.length; j += 1) {
      const sim = textSimilarity((accepted[i] as Candidate).mechanism, (accepted[j] as Candidate).mechanism)
      if (sim >= groupThreshold) union(i, j)
    }
  }
  const rootToGroup = new Map<number, string>()
  const groupsMap = new Map<string, { candidateIds: string[]; representativeMechanism: string }>()
  accepted.forEach((candidate, i) => {
    const root = find(i)
    let groupId = rootToGroup.get(root)
    if (!groupId) {
      groupId = `G${rootToGroup.size + 1}`
      rootToGroup.set(root, groupId)
      groupsMap.set(groupId, { candidateIds: [], representativeMechanism: candidate.mechanism })
    }
    const group = groupsMap.get(groupId) as { candidateIds: string[]; representativeMechanism: string }
    group.candidateIds.push(candidate.candidateId)
    candidate.normalizationGroup = groupId
  })
  const groups: MechanismGroup[] = [...groupsMap.entries()].map(([groupId, g]) => ({ groupId, candidateIds: g.candidateIds, representativeMechanism: g.representativeMechanism }))

  const status: CandidateSet['status'] = accepted.length >= requiredMinimum ? 'complete' : 'incomplete'
  const base: Omit<CandidateSet, 'artifactHash'> = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'CandidateSet',
    artifactId: newId('cset'),
    runId: raw.runId,
    contextHash,
    createdAt: nowIso(),
    status,
    requiredMinimum,
    targetMaximum,
    candidates: accepted,
    duplicates,
    rejected,
    groups,
    counts: {
      raw: rawCount,
      validStructure: validStructureCount,
      accepted: accepted.length,
      duplicates: duplicates.length,
      rejected: rejected.length,
      groups: groups.length,
    },
    strategyRuns: strategySummaries,
    provenance: {
      provider: raw.provider,
      model: raw.model,
      seed: raw.seed,
      prompts: raw.strategies.map((s) => ({
        provider: s.summary.provider ?? raw.provider,
        model: s.summary.model ?? raw.model,
        promptId: s.summary.promptId,
        promptVersion: s.summary.promptVersion,
        promptHash: s.summary.promptHash,
        temperature: null,
        seed: raw.seed,
      })),
    },
    normalizationPolicy: { ...NORMALIZATION_POLICY, similarityThreshold: simThreshold, mechanismGroupingThreshold: groupThreshold },
    ...(status === 'incomplete' ? { incompleteReason: `仅获得 ${accepted.length} 条合法候选，少于最低要求 ${requiredMinimum} 条；系统不虚构候选，阶段标记为 incomplete。` } : {}),
    upstream: [
      { artifactId: raw.artifactId, artifactType: raw.artifactType, artifactHash: raw.artifactHash },
      { artifactId: context.artifactId, artifactType: context.artifactType, artifactHash: context.artifactHash },
    ],
  }
  const artifact: CandidateSet = { ...base, artifactHash: hashArtifact(base as unknown as Record<string, unknown>) }
  return CandidateSetSchema.parse(artifact)
}

export function verifyCandidateSet(set: CandidateSet, context?: ContextSnapshot): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  const expected = hashArtifact({ ...(set as unknown as Record<string, unknown>), artifactHash: undefined })
  if (expected !== set.artifactHash) problems.push('artifactHash mismatch')
  if (context && set.contextHash !== context.contextHash) problems.push('candidate set contextHash does not match the frozen context')
  const ids = new Set<string>()
  for (const c of set.candidates) {
    if (ids.has(c.candidateId)) problems.push(`duplicate candidateId: ${c.candidateId}`)
    ids.add(c.candidateId)
    if (c.contextHash !== set.contextHash) problems.push(`candidate ${c.candidateId} contextHash mismatch`)
  }
  return { ok: problems.length === 0, problems }
}
