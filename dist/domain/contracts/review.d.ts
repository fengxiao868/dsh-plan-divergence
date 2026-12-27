import { z } from 'zod';
export declare const ScoreSchema: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
export type Score = z.infer<typeof ScoreSchema>;
export { RUBRIC_VERSION } from './primitives.js';
export declare const DimensionScoreSchema: z.ZodObject<{
    score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
    rationale: z.ZodString;
    evidenceRefs: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type DimensionScore = z.infer<typeof DimensionScoreSchema>;
export declare const DIMENSION_KEYS: readonly ["goalAlignment", "novelty", "feasibility", "verifiability", "riskControl"];
export type DimensionKey = (typeof DIMENSION_KEYS)[number];
export declare const ScoresSchema: z.ZodObject<{
    goalAlignment: z.ZodObject<{
        score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
        rationale: z.ZodString;
        evidenceRefs: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    novelty: z.ZodObject<{
        score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
        rationale: z.ZodString;
        evidenceRefs: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    feasibility: z.ZodObject<{
        score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
        rationale: z.ZodString;
        evidenceRefs: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    verifiability: z.ZodObject<{
        score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
        rationale: z.ZodString;
        evidenceRefs: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    riskControl: z.ZodObject<{
        score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
        rationale: z.ZodString;
        evidenceRefs: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
}, z.core.$strip>;
export type Scores = z.infer<typeof ScoresSchema>;
export declare const VerdictSchema: z.ZodEnum<{
    adopt: "adopt";
    experiment: "experiment";
    reject: "reject";
}>;
export type Verdict = z.infer<typeof VerdictSchema>;
export declare const UnsupportedClaimSchema: z.ZodObject<{
    claim: z.ZodString;
    reason: z.ZodString;
}, z.core.$strip>;
export type UnsupportedClaim = z.infer<typeof UnsupportedClaimSchema>;
export declare const VerificationItemSchema: z.ZodObject<{
    item: z.ZodString;
    action: z.ZodString;
    passCriteria: z.ZodString;
}, z.core.$strip>;
export type VerificationItem = z.infer<typeof VerificationItemSchema>;
export declare const BlockingIssueSchema: z.ZodObject<{
    code: z.ZodOptional<z.ZodString>;
    description: z.ZodString;
    severity: z.ZodEnum<{
        blocking: "blocking";
        warning: "warning";
    }>;
}, z.core.$strip>;
export type BlockingIssue = z.infer<typeof BlockingIssueSchema>;
export declare const ReviewSchema: z.ZodObject<{
    reviewId: z.ZodString;
    candidateId: z.ZodString;
    contextHash: z.ZodString;
    rubricVersion: z.ZodLiteral<"1.0.0">;
    scores: z.ZodObject<{
        goalAlignment: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        novelty: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        feasibility: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        verifiability: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        riskControl: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
    }, z.core.$strip>;
    weightedScore: z.ZodNullable<z.ZodNumber>;
    verdict: z.ZodEnum<{
        adopt: "adopt";
        experiment: "experiment";
        reject: "reject";
    }>;
    rationale: z.ZodString;
    evidenceRefs: z.ZodArray<z.ZodString>;
    unsupportedClaims: z.ZodArray<z.ZodObject<{
        claim: z.ZodString;
        reason: z.ZodString;
    }, z.core.$strip>>;
    verificationItems: z.ZodArray<z.ZodObject<{
        item: z.ZodString;
        action: z.ZodString;
        passCriteria: z.ZodString;
    }, z.core.$strip>>;
    blockingIssues: z.ZodArray<z.ZodObject<{
        code: z.ZodOptional<z.ZodString>;
        description: z.ZodString;
        severity: z.ZodEnum<{
            blocking: "blocking";
            warning: "warning";
        }>;
    }, z.core.$strip>>;
    hardConstraintViolations: z.ZodArray<z.ZodString>;
    uncertainties: z.ZodArray<z.ZodString>;
    policyAdjustments: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type Review = z.infer<typeof ReviewSchema>;
/** Model-facing review row: same fields without server-assigned identity or policy fields. */
export declare const ReviewDraftSchema: z.ZodObject<{
    candidateId: z.ZodString;
    scores: z.ZodObject<{
        goalAlignment: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        novelty: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        feasibility: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        verifiability: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        riskControl: z.ZodObject<{
            score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
            rationale: z.ZodString;
            evidenceRefs: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
    }, z.core.$strip>;
    verdict: z.ZodEnum<{
        adopt: "adopt";
        experiment: "experiment";
        reject: "reject";
    }>;
    rationale: z.ZodString;
    evidenceRefs: z.ZodArray<z.ZodString>;
    unsupportedClaims: z.ZodArray<z.ZodObject<{
        claim: z.ZodString;
        reason: z.ZodString;
    }, z.core.$strip>>;
    verificationItems: z.ZodArray<z.ZodObject<{
        item: z.ZodString;
        action: z.ZodString;
        passCriteria: z.ZodString;
    }, z.core.$strip>>;
    blockingIssues: z.ZodArray<z.ZodObject<{
        code: z.ZodOptional<z.ZodString>;
        description: z.ZodString;
        severity: z.ZodEnum<{
            blocking: "blocking";
            warning: "warning";
        }>;
    }, z.core.$strip>>;
    hardConstraintViolations: z.ZodArray<z.ZodString>;
    uncertainties: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type ReviewDraft = z.infer<typeof ReviewDraftSchema>;
export declare const ReviewSetSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"ReviewSet">;
    artifactId: z.ZodString;
    runId: z.ZodString;
    contextHash: z.ZodString;
    candidateSetHash: z.ZodString;
    createdAt: z.ZodString;
    version: z.ZodNumber;
    status: z.ZodEnum<{
        partial: "partial";
        complete: "complete";
    }>;
    rubricVersion: z.ZodLiteral<"1.0.0">;
    reviews: z.ZodArray<z.ZodObject<{
        reviewId: z.ZodString;
        candidateId: z.ZodString;
        contextHash: z.ZodString;
        rubricVersion: z.ZodLiteral<"1.0.0">;
        scores: z.ZodObject<{
            goalAlignment: z.ZodObject<{
                score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
                rationale: z.ZodString;
                evidenceRefs: z.ZodArray<z.ZodString>;
            }, z.core.$strip>;
            novelty: z.ZodObject<{
                score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
                rationale: z.ZodString;
                evidenceRefs: z.ZodArray<z.ZodString>;
            }, z.core.$strip>;
            feasibility: z.ZodObject<{
                score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
                rationale: z.ZodString;
                evidenceRefs: z.ZodArray<z.ZodString>;
            }, z.core.$strip>;
            verifiability: z.ZodObject<{
                score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
                rationale: z.ZodString;
                evidenceRefs: z.ZodArray<z.ZodString>;
            }, z.core.$strip>;
            riskControl: z.ZodObject<{
                score: z.ZodUnion<readonly [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<"unknown">]>;
                rationale: z.ZodString;
                evidenceRefs: z.ZodArray<z.ZodString>;
            }, z.core.$strip>;
        }, z.core.$strip>;
        weightedScore: z.ZodNullable<z.ZodNumber>;
        verdict: z.ZodEnum<{
            adopt: "adopt";
            experiment: "experiment";
            reject: "reject";
        }>;
        rationale: z.ZodString;
        evidenceRefs: z.ZodArray<z.ZodString>;
        unsupportedClaims: z.ZodArray<z.ZodObject<{
            claim: z.ZodString;
            reason: z.ZodString;
        }, z.core.$strip>>;
        verificationItems: z.ZodArray<z.ZodObject<{
            item: z.ZodString;
            action: z.ZodString;
            passCriteria: z.ZodString;
        }, z.core.$strip>>;
        blockingIssues: z.ZodArray<z.ZodObject<{
            code: z.ZodOptional<z.ZodString>;
            description: z.ZodString;
            severity: z.ZodEnum<{
                blocking: "blocking";
                warning: "warning";
            }>;
        }, z.core.$strip>>;
        hardConstraintViolations: z.ZodArray<z.ZodString>;
        uncertainties: z.ZodArray<z.ZodString>;
        policyAdjustments: z.ZodArray<z.ZodString>;
    }, z.core.$strip>>;
    missingCandidateIds: z.ZodArray<z.ZodString>;
    reviewMode: z.ZodOptional<z.ZodEnum<{
        full: "full";
        affected_only: "affected_only";
    }>>;
    reReviewedCandidateIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    reviewOrder: z.ZodArray<z.ZodString>;
    reviewOrderSeed: z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>;
    repairAttempts: z.ZodOptional<z.ZodNumber>;
    repairProblems: z.ZodOptional<z.ZodArray<z.ZodString>>;
    provenance: z.ZodObject<{
        provider: z.ZodString;
        model: z.ZodString;
        promptId: z.ZodString;
        promptVersion: z.ZodString;
        promptHash: z.ZodString;
    }, z.core.$strip>;
    previousReviewSetHash: z.ZodNullable<z.ZodString>;
    feedbackIds: z.ZodArray<z.ZodString>;
    feedbackHash: z.ZodNullable<z.ZodString>;
    upstream: z.ZodArray<z.ZodObject<{
        artifactId: z.ZodString;
        artifactType: z.ZodString;
        artifactHash: z.ZodString;
    }, z.core.$strip>>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type ReviewSet = z.infer<typeof ReviewSetSchema>;
