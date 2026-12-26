import { z } from 'zod';
export declare const PlanDeltaClaimSchema: z.ZodObject<{
    kind: z.ZodEnum<{
        fact: "fact";
        inference: "inference";
        assumption: "assumption";
        action: "action";
        validation: "validation";
        risk: "risk";
    }>;
    text: z.ZodString;
    factRefs: z.ZodArray<z.ZodString>;
    assumptionRefs: z.ZodArray<z.ZodString>;
    evidenceRefs: z.ZodArray<z.ZodString>;
    conditions: z.ZodOptional<z.ZodArray<z.ZodString>>;
    claimId: z.ZodString;
    verificationStatus: z.ZodOptional<z.ZodEnum<{
        unverified: "unverified";
        supported: "supported";
        refuted: "refuted";
        inconclusive: "inconclusive";
        pending: "pending";
        not_applicable: "not_applicable";
    }>>;
    blocking: z.ZodOptional<z.ZodBoolean>;
    sourceCandidateId: z.ZodString;
    reviewId: z.ZodString;
}, z.core.$strip>;
export type PlanDeltaClaim = z.infer<typeof PlanDeltaClaimSchema>;
export declare const DeltaSourceSchema: z.ZodObject<{
    candidateId: z.ZodString;
    reviewId: z.ZodString;
    verdict: z.ZodEnum<{
        adopt: "adopt";
        experiment: "experiment";
        reject: "reject";
    }>;
    slot: z.ZodUnion<[z.ZodEnum<{
        safe_adopt: "safe_adopt";
        innovative_explore: "innovative_explore";
        experiment_validate: "experiment_validate";
    }>, z.ZodLiteral<"human_selected">]>;
    title: z.ZodString;
    mechanismGroup: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type DeltaSource = z.infer<typeof DeltaSourceSchema>;
export declare const VerificationTaskSchema: z.ZodObject<{
    taskId: z.ZodString;
    candidateId: z.ZodString;
    reviewId: z.ZodString;
    kind: z.ZodEnum<{
        experiment_only: "experiment_only";
        first_experiment: "first_experiment";
    }>;
    status: z.ZodEnum<{
        pending_human_approval: "pending_human_approval";
        pending_validation: "pending_validation";
    }>;
    action: z.ZodString;
    expectedEvidence: z.ZodArray<z.ZodString>;
    passCriteria: z.ZodArray<z.ZodString>;
    stopSignal: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type VerificationTask = z.infer<typeof VerificationTaskSchema>;
export declare const DeltaSectionSchema: z.ZodObject<{
    sectionId: z.ZodString;
    candidateId: z.ZodString;
    reviewId: z.ZodString;
    heading: z.ZodString;
    markdown: z.ZodString;
}, z.core.$strip>;
export type DeltaSection = z.infer<typeof DeltaSectionSchema>;
export declare const DeltaConflictSchema: z.ZodObject<{
    code: z.ZodString;
    description: z.ZodString;
    candidateId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type DeltaConflict = z.infer<typeof DeltaConflictSchema>;
/** Everything that defines a delta; markdown, appendix, diff and hashes are derived from it. */
export declare const PlanDeltaCoreSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"PlanDelta">;
    runId: z.ZodString;
    contextHash: z.ZodString;
    selectionHash: z.ZodString;
    candidateSetHash: z.ZodString;
    reviewSetHash: z.ZodString;
    status: z.ZodEnum<{
        ready: "ready";
        blocked: "blocked";
    }>;
    targetPlanIdentity: z.ZodString;
    planPath: z.ZodNullable<z.ZodString>;
    planHash: z.ZodString;
    basePlanFile: z.ZodLiteral<"plan.base.md">;
    humanSelectedCandidateIds: z.ZodArray<z.ZodString>;
    portfolioCandidateIds: z.ZodArray<z.ZodString>;
    sources: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        reviewId: z.ZodString;
        verdict: z.ZodEnum<{
            adopt: "adopt";
            experiment: "experiment";
            reject: "reject";
        }>;
        slot: z.ZodUnion<[z.ZodEnum<{
            safe_adopt: "safe_adopt";
            innovative_explore: "innovative_explore";
            experiment_validate: "experiment_validate";
        }>, z.ZodLiteral<"human_selected">]>;
        title: z.ZodString;
        mechanismGroup: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    claims: z.ZodArray<z.ZodObject<{
        kind: z.ZodEnum<{
            fact: "fact";
            inference: "inference";
            assumption: "assumption";
            action: "action";
            validation: "validation";
            risk: "risk";
        }>;
        text: z.ZodString;
        factRefs: z.ZodArray<z.ZodString>;
        assumptionRefs: z.ZodArray<z.ZodString>;
        evidenceRefs: z.ZodArray<z.ZodString>;
        conditions: z.ZodOptional<z.ZodArray<z.ZodString>>;
        claimId: z.ZodString;
        verificationStatus: z.ZodOptional<z.ZodEnum<{
            unverified: "unverified";
            supported: "supported";
            refuted: "refuted";
            inconclusive: "inconclusive";
            pending: "pending";
            not_applicable: "not_applicable";
        }>>;
        blocking: z.ZodOptional<z.ZodBoolean>;
        sourceCandidateId: z.ZodString;
        reviewId: z.ZodString;
    }, z.core.$strip>>;
    sections: z.ZodArray<z.ZodObject<{
        sectionId: z.ZodString;
        candidateId: z.ZodString;
        reviewId: z.ZodString;
        heading: z.ZodString;
        markdown: z.ZodString;
    }, z.core.$strip>>;
    verificationTasks: z.ZodArray<z.ZodObject<{
        taskId: z.ZodString;
        candidateId: z.ZodString;
        reviewId: z.ZodString;
        kind: z.ZodEnum<{
            experiment_only: "experiment_only";
            first_experiment: "first_experiment";
        }>;
        status: z.ZodEnum<{
            pending_human_approval: "pending_human_approval";
            pending_validation: "pending_validation";
        }>;
        action: z.ZodString;
        expectedEvidence: z.ZodArray<z.ZodString>;
        passCriteria: z.ZodArray<z.ZodString>;
        stopSignal: z.ZodArray<z.ZodString>;
    }, z.core.$strip>>;
    conflicts: z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        description: z.ZodString;
        candidateId: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    blockingIssues: z.ZodArray<z.ZodString>;
    provenance: z.ZodObject<{
        merger: z.ZodString;
        mergerVersion: z.ZodString;
        note: z.ZodString;
    }, z.core.$strip>;
    upstream: z.ZodArray<z.ZodObject<{
        artifactId: z.ZodString;
        artifactType: z.ZodString;
        artifactHash: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type PlanDeltaCore = z.infer<typeof PlanDeltaCoreSchema>;
export declare const PlanDeltaSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"PlanDelta">;
    runId: z.ZodString;
    contextHash: z.ZodString;
    selectionHash: z.ZodString;
    candidateSetHash: z.ZodString;
    reviewSetHash: z.ZodString;
    status: z.ZodEnum<{
        ready: "ready";
        blocked: "blocked";
    }>;
    targetPlanIdentity: z.ZodString;
    planPath: z.ZodNullable<z.ZodString>;
    planHash: z.ZodString;
    basePlanFile: z.ZodLiteral<"plan.base.md">;
    humanSelectedCandidateIds: z.ZodArray<z.ZodString>;
    portfolioCandidateIds: z.ZodArray<z.ZodString>;
    sources: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        reviewId: z.ZodString;
        verdict: z.ZodEnum<{
            adopt: "adopt";
            experiment: "experiment";
            reject: "reject";
        }>;
        slot: z.ZodUnion<[z.ZodEnum<{
            safe_adopt: "safe_adopt";
            innovative_explore: "innovative_explore";
            experiment_validate: "experiment_validate";
        }>, z.ZodLiteral<"human_selected">]>;
        title: z.ZodString;
        mechanismGroup: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    claims: z.ZodArray<z.ZodObject<{
        kind: z.ZodEnum<{
            fact: "fact";
            inference: "inference";
            assumption: "assumption";
            action: "action";
            validation: "validation";
            risk: "risk";
        }>;
        text: z.ZodString;
        factRefs: z.ZodArray<z.ZodString>;
        assumptionRefs: z.ZodArray<z.ZodString>;
        evidenceRefs: z.ZodArray<z.ZodString>;
        conditions: z.ZodOptional<z.ZodArray<z.ZodString>>;
        claimId: z.ZodString;
        verificationStatus: z.ZodOptional<z.ZodEnum<{
            unverified: "unverified";
            supported: "supported";
            refuted: "refuted";
            inconclusive: "inconclusive";
            pending: "pending";
            not_applicable: "not_applicable";
        }>>;
        blocking: z.ZodOptional<z.ZodBoolean>;
        sourceCandidateId: z.ZodString;
        reviewId: z.ZodString;
    }, z.core.$strip>>;
    sections: z.ZodArray<z.ZodObject<{
        sectionId: z.ZodString;
        candidateId: z.ZodString;
        reviewId: z.ZodString;
        heading: z.ZodString;
        markdown: z.ZodString;
    }, z.core.$strip>>;
    verificationTasks: z.ZodArray<z.ZodObject<{
        taskId: z.ZodString;
        candidateId: z.ZodString;
        reviewId: z.ZodString;
        kind: z.ZodEnum<{
            experiment_only: "experiment_only";
            first_experiment: "first_experiment";
        }>;
        status: z.ZodEnum<{
            pending_human_approval: "pending_human_approval";
            pending_validation: "pending_validation";
        }>;
        action: z.ZodString;
        expectedEvidence: z.ZodArray<z.ZodString>;
        passCriteria: z.ZodArray<z.ZodString>;
        stopSignal: z.ZodArray<z.ZodString>;
    }, z.core.$strip>>;
    conflicts: z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        description: z.ZodString;
        candidateId: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    blockingIssues: z.ZodArray<z.ZodString>;
    provenance: z.ZodObject<{
        merger: z.ZodString;
        mergerVersion: z.ZodString;
        note: z.ZodString;
    }, z.core.$strip>;
    upstream: z.ZodArray<z.ZodObject<{
        artifactId: z.ZodString;
        artifactType: z.ZodString;
        artifactHash: z.ZodString;
    }, z.core.$strip>>;
    deltaId: z.ZodString;
    createdAt: z.ZodString;
    appendix: z.ZodString;
    proposedPlanFile: z.ZodLiteral<"plan.proposed.md">;
    diffFile: z.ZodLiteral<"plan.diff">;
    approvalRequestFile: z.ZodLiteral<"approval-request.json">;
    renderedDiff: z.ZodString;
    previewHash: z.ZodString;
    deltaHash: z.ZodString;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type PlanDelta = z.infer<typeof PlanDeltaSchema>;
export declare const ApprovalRequestSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"ApprovalRequest">;
    approvalRequestId: z.ZodString;
    runId: z.ZodString;
    createdAt: z.ZodString;
    state: z.ZodLiteral<"pending_human_approval">;
    targetPlanIdentity: z.ZodString;
    planPath: z.ZodNullable<z.ZodString>;
    planHash: z.ZodString;
    contextHash: z.ZodString;
    selectionHash: z.ZodString;
    deltaHash: z.ZodString;
    previewHash: z.ZodString;
    proposedPlanFile: z.ZodLiteral<"plan.proposed.md">;
    basePlanFile: z.ZodLiteral<"plan.base.md">;
    deltaFile: z.ZodLiteral<"plan.delta.json">;
    diffFile: z.ZodLiteral<"plan.diff">;
    requiredActorRole: z.ZodLiteral<"plan_owner">;
    requestedApprovals: z.ZodArray<z.ZodString>;
    warnings: z.ZodArray<z.ZodString>;
    instructions: z.ZodArray<z.ZodString>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type ApprovalRequest = z.infer<typeof ApprovalRequestSchema>;
