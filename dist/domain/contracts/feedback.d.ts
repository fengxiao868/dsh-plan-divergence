import { z } from 'zod';
export declare const FEEDBACK_STATUSES: readonly ["pending", "supported", "refuted", "inconclusive"];
export declare const FeedbackStatusSchema: z.ZodEnum<{
    supported: "supported";
    refuted: "refuted";
    inconclusive: "inconclusive";
    pending: "pending";
}>;
export type FeedbackStatus = z.infer<typeof FeedbackStatusSchema>;
export declare const FeedbackEvidenceSchema: z.ZodObject<{
    evidenceId: z.ZodOptional<z.ZodString>;
    source: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    contentHash: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type FeedbackEvidence = z.infer<typeof FeedbackEvidenceSchema>;
export declare const FeedbackInputSchema: z.ZodObject<{
    candidateId: z.ZodString;
    assumptionId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    reviewId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    verificationAction: z.ZodString;
    actualResult: z.ZodString;
    status: z.ZodEnum<{
        supported: "supported";
        refuted: "refuted";
        inconclusive: "inconclusive";
        pending: "pending";
    }>;
    evidenceRefs: z.ZodArray<z.ZodObject<{
        evidenceId: z.ZodOptional<z.ZodString>;
        source: z.ZodString;
        summary: z.ZodOptional<z.ZodString>;
        contentHash: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    recordedBy: z.ZodString;
    confirmationStatement: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type FeedbackInput = z.infer<typeof FeedbackInputSchema>;
export declare const FeedbackRecordSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"FeedbackRecord">;
    feedbackId: z.ZodString;
    runId: z.ZodString;
    contextHash: z.ZodString;
    candidateId: z.ZodString;
    assumptionId: z.ZodNullable<z.ZodString>;
    reviewId: z.ZodNullable<z.ZodString>;
    verificationAction: z.ZodString;
    actualResult: z.ZodString;
    status: z.ZodEnum<{
        supported: "supported";
        refuted: "refuted";
        inconclusive: "inconclusive";
        pending: "pending";
    }>;
    evidenceRefs: z.ZodArray<z.ZodObject<{
        evidenceId: z.ZodOptional<z.ZodString>;
        source: z.ZodString;
        summary: z.ZodOptional<z.ZodString>;
        contentHash: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    recordedBy: z.ZodString;
    recordedAt: z.ZodString;
    confirmation: z.ZodObject<{
        confirmedBy: z.ZodString;
        channel: z.ZodEnum<{
            manual: "manual";
            cli: "cli";
            "host-human": "host-human";
        }>;
        statement: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    promotesToFact: z.ZodLiteral<false>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type FeedbackRecord = z.infer<typeof FeedbackRecordSchema>;
export declare const FeedbackBatchSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"FeedbackBatch">;
    batchId: z.ZodString;
    runId: z.ZodString;
    contextHash: z.ZodString;
    feedbackIds: z.ZodArray<z.ZodString>;
    feedbackHash: z.ZodString;
    createdAt: z.ZodString;
}, z.core.$strip>;
export type FeedbackBatch = z.infer<typeof FeedbackBatchSchema>;
