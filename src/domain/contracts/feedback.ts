import { z } from 'zod'
import { HashSchema, IsoDateSchema, NonEmptyString, SchemaVersionSchema } from './primitives.js'

export const FEEDBACK_STATUSES = ['pending', 'supported', 'refuted', 'inconclusive'] as const
export const FeedbackStatusSchema = z.enum(FEEDBACK_STATUSES)
export type FeedbackStatus = z.infer<typeof FeedbackStatusSchema>

export const FeedbackEvidenceSchema = z.object({
  evidenceId: z.string().optional(),
  source: NonEmptyString,
  summary: z.string().optional(),
  contentHash: HashSchema.optional(),
})
export type FeedbackEvidence = z.infer<typeof FeedbackEvidenceSchema>

export const FeedbackInputSchema = z.object({
  candidateId: NonEmptyString,
  assumptionId: z.string().nullable().optional(),
  reviewId: z.string().nullable().optional(),
  verificationAction: NonEmptyString,
  actualResult: NonEmptyString,
  status: FeedbackStatusSchema,
  evidenceRefs: z.array(FeedbackEvidenceSchema).min(1),
  recordedBy: NonEmptyString,
  confirmationStatement: z.string().optional(),
})
export type FeedbackInput = z.infer<typeof FeedbackInputSchema>

export const FeedbackRecordSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('FeedbackRecord'),
  feedbackId: NonEmptyString,
  runId: NonEmptyString,
  contextHash: HashSchema,
  candidateId: NonEmptyString,
  assumptionId: z.string().nullable(),
  reviewId: z.string().nullable(),
  verificationAction: NonEmptyString,
  actualResult: NonEmptyString,
  status: FeedbackStatusSchema,
  evidenceRefs: z.array(FeedbackEvidenceSchema).min(1),
  recordedBy: NonEmptyString,
  recordedAt: IsoDateSchema,
  confirmation: z.object({
    confirmedBy: NonEmptyString,
    channel: z.enum(['cli', 'host-human', 'manual']),
    statement: z.string().optional(),
  }),
  /** Feedback never promotes anything into the fact layer automatically. */
  promotesToFact: z.literal(false),
  artifactHash: HashSchema,
})
export type FeedbackRecord = z.infer<typeof FeedbackRecordSchema>

export const FeedbackBatchSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('FeedbackBatch'),
  batchId: NonEmptyString,
  runId: NonEmptyString,
  contextHash: HashSchema,
  feedbackIds: z.array(NonEmptyString),
  feedbackHash: HashSchema,
  createdAt: IsoDateSchema,
})
export type FeedbackBatch = z.infer<typeof FeedbackBatchSchema>
