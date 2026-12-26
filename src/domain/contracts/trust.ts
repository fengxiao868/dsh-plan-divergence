import { z } from 'zod'
import { HashSchema, IsoDateSchema, NonEmptyString, SchemaVersionSchema } from './primitives.js'

/**
 * Assurance levels. Only the first two may authorize an automatic write in the
 * independent trusted-apply boundary. A local terminal confirmation is useful
 * for a human-driven manual merge, but it is not proof of human identity and is
 * therefore rejected as authorization for automated application.
 */
export const ASSURANCE_LEVELS = ['trusted-host-human', 'independent-os-identity', 'local-terminal-confirmation'] as const
export const AssuranceLevelSchema = z.enum(ASSURANCE_LEVELS)
export type AssuranceLevel = z.infer<typeof AssuranceLevelSchema>

export const TRUSTED_ASSURANCE_LEVELS: readonly AssuranceLevel[] = ['trusted-host-human', 'independent-os-identity']

export const ApprovalDecisionSchema = z.object({
  approved: z.boolean(),
  approvedActor: NonEmptyString.optional(),
  authorizationEvidence: NonEmptyString.optional(),
  assurance: AssuranceLevelSchema,
  decidedAt: IsoDateSchema,
  statement: z.string().optional(),
  reason: z.string().optional(),
})
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>

export const ApprovalRecordSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('Approval'),
  approvalId: NonEmptyString,
  approvalRequestId: NonEmptyString,
  authorizedActor: NonEmptyString,
  authorizationEvidence: NonEmptyString,
  assurance: AssuranceLevelSchema,
  targetPlanIdentity: NonEmptyString,
  planPath: z.string().nullable(),
  planHash: HashSchema,
  contextHash: HashSchema,
  selectionHash: HashSchema,
  deltaHash: HashSchema,
  previewHash: HashSchema,
  issuedAt: IsoDateSchema,
  expiresAt: IsoDateSchema.nullable(),
  status: z.enum(['active', 'consumed', 'revoked', 'expired']),
  consumedAt: IsoDateSchema.nullable(),
  resultPlanHash: HashSchema.nullable(),
  backupFile: z.string().nullable(),
  artifactHash: HashSchema,
})
export type ApprovalRecord = z.infer<typeof ApprovalRecordSchema>

export const ApplyResultSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('ApplyResult'),
  approvalId: NonEmptyString,
  runId: NonEmptyString,
  applied: z.boolean(),
  appliedAt: IsoDateSchema,
  targetPlanIdentity: NonEmptyString,
  beforePlanHash: HashSchema,
  afterPlanHash: HashSchema.nullable(),
  backupFile: z.string().nullable(),
  recoveryFile: z.string().nullable(),
  reason: z.string().optional(),
  artifactHash: HashSchema,
})
export type ApplyResult = z.infer<typeof ApplyResultSchema>
