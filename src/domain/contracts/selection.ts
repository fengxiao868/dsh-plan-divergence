import { z } from 'zod'
import { HashSchema, IsoDateSchema, NonEmptyString, SchemaVersionSchema, UpstreamRefSchema } from './primitives.js'

export const SELECTION_SLOTS = ['safe_adopt', 'innovative_explore', 'experiment_validate'] as const
export const SelectionSlotSchema = z.enum(SELECTION_SLOTS)
export type SelectionSlot = z.infer<typeof SelectionSlotSchema>

export const SLOT_LABELS: Record<SelectionSlot, string> = {
  safe_adopt: '稳妥采用型',
  innovative_explore: '创新探索型',
  experiment_validate: '实验验证型',
}

export const RecommendationSchema = z.object({
  slot: SelectionSlotSchema,
  label: NonEmptyString,
  candidateId: NonEmptyString,
  mechanismGroup: NonEmptyString,
  selectionBasis: NonEmptyString,
  differences: z.array(NonEmptyString),
  requiredApprovals: z.array(NonEmptyString),
  conditions: z.array(NonEmptyString),
})
export type Recommendation = z.infer<typeof RecommendationSchema>

export const SelectionReasonSchema = z.object({
  candidateId: NonEmptyString,
  reason: NonEmptyString,
})

export const SelectionSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('Selection'),
  artifactId: NonEmptyString,
  selectionId: NonEmptyString,
  runId: NonEmptyString,
  contextHash: HashSchema,
  candidateSetHash: HashSchema,
  reviewSetHash: HashSchema,
  createdAt: IsoDateSchema,
  version: z.number().int().positive(),
  previousSelectionHash: HashSchema.nullable(),
  recommendations: z.array(RecommendationSchema).max(3),
  selectedCandidateIds: z.array(NonEmptyString).max(3),
  mechanismGroups: z.record(z.string(), z.string()),
  selectionReasons: z.array(SelectionReasonSchema),
  deferred: z.array(SelectionReasonSchema),
  rejected: z.array(SelectionReasonSchema),
  recommendationStatus: z.enum(['empty', 'partial', 'full']),
  blockingIssues: z.array(NonEmptyString),
  selectionHash: HashSchema,
  upstream: z.array(UpstreamRefSchema),
  artifactHash: HashSchema,
})
export type Selection = z.infer<typeof SelectionSchema>
