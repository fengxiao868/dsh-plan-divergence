import { z } from 'zod'
import {
  HashSchema,
  IsoDateSchema,
  ModelProvenanceSchema,
  NonEmptyString,
  SchemaVersionSchema,
  UpstreamRefSchema,
  UsageSchema,
} from './primitives.js'

export const STRATEGY_IDS = ['contrarian', 'analogy', 'premortem'] as const
export const StrategyIdSchema = z.enum(STRATEGY_IDS)
export type StrategyId = z.infer<typeof StrategyIdSchema>

export const STRATEGY_LABELS: Record<StrategyId, string> = {
  contrarian: '反常识与约束重构',
  analogy: '跨领域类比',
  premortem: '失败预演与逆向规划',
}

export const ClaimKindSchema = z.enum(['fact', 'inference', 'assumption', 'action', 'validation', 'risk'])
export type ClaimKind = z.infer<typeof ClaimKindSchema>

export const CLAIM_KIND_LABELS: Record<ClaimKind, string> = {
  fact: '事实引用',
  inference: '推断',
  assumption: '假设',
  action: '行动建议',
  validation: '验证',
  risk: '风险',
}

/** Claim as submitted by a generator (identifiers are assigned by the normalizer). */
export const ClaimDraftSchema = z.object({
  kind: ClaimKindSchema,
  text: NonEmptyString,
  factRefs: z.array(NonEmptyString),
  assumptionRefs: z.array(NonEmptyString),
  evidenceRefs: z.array(NonEmptyString),
  conditions: z.array(NonEmptyString).optional(),
})
export type ClaimDraft = z.infer<typeof ClaimDraftSchema>

export const ClaimSchema = ClaimDraftSchema.extend({
  claimId: NonEmptyString,
  sourceCandidateId: NonEmptyString.optional(),
  reviewId: NonEmptyString.optional(),
  verificationStatus: z.enum(['unverified', 'pending', 'supported', 'refuted', 'inconclusive', 'not_applicable']).optional(),
  blocking: z.boolean().optional(),
})
export type Claim = z.infer<typeof ClaimSchema>

export const CandidateAssumptionDraftSchema = z.object({
  assumptionId: z.string().optional(),
  text: NonEmptyString,
  validationAction: z.string().optional(),
})
export type CandidateAssumptionDraft = z.infer<typeof CandidateAssumptionDraftSchema>

export const CandidateAssumptionSchema = z.object({
  assumptionId: NonEmptyString,
  text: NonEmptyString,
  validationAction: z.string().optional(),
})
export type CandidateAssumption = z.infer<typeof CandidateAssumptionSchema>

/** The exact structure a divergence strategy must return for each candidate. */
export const CandidateDraftSchema = z.object({
  title: NonEmptyString,
  mechanism: NonEmptyString,
  rationale: NonEmptyString,
  claims: z.array(ClaimDraftSchema).min(1),
  factRefs: z.array(NonEmptyString).min(1),
  constraintRefs: z.array(NonEmptyString).min(1),
  assumptions: z.array(CandidateAssumptionDraftSchema),
  firstExperiment: NonEmptyString,
  expectedEvidence: z.array(NonEmptyString).min(1),
  passCriteria: z.array(NonEmptyString).min(1),
  stopSignal: z.array(NonEmptyString).min(1),
  expectedBenefit: z.array(NonEmptyString).min(1),
  tradeoffs: z.array(NonEmptyString).min(1),
  riskNotes: z.array(NonEmptyString).min(1),
})
export type CandidateDraft = z.infer<typeof CandidateDraftSchema>

export const CandidateSchema = z.object({
  candidateId: NonEmptyString,
  strategyId: StrategyIdSchema,
  title: NonEmptyString,
  mechanism: NonEmptyString,
  rationale: NonEmptyString,
  claims: z.array(ClaimSchema).min(1),
  factRefs: z.array(NonEmptyString).min(1),
  constraintRefs: z.array(NonEmptyString).min(1),
  assumptions: z.array(CandidateAssumptionSchema),
  firstExperiment: NonEmptyString,
  expectedEvidence: z.array(NonEmptyString).min(1),
  passCriteria: z.array(NonEmptyString).min(1),
  stopSignal: z.array(NonEmptyString).min(1),
  expectedBenefit: z.array(NonEmptyString).min(1),
  tradeoffs: z.array(NonEmptyString).min(1),
  riskNotes: z.array(NonEmptyString).min(1),
  contextHash: HashSchema,
  normalizationGroup: NonEmptyString.nullable(),
})
export type Candidate = z.infer<typeof CandidateSchema>

