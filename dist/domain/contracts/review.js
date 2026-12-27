import { z } from 'zod';
import { HashSchema, IsoDateSchema, NonEmptyString, RUBRIC_VERSION, SchemaVersionSchema, UpstreamRefSchema, } from './primitives.js';
export const ScoreSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal('unknown')]);
export { RUBRIC_VERSION } from './primitives.js';
export const DimensionScoreSchema = z.object({
    score: ScoreSchema,
    rationale: NonEmptyString,
    evidenceRefs: z.array(NonEmptyString),
});
export const DIMENSION_KEYS = ['goalAlignment', 'novelty', 'feasibility', 'verifiability', 'riskControl'];
export const ScoresSchema = z.object({
    goalAlignment: DimensionScoreSchema,
    novelty: DimensionScoreSchema,
    feasibility: DimensionScoreSchema,
    verifiability: DimensionScoreSchema,
    riskControl: DimensionScoreSchema,
});
export const VerdictSchema = z.enum(['adopt', 'experiment', 'reject']);
export const UnsupportedClaimSchema = z.object({
    claim: NonEmptyString,
    reason: NonEmptyString,
});
export const VerificationItemSchema = z.object({
    item: NonEmptyString,
    action: NonEmptyString,
    passCriteria: NonEmptyString,
});
export const BlockingIssueSchema = z.object({
    code: z.string().optional(),
    description: NonEmptyString,
    severity: z.enum(['blocking', 'warning']),
});
export const ReviewSchema = z.object({
    reviewId: NonEmptyString,
    candidateId: NonEmptyString,
    contextHash: HashSchema,
    rubricVersion: z.literal(RUBRIC_VERSION),
    scores: ScoresSchema,
    /** Weighted 0–100 score; null whenever any dimension is unknown. Auxiliary only. */
    weightedScore: z.number().min(0).max(100).nullable(),
    verdict: VerdictSchema,
    rationale: NonEmptyString,
    evidenceRefs: z.array(NonEmptyString),
    unsupportedClaims: z.array(UnsupportedClaimSchema),
    verificationItems: z.array(VerificationItemSchema),
    blockingIssues: z.array(BlockingIssueSchema),
    hardConstraintViolations: z.array(NonEmptyString),
    uncertainties: z.array(NonEmptyString),
    policyAdjustments: z.array(NonEmptyString),
});
/** Model-facing review row: same fields without server-assigned identity or policy fields. */
export const ReviewDraftSchema = z.object({
    candidateId: NonEmptyString,
    scores: ScoresSchema,
    verdict: VerdictSchema,
    rationale: NonEmptyString,
    /** At least one known context/feedback ID is required for a new model review. */
    evidenceRefs: z.array(NonEmptyString).min(1),
    unsupportedClaims: z.array(UnsupportedClaimSchema),
    verificationItems: z.array(VerificationItemSchema),
    blockingIssues: z.array(BlockingIssueSchema),
    hardConstraintViolations: z.array(NonEmptyString),
    uncertainties: z.array(NonEmptyString),
});
export const ReviewSetSchema = z.object({
    schemaVersion: SchemaVersionSchema,
    artifactType: z.literal('ReviewSet'),
    artifactId: NonEmptyString,
    runId: NonEmptyString,
    contextHash: HashSchema,
    candidateSetHash: HashSchema,
    createdAt: IsoDateSchema,
    version: z.number().int().positive(),
    status: z.enum(['complete', 'partial']),
    rubricVersion: z.literal(RUBRIC_VERSION),
    reviews: z.array(ReviewSchema),
    missingCandidateIds: z.array(NonEmptyString),
    /**
     * "full" reviews every accepted candidate; "affected_only" re-reviews only
     * candidates linked to concrete human feedback and carries all other
     * reviews forward from the previous complete ReviewSet. Optional for
     * backward compatibility with artifacts created before incremental review.
     */
    reviewMode: z.enum(['full', 'affected_only']).optional(),
    /** Candidate IDs actually sent to the reviewer in this version (subset for affected_only). */
    reReviewedCandidateIds: z.array(NonEmptyString).optional(),
    reviewOrder: z.array(NonEmptyString),
    reviewOrderSeed: z.union([z.number().int(), z.string()]),
    /** Number of validation-repair calls made after the initial review call (0 or omitted = none). */
    repairAttempts: z.number().int().nonnegative().optional(),
    /** Validation problems that triggered each repair call. */
    repairProblems: z.array(NonEmptyString).optional(),
    provenance: z.object({
        provider: NonEmptyString,
        model: NonEmptyString,
        promptId: NonEmptyString,
        promptVersion: NonEmptyString,
        promptHash: HashSchema,
    }),
    previousReviewSetHash: HashSchema.nullable(),
    feedbackIds: z.array(NonEmptyString),
    feedbackHash: HashSchema.nullable(),
    upstream: z.array(UpstreamRefSchema),
    artifactHash: HashSchema,
});
//# sourceMappingURL=review.js.map