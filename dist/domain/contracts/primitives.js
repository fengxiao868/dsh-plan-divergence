import { z } from 'zod';
/** Schema version shared by every persisted contract. */
export const SCHEMA_VERSION = '1.0.0';
/** Frozen rubric version. Any change requires a new version and ADR/RFC. */
export const RUBRIC_VERSION = '1.0.0';
export const SchemaVersionSchema = z.literal(SCHEMA_VERSION);
export const HashSchema = z.string().regex(/^[a-f0-9]{64}$/, 'expected a lowercase SHA-256 hex digest');
export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/, 'expected an ISO-8601 UTC timestamp');
/**
 * Persisted contract strings must be validated WITHOUT transforming them:
 * trimming during parse would change canonical content after its hash was
 * computed and break integrity verification. Callers trim untrusted input
 * before sealing artifacts.
 */
export const NonEmptyString = z.string().min(1).refine((value) => value.trim().length > 0, { message: 'must contain non-whitespace characters' });
export const SourceRefSchema = z.object({
    sourceId: NonEmptyString,
    locator: NonEmptyString,
    quote: z.string().optional(),
});
export const SourceKindSchema = z.enum(['brief', 'plan', 'file', 'manual', 'feedback']);
export const SourceSchema = z.object({
    sourceId: NonEmptyString,
    kind: SourceKindSchema,
    label: NonEmptyString,
    locator: NonEmptyString,
    contentHash: HashSchema,
    range: z.string().optional(),
    capturedAt: IsoDateSchema,
    authorized: z.boolean(),
});
export const ConfirmationStatusSchema = z.enum(['proposed', 'confirmed', 'rejected']);
export const FactSchema = z.object({
    factId: NonEmptyString,
    text: NonEmptyString,
    sourceRefs: z.array(SourceRefSchema).min(1),
    confirmationStatus: ConfirmationStatusSchema,
    confirmedBy: NonEmptyString.optional(),
    confirmedAt: IsoDateSchema.optional(),
});
export const ConstraintSchema = z.object({
    constraintId: NonEmptyString,
    text: NonEmptyString,
    classification: z.enum(['hard', 'soft']),
    rationale: z.string().optional(),
    sourceRefs: z.array(SourceRefSchema).optional(),
    confirmationStatus: ConfirmationStatusSchema,
    confirmedBy: NonEmptyString.optional(),
    confirmedAt: IsoDateSchema.optional(),
});
export const AssumptionStatusSchema = z.enum(['unverified', 'supported', 'refuted', 'inconclusive']);
export const AssumptionSchema = z.object({
    assumptionId: NonEmptyString,
    text: NonEmptyString,
    status: AssumptionStatusSchema,
    validationAction: z.string().optional(),
});
export const UnknownSchema = z.object({
    unknownId: NonEmptyString,
    text: NonEmptyString,
    impact: z.string().optional(),
    neededEvidence: z.string().optional(),
});
/** Provider/model provenance attached to model-derived artifacts. */
export const ModelProvenanceSchema = z.object({
    provider: NonEmptyString,
    model: NonEmptyString,
    modelVersion: z.string().optional(),
    promptId: NonEmptyString,
    promptVersion: NonEmptyString,
    promptHash: HashSchema,
    temperature: z.number().nullable().optional(),
    seed: z.union([z.number().int(), z.string()]).nullable().optional(),
    capabilities: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});
export const UsageSchema = z.object({
    inputTokens: z.number().int().nonnegative().nullable(),
    outputTokens: z.number().int().nonnegative().nullable(),
    totalTokens: z.number().int().nonnegative().nullable(),
    source: z.enum(['provider', 'estimated', 'unavailable']),
    estimatedCostUsd: z.number().nonnegative().nullable(),
});
export const UpstreamRefSchema = z.object({
    artifactId: NonEmptyString,
    artifactType: NonEmptyString,
    artifactHash: HashSchema,
});
export function issueSummary(error, limit = 8) {
    return error.issues.slice(0, limit).map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
}
export function parseOrThrow(schema, value, label, onError) {
    const result = schema.safeParse(value);
    if (result.success)
        return result.data;
    return onError(`${label} failed validation`, issueSummary(result.error));
}
//# sourceMappingURL=primitives.js.map