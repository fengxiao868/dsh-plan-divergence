import { z } from 'zod';
/** Schema version shared by every persisted contract. */
export declare const SCHEMA_VERSION: "1.0.0";
/** Frozen rubric version. Any change requires a new version and ADR/RFC. */
export declare const RUBRIC_VERSION: "1.0.0";
export declare const SchemaVersionSchema: z.ZodLiteral<"1.0.0">;
export declare const HashSchema: z.ZodString;
export declare const IsoDateSchema: z.ZodString;
/**
 * Persisted contract strings must be validated WITHOUT transforming them:
 * trimming during parse would change canonical content after its hash was
 * computed and break integrity verification. Callers trim untrusted input
 * before sealing artifacts.
 */
export declare const NonEmptyString: z.ZodString;
export declare const SourceRefSchema: z.ZodObject<{
    sourceId: z.ZodString;
    locator: z.ZodString;
    quote: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type SourceRef = z.infer<typeof SourceRefSchema>;
export declare const SourceKindSchema: z.ZodEnum<{
    brief: "brief";
    plan: "plan";
    file: "file";
    manual: "manual";
    feedback: "feedback";
}>;
export type SourceKind = z.infer<typeof SourceKindSchema>;
export declare const SourceSchema: z.ZodObject<{
    sourceId: z.ZodString;
    kind: z.ZodEnum<{
        brief: "brief";
        plan: "plan";
        file: "file";
        manual: "manual";
        feedback: "feedback";
    }>;
    label: z.ZodString;
    locator: z.ZodString;
    contentHash: z.ZodString;
    range: z.ZodOptional<z.ZodString>;
    capturedAt: z.ZodString;
    authorized: z.ZodBoolean;
}, z.core.$strip>;
export type Source = z.infer<typeof SourceSchema>;
export declare const ConfirmationStatusSchema: z.ZodEnum<{
    proposed: "proposed";
    confirmed: "confirmed";
    rejected: "rejected";
}>;
export type ConfirmationStatus = z.infer<typeof ConfirmationStatusSchema>;
export declare const FactSchema: z.ZodObject<{
    factId: z.ZodString;
    text: z.ZodString;
    sourceRefs: z.ZodArray<z.ZodObject<{
        sourceId: z.ZodString;
        locator: z.ZodString;
        quote: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    confirmationStatus: z.ZodEnum<{
        proposed: "proposed";
        confirmed: "confirmed";
        rejected: "rejected";
    }>;
    confirmedBy: z.ZodOptional<z.ZodString>;
    confirmedAt: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type Fact = z.infer<typeof FactSchema>;
export declare const ConstraintSchema: z.ZodObject<{
    constraintId: z.ZodString;
    text: z.ZodString;
    classification: z.ZodEnum<{
        hard: "hard";
        soft: "soft";
    }>;
    rationale: z.ZodOptional<z.ZodString>;
    sourceRefs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        sourceId: z.ZodString;
        locator: z.ZodString;
        quote: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    confirmationStatus: z.ZodEnum<{
        proposed: "proposed";
        confirmed: "confirmed";
        rejected: "rejected";
    }>;
    confirmedBy: z.ZodOptional<z.ZodString>;
    confirmedAt: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type ContextConstraint = z.infer<typeof ConstraintSchema>;
export declare const AssumptionStatusSchema: z.ZodEnum<{
    unverified: "unverified";
    supported: "supported";
    refuted: "refuted";
    inconclusive: "inconclusive";
}>;
export type AssumptionStatus = z.infer<typeof AssumptionStatusSchema>;
export declare const AssumptionSchema: z.ZodObject<{
    assumptionId: z.ZodString;
    text: z.ZodString;
    status: z.ZodEnum<{
        unverified: "unverified";
        supported: "supported";
        refuted: "refuted";
        inconclusive: "inconclusive";
    }>;
    validationAction: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type Assumption = z.infer<typeof AssumptionSchema>;
export declare const UnknownSchema: z.ZodObject<{
    unknownId: z.ZodString;
    text: z.ZodString;
    impact: z.ZodOptional<z.ZodString>;
    neededEvidence: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type UnknownItem = z.infer<typeof UnknownSchema>;
/** Provider/model provenance attached to model-derived artifacts. */
export declare const ModelProvenanceSchema: z.ZodObject<{
    provider: z.ZodString;
    model: z.ZodString;
    modelVersion: z.ZodOptional<z.ZodString>;
    promptId: z.ZodString;
    promptVersion: z.ZodString;
    promptHash: z.ZodString;
    temperature: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    seed: z.ZodOptional<z.ZodNullable<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>>;
    capabilities: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean, z.ZodNull]>>>;
}, z.core.$strip>;
export type ModelProvenance = z.infer<typeof ModelProvenanceSchema>;
export declare const UsageSchema: z.ZodObject<{
    inputTokens: z.ZodNullable<z.ZodNumber>;
    outputTokens: z.ZodNullable<z.ZodNumber>;
    totalTokens: z.ZodNullable<z.ZodNumber>;
    source: z.ZodEnum<{
        provider: "provider";
        estimated: "estimated";
        unavailable: "unavailable";
    }>;
    estimatedCostUsd: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export type Usage = z.infer<typeof UsageSchema>;
export declare const UpstreamRefSchema: z.ZodObject<{
    artifactId: z.ZodString;
    artifactType: z.ZodString;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type UpstreamRef = z.infer<typeof UpstreamRefSchema>;
export declare function issueSummary(error: z.ZodError, limit?: number): string[];
export declare function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown, label: string, onError: (message: string, details: unknown) => never): z.infer<T>;