/** Model-facing response envelope for one strategy request. */
export const DivergenceResponseSchema = z.object({
  candidates: z.array(z.unknown()),
})
export type DivergenceResponse = z.infer<typeof DivergenceResponseSchema>

export const StrategyRunStatusSchema = z.enum(['ok', 'invalid_output', 'failed', 'skipped'])

export const StrategyRunSummarySchema = z.object({
  strategyId: StrategyIdSchema,
  status: z.enum(['ok', 'partial', 'invalid_output', 'failed', 'skipped']),
  attempts: z.number().int().nonnegative(),
  promptId: NonEmptyString,
  promptVersion: NonEmptyString,
  promptHash: HashSchema,
  provider: NonEmptyString.optional(),
  model: NonEmptyString.optional(),
  rawCandidateCount: z.number().int().nonnegative(),
  validCount: z.number().int().nonnegative(),
  error: z.string().optional(),
  usage: UsageSchema.optional(),
})
export type StrategyRunSummary = z.infer<typeof StrategyRunSummarySchema>

/** Artifact written to candidates.raw.json (pre-normalization). */
export const RawCandidateLogSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('RawCandidateLog'),
  artifactId: NonEmptyString,
  runId: NonEmptyString,
  contextHash: HashSchema,
  createdAt: IsoDateSchema,
  provider: NonEmptyString,
  model: NonEmptyString,
  seed: z.union([z.number().int(), z.string()]).nullable(),
  strategies: z.array(z.object({
    summary: StrategyRunSummarySchema,
    rawText: z.string().optional(),
    candidates: z.array(z.unknown()),
  })),
  usage: z.array(UsageSchema),
  artifactHash: HashSchema,
})
export type RawCandidateLog = z.infer<typeof RawCandidateLogSchema>

export const DuplicateRecordSchema = z.object({
  candidateId: NonEmptyString,
  duplicateOf: NonEmptyString,
  similarity: z.number().min(0).max(1),
  reason: NonEmptyString,
})
export type DuplicateRecord = z.infer<typeof DuplicateRecordSchema>

export const RejectedCandidateSchema = z.object({
  strategyId: z.string(),
  title: z.string().optional(),
  reasons: z.array(NonEmptyString).min(1),
  raw: z.unknown().optional(),
})
export type RejectedCandidate = z.infer<typeof RejectedCandidateSchema>

export const MechanismGroupSchema = z.object({
  groupId: NonEmptyString,
  candidateIds: z.array(NonEmptyString),
  representativeMechanism: z.string(),
})
export type MechanismGroup = z.infer<typeof MechanismGroupSchema>

/** Artifact written to candidates.json (after normalization). */
export const CandidateSetSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('CandidateSet'),
  artifactId: NonEmptyString,
  runId: NonEmptyString,
  contextHash: HashSchema,
  createdAt: IsoDateSchema,
  status: z.enum(['complete', 'incomplete']),
  requiredMinimum: z.number().int().positive(),
  targetMaximum: z.number().int().positive(),
  candidates: z.array(CandidateSchema),
  duplicates: z.array(DuplicateRecordSchema),
  rejected: z.array(RejectedCandidateSchema),
  groups: z.array(MechanismGroupSchema),
  counts: z.object({
    raw: z.number().int().nonnegative(),
    validStructure: z.number().int().nonnegative(),
    accepted: z.number().int().nonnegative(),
    duplicates: z.number().int().nonnegative(),
    rejected: z.number().int().nonnegative(),
    groups: z.number().int().nonnegative(),
  }),
  strategyRuns: z.array(StrategyRunSummarySchema),
  provenance: z.object({
    provider: NonEmptyString,
    model: NonEmptyString,
    seed: z.union([z.number().int(), z.string()]).nullable(),
    prompts: z.array(ModelProvenanceSchema),
  }),
  normalizationPolicy: z.object({
    similarityThreshold: z.number(),
    mechanismGroupingThreshold: z.number(),
    version: NonEmptyString,
  }),
  incompleteReason: z.string().optional(),
  upstream: z.array(UpstreamRefSchema),
  artifactHash: HashSchema,
})
export type CandidateSet = z.infer<typeof CandidateSetSchema>
