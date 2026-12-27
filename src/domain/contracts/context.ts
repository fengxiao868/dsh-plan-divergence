import { z } from 'zod'
import {
  AssumptionSchema,
  ConfirmationStatusSchema,
  ConstraintSchema,
  FactSchema,
  HashSchema,
  IsoDateSchema,
  NonEmptyString,
  SchemaVersionSchema,
  SourceSchema,
  UnknownSchema,
} from './primitives.js'

export const ContextProjectSchema = z.object({
  name: NonEmptyString,
  brief: z.string().min(1),
  nonGoals: z.array(NonEmptyString),
})

export const ContextPlanSchema = z.object({
  targetPlanIdentity: NonEmptyString,
  /** Absolute path of the human-owned plan file when one exists; never written by generation stages. */
  planPath: z.string().nullable(),
  planHash: HashSchema,
  basePlanFile: z.literal('plan.base.md'),
  originalPlanChars: z.number().int().nonnegative(),
})

export const ContextConfirmationSchema = z.object({
  confirmedBy: NonEmptyString,
  confirmedAt: IsoDateSchema,
  channel: z.enum(['cli', 'host-human', 'manual', 'eval-fixture']),
  statement: NonEmptyString,
})

export const ContextSnapshotSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('ContextSnapshot'),
  artifactId: NonEmptyString,
  runId: NonEmptyString,
  createdAt: IsoDateSchema,
  status: z.enum(['draft', 'frozen']),
  project: ContextProjectSchema,
  plan: ContextPlanSchema,
  facts: z.array(FactSchema),
  hardConstraints: z.array(ConstraintSchema),
  softConstraints: z.array(ConstraintSchema),
  assumptions: z.array(AssumptionSchema),
  unknowns: z.array(UnknownSchema),
  sources: z.array(SourceSchema),
  confirmation: ContextConfirmationSchema.nullable(),
  contextHash: HashSchema,
  artifactHash: HashSchema,
})
export type ContextSnapshot = z.infer<typeof ContextSnapshotSchema>

/** Draft has no meaningful hashes yet; these placeholders are replaced when frozen. */
export const PLACEHOLDER_HASH = '0'.repeat(64)

export const DraftFactInputSchema = FactSchema.partial({ confirmationStatus: true })
export const DraftConstraintInputSchema = ConstraintSchema.partial({ confirmationStatus: true })
export const DraftAssumptionInputSchema = AssumptionSchema.partial({ status: true })

/** Structured brief format accepted by the context service (also parsed from markdown). */
export const BriefInputSchema = z.object({
  name: NonEmptyString,
  summary: z.string().min(1),
  nonGoals: z.array(z.string()).optional(),
  facts: z.array(z.object({
    factId: z.string().optional(),
    text: NonEmptyString,
    sourceRefs: z.array(z.object({ sourceId: z.string().optional(), locator: z.string().optional(), quote: z.string().optional() })).optional(),
  })),
  hardConstraints: z.array(z.object({
    constraintId: z.string().optional(), text: NonEmptyString, rationale: z.string().optional(),
    sourceRefs: z.array(z.object({ sourceId: z.string().optional(), locator: z.string().optional(), quote: z.string().optional() })).optional(),
  })),
  softConstraints: z.array(z.object({
    constraintId: z.string().optional(), text: NonEmptyString, rationale: z.string().optional(),
    sourceRefs: z.array(z.object({ sourceId: z.string().optional(), locator: z.string().optional(), quote: z.string().optional() })).optional(),
  })),
  assumptions: z.array(z.object({ assumptionId: z.string().optional(), text: NonEmptyString, validationAction: z.string().optional() })),
  unknowns: z.array(z.object({ unknownId: z.string().optional(), text: NonEmptyString, impact: z.string().optional(), neededEvidence: z.string().optional() })),
})
export type BriefInput = z.infer<typeof BriefInputSchema>

/** Input to change proposed items or confirm a draft; confirmedBy is required to freeze. */
export const ConfirmContextOptionsSchema = z.object({
  confirmedBy: NonEmptyString,
  channel: z.enum(['cli', 'host-human', 'manual', 'eval-fixture']).default('cli'),
  statement: z.string().optional(),
  approveAll: z.boolean().default(true),
  decisions: z.object({
    confirmFactIds: z.array(z.string()).optional(),
    rejectFactIds: z.array(z.string()).optional(),
    confirmHardConstraintIds: z.array(z.string()).optional(),
    confirmSoftConstraintIds: z.array(z.string()).optional(),
    rejectConstraintIds: z.array(z.string()).optional(),
  }).optional(),
})
export type ConfirmContextOptions = z.infer<typeof ConfirmContextOptionsSchema>

export const ContextStatusSchema = z.enum(['draft', 'frozen'])
export { ConfirmationStatusSchema }
