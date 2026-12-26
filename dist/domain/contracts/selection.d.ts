import { z } from 'zod';
export declare const SELECTION_SLOTS: readonly ["safe_adopt", "innovative_explore", "experiment_validate"];
export declare const SelectionSlotSchema: z.ZodEnum<{
    safe_adopt: "safe_adopt";
    innovative_explore: "innovative_explore";
    experiment_validate: "experiment_validate";
}>;
export type SelectionSlot = z.infer<typeof SelectionSlotSchema>;
export declare const SLOT_LABELS: Record<SelectionSlot, string>;
export declare const RecommendationSchema: z.ZodObject<{
    slot: z.ZodEnum<{
        safe_adopt: "safe_adopt";
        innovative_explore: "innovative_explore";
        experiment_validate: "experiment_validate";
    }>;
    label: z.ZodString;
    candidateId: z.ZodString;
    mechanismGroup: z.ZodString;
    selectionBasis: z.ZodString;
    differences: z.ZodArray<z.ZodString>;
    requiredApprovals: z.ZodArray<z.ZodString>;
    conditions: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
export declare const SelectionReasonSchema: z.ZodObject<{
    candidateId: z.ZodString;
    reason: z.ZodString;
}, z.core.$strip>;
export declare const SelectionSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"Selection">;
    artifactId: z.ZodString;
    selectionId: z.ZodString;
    runId: z.ZodString;
    contextHash: z.ZodString;
    candidateSetHash: z.ZodString;
    reviewSetHash: z.ZodString;
    createdAt: z.ZodString;
    version: z.ZodNumber;
    previousSelectionHash: z.ZodNullable<z.ZodString>;
    recommendations: z.ZodArray<z.ZodObject<{
        slot: z.ZodEnum<{
            safe_adopt: "safe_adopt";
            innovative_explore: "innovative_explore";
            experiment_validate: "experiment_validate";
        }>;
        label: z.ZodString;
        candidateId: z.ZodString;
        mechanismGroup: z.ZodString;
        selectionBasis: z.ZodString;
        differences: z.ZodArray<z.ZodString>;
        requiredApprovals: z.ZodArray<z.ZodString>;
        conditions: z.ZodArray<z.ZodString>;
    }, z.core.$strip>>;
    selectedCandidateIds: z.ZodArray<z.ZodString>;
    mechanismGroups: z.ZodRecord<z.ZodString, z.ZodString>;
    selectionReasons: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        reason: z.ZodString;
    }, z.core.$strip>>;
    deferred: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        reason: z.ZodString;
    }, z.core.$strip>>;
    rejected: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        reason: z.ZodString;
    }, z.core.$strip>>;
    recommendationStatus: z.ZodEnum<{
        partial: "partial";
        full: "full";
        empty: "empty";
    }>;
    blockingIssues: z.ZodArray<z.ZodString>;
    selectionHash: z.ZodString;
    upstream: z.ZodArray<z.ZodObject<{
        artifactId: z.ZodString;
        artifactType: z.ZodString;
        artifactHash: z.ZodString;
    }, z.core.$strip>>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type Selection = z.infer<typeof SelectionSchema>;
