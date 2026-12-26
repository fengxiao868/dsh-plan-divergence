import { z } from 'zod'
import {
  HashSchema,
  IsoDateSchema,
  NonEmptyString,
  SchemaVersionSchema,
  UpstreamRefSchema,
} from './primitives.js'
import { ClaimSchema } from './candidate.js'
import { VerdictSchema } from './review.js'
import { SelectionSlotSchema } from './selection.js'

export const PlanDeltaClaimSchema = ClaimSchema.extend({
  sourceCandidateId: NonEmptyString,
  reviewId: NonEmptyString,
})
export type PlanDeltaClaim = z.infer<typeof PlanDeltaClaimSchema>

export const DeltaSourceSchema = z.object({
  candidateId: NonEmptyString,
  reviewId: NonEmptyString,
  verdict: VerdictSchema,
  slot: SelectionSlotSchema.or(z.literal('human_selected')),
  title: NonEmptyString,
  mechanismGroup: NonEmptyString.nullable(),
})
export type DeltaSource = z.infer<typeof DeltaSourceSchema>

export const VerificationTaskSchema = z.object({
  taskId: NonEmptyString,
  candidateId: NonEmptyString,
  reviewId: NonEmptyString,
  kind: z.enum(['experiment_only', 'first_experiment']),
  status: z.enum(['pending_human_approval', 'pending_validation']),
  action: NonEmptyString,
  expectedEvidence: z.array(NonEmptyString).min(1),
  passCriteria: z.array(NonEmptyString).min(1),
  stopSignal: z.array(NonEmptyString).min(1),
})
export type VerificationTask = z.infer<typeof VerificationTaskSchema>

export const DeltaSectionSchema = z.object({
  sectionId: NonEmptyString,
  candidateId: NonEmptyString,
  reviewId: NonEmptyString,
  heading: NonEmptyString,
  markdown: NonEmptyString,
})
export type DeltaSection = z.infer<typeof DeltaSectionSchema>

export const DeltaConflictSchema = z.object({
  code: NonEmptyString,
  description: NonEmptyString,
  candidateId: z.string().optional(),
})
export type DeltaConflict = z.infer<typeof DeltaConflictSchema>

/** Everything that defines a delta; markdown, appendix, diff and hashes are derived from it. */
export const PlanDeltaCoreSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('PlanDelta'),
  runId: NonEmptyString,
  contextHash: HashSchema,
  selectionHash: HashSchema,
  candidateSetHash: HashSchema,
  reviewSetHash: HashSchema,
  status: z.enum(['ready', 'blocked']),
  targetPlanIdentity: NonEmptyString,
  planPath: z.string().nullable(),
  planHash: HashSchema,
  basePlanFile: z.literal('plan.base.md'),
  humanSelectedCandidateIds: z.array(NonEmptyString),
  portfolioCandidateIds: z.array(NonEmptyString),
  sources: z.array(DeltaSourceSchema),
  claims: z.array(PlanDeltaClaimSchema),
  sections: z.array(DeltaSectionSchema),
  verificationTasks: z.array(VerificationTaskSchema),
  conflicts: z.array(DeltaConflictSchema),
  blockingIssues: z.array(NonEmptyString),
  provenance: z.object({
    merger: NonEmptyString,
    mergerVersion: NonEmptyString,
    note: NonEmptyString,
  }),
  upstream: z.array(UpstreamRefSchema),
})
export type PlanDeltaCore = z.infer<typeof PlanDeltaCoreSchema>

export const PlanDeltaSchema = PlanDeltaCoreSchema.extend({
  deltaId: NonEmptyString,
  createdAt: IsoDateSchema,
  appendix: z.string(),
  proposedPlanFile: z.literal('plan.proposed.md'),
  diffFile: z.literal('plan.diff'),
  approvalRequestFile: z.literal('approval-request.json'),
  renderedDiff: z.string(),
  previewHash: HashSchema,
  deltaHash: HashSchema,
  artifactHash: HashSchema,
})
export type PlanDelta = z.infer<typeof PlanDeltaSchema>

export const ApprovalRequestSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('ApprovalRequest'),
  approvalRequestId: NonEmptyString,
  runId: NonEmptyString,
  createdAt: IsoDateSchema,
  state: z.literal('pending_human_approval'),
  targetPlanIdentity: NonEmptyString,
  planPath: z.string().nullable(),
  planHash: HashSchema,
  contextHash: HashSchema,
  selectionHash: HashSchema,
  deltaHash: HashSchema,
  previewHash: HashSchema,
  proposedPlanFile: z.literal('plan.proposed.md'),
  basePlanFile: z.literal('plan.base.md'),
  deltaFile: z.literal('plan.delta.json'),
  diffFile: z.literal('plan.diff'),
  requiredActorRole: z.literal('plan_owner'),
  requestedApprovals: z.array(NonEmptyString),
  warnings: z.array(NonEmptyString),
  instructions: z.array(NonEmptyString),
  artifactHash: HashSchema,
})
export type ApprovalRequest = z.infer<typeof ApprovalRequestSchema>
