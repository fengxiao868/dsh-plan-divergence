import { z } from 'zod';
export declare const STRATEGY_IDS: readonly ["contrarian", "analogy", "premortem"];
export declare const StrategyIdSchema: z.ZodEnum<{
    contrarian: "contrarian";
    analogy: "analogy";
    premortem: "premortem";
}>;
export type StrategyId = z.infer<typeof StrategyIdSchema>;
export declare const STRATEGY_LABELS: Record<StrategyId, string>;
export declare const ClaimKindSchema: z.ZodEnum<{
    fact: "fact";
    inference: "inference";
    assumption: "assumption";
    action: "action";
    validation: "validation";
    risk: "risk";
}>;
export type ClaimKind = z.infer<typeof ClaimKindSchema>;
export declare const CLAIM_KIND_LABELS: Record<ClaimKind, string>;
/** Claim as submitted by a generator (identifiers are assigned by the normalizer). */
export declare const ClaimDraftSchema: z.ZodObject<{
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
}, z.core.$strip>;
export type ClaimDraft = z.infer<typeof ClaimDraftSchema>;
export declare const ClaimSchema: z.ZodObject<{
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
    sourceCandidateId: z.ZodOptional<z.ZodString>;
    reviewId: z.ZodOptional<z.ZodString>;
    verificationStatus: z.ZodOptional<z.ZodEnum<{
        unverified: "unverified";
        supported: "supported";
        refuted: "refuted";
        inconclusive: "inconclusive";
        pending: "pending";
        not_applicable: "not_applicable";
    }>>;
    blocking: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
export type Claim = z.infer<typeof ClaimSchema>;
export declare const CandidateAssumptionDraftSchema: z.ZodObject<{
    assumptionId: z.ZodOptional<z.ZodString>;
    text: z.ZodString;
    validationAction: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type CandidateAssumptionDraft = z.infer<typeof CandidateAssumptionDraftSchema>;
export declare const CandidateAssumptionSchema: z.ZodObject<{
    assumptionId: z.ZodString;
    text: z.ZodString;
    validationAction: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type CandidateAssumption = z.infer<typeof CandidateAssumptionSchema>;
/** The exact structure a divergence strategy must return for each candidate. */
export declare const CandidateDraftSchema: z.ZodObject<{
    title: z.ZodString;
    mechanism: z.ZodString;
    rationale: z.ZodString;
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
    }, z.core.$strip>>;
    factRefs: z.ZodArray<z.ZodString>;
    constraintRefs: z.ZodArray<z.ZodString>;
    assumptions: z.ZodArray<z.ZodObject<{
        assumptionId: z.ZodOptional<z.ZodString>;
        text: z.ZodString;
        validationAction: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    firstExperiment: z.ZodString;
    expectedEvidence: z.ZodArray<z.ZodString>;
    passCriteria: z.ZodArray<z.ZodString>;
    stopSignal: z.ZodArray<z.ZodString>;
    expectedBenefit: z.ZodArray<z.ZodString>;
    tradeoffs: z.ZodArray<z.ZodString>;
    riskNotes: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type CandidateDraft = z.infer<typeof CandidateDraftSchema>;
export declare const CandidateSchema: z.ZodObject<{
    candidateId: z.ZodString;
    strategyId: z.ZodEnum<{
        contrarian: "contrarian";
        analogy: "analogy";
        premortem: "premortem";
    }>;
    title: z.ZodString;
    mechanism: z.ZodString;
    rationale: z.ZodString;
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
        sourceCandidateId: z.ZodOptional<z.ZodString>;
        reviewId: z.ZodOptional<z.ZodString>;
        verificationStatus: z.ZodOptional<z.ZodEnum<{
            unverified: "unverified";
            supported: "supported";
            refuted: "refuted";
            inconclusive: "inconclusive";
            pending: "pending";
            not_applicable: "not_applicable";
        }>>;
        blocking: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>>;
    factRefs: z.ZodArray<z.ZodString>;
    constraintRefs: z.ZodArray<z.ZodString>;
    assumptions: z.ZodArray<z.ZodObject<{
        assumptionId: z.ZodString;
        text: z.ZodString;
        validationAction: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    firstExperiment: z.ZodString;
    expectedEvidence: z.ZodArray<z.ZodString>;
    passCriteria: z.ZodArray<z.ZodString>;
    stopSignal: z.ZodArray<z.ZodString>;
    expectedBenefit: z.ZodArray<z.ZodString>;
    tradeoffs: z.ZodArray<z.ZodString>;
    riskNotes: z.ZodArray<z.ZodString>;
    contextHash: z.ZodString;
    normalizationGroup: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type Candidate = z.infer<typeof CandidateSchema>;
/** Model-facing response envelope for one strategy request. */
export declare const DivergenceResponseSchema: z.ZodObject<{
    candidates: z.ZodArray<z.ZodUnknown>;
}, z.core.$strip>;
export type DivergenceResponse = z.infer<typeof DivergenceResponseSchema>;
export declare const StrategyRunStatusSchema: z.ZodEnum<{
    ok: "ok";
    invalid_output: "invalid_output";
    failed: "failed";
    skipped: "skipped";
}>;
export declare const StrategyRunSummarySchema: z.ZodObject<{
    strategyId: z.ZodEnum<{
        contrarian: "contrarian";
        analogy: "analogy";
        premortem: "premortem";
    }>;
    status: z.ZodEnum<{
        ok: "ok";
        invalid_output: "invalid_output";
        failed: "failed";
        skipped: "skipped";
        partial: "partial";
    }>;
    attempts: z.ZodNumber;
    promptId: z.ZodString;
    promptVersion: z.ZodString;
    promptHash: z.ZodString;
    provider: z.ZodOptional<z.ZodString>;
    model: z.ZodOptional<z.ZodString>;
    rawCandidateCount: z.ZodNumber;
    validCount: z.ZodNumber;
    error: z.ZodOptional<z.ZodString>;
    usage: z.ZodOptional<z.ZodObject<{
        inputTokens: z.ZodNullable<z.ZodNumber>;
        outputTokens: z.ZodNullable<z.ZodNumber>;
        totalTokens: z.ZodNullable<z.ZodNumber>;
        source: z.ZodEnum<{
            provider: "provider";
            estimated: "estimated";
            unavailable: "unavailable";
        }>;
        estimatedCostUsd: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type StrategyRunSummary = z.infer<typeof StrategyRunSummarySchema>;
/** Artifact written to candidates.raw.json (pre-normalization). */
export declare const RawCandidateLogSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"RawCandidateLog">;
    artifactId: z.ZodString;
    runId: z.ZodString;
    contextHash: z.ZodString;
    createdAt: z.ZodString;
    provider: z.ZodString;
    model: z.ZodString;
    seed: z.ZodNullable<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    strategies: z.ZodArray<z.ZodObject<{
        summary: z.ZodObject<{
            strategyId: z.ZodEnum<{
                contrarian: "contrarian";
                analogy: "analogy";
                premortem: "premortem";
            }>;
            status: z.ZodEnum<{
                ok: "ok";
                invalid_output: "invalid_output";
                failed: "failed";
                skipped: "skipped";
                partial: "partial";
            }>;
            attempts: z.ZodNumber;
            promptId: z.ZodString;
            promptVersion: z.ZodString;
            promptHash: z.ZodString;
            provider: z.ZodOptional<z.ZodString>;
            model: z.ZodOptional<z.ZodString>;
            rawCandidateCount: z.ZodNumber;
            validCount: z.ZodNumber;
            error: z.ZodOptional<z.ZodString>;
            usage: z.ZodOptional<z.ZodObject<{
                inputTokens: z.ZodNullable<z.ZodNumber>;
                outputTokens: z.ZodNullable<z.ZodNumber>;
                totalTokens: z.ZodNullable<z.ZodNumber>;
                source: z.ZodEnum<{
                    provider: "provider";
                    estimated: "estimated";
                    unavailable: "unavailable";
                }>;
                estimatedCostUsd: z.ZodNullable<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        rawText: z.ZodOptional<z.ZodString>;
        candidates: z.ZodArray<z.ZodUnknown>;
    }, z.core.$strip>>;
    usage: z.ZodArray<z.ZodObject<{
        inputTokens: z.ZodNullable<z.ZodNumber>;
        outputTokens: z.ZodNullable<z.ZodNumber>;
        totalTokens: z.ZodNullable<z.ZodNumber>;
        source: z.ZodEnum<{
            provider: "provider";
            estimated: "estimated";
            unavailable: "unavailable";
        }>;
        estimatedCostUsd: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type RawCandidateLog = z.infer<typeof RawCandidateLogSchema>;
export declare const DuplicateRecordSchema: z.ZodObject<{
    candidateId: z.ZodString;
    duplicateOf: z.ZodString;
    similarity: z.ZodNumber;
    reason: z.ZodString;
}, z.core.$strip>;
export type DuplicateRecord = z.infer<typeof DuplicateRecordSchema>;
export declare const RejectedCandidateSchema: z.ZodObject<{
    strategyId: z.ZodString;
    title: z.ZodOptional<z.ZodString>;
    reasons: z.ZodArray<z.ZodString>;
    raw: z.ZodOptional<z.ZodUnknown>;
}, z.core.$strip>;
export type RejectedCandidate = z.infer<typeof RejectedCandidateSchema>;
export declare const MechanismGroupSchema: z.ZodObject<{
    groupId: z.ZodString;
    candidateIds: z.ZodArray<z.ZodString>;
    representativeMechanism: z.ZodString;
}, z.core.$strip>;
export type MechanismGroup = z.infer<typeof MechanismGroupSchema>;
/** Artifact written to candidates.json (after normalization). */
export declare const CandidateSetSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"CandidateSet">;
    artifactId: z.ZodString;
    runId: z.ZodString;
    contextHash: z.ZodString;
    createdAt: z.ZodString;
    status: z.ZodEnum<{
        complete: "complete";
        incomplete: "incomplete";
    }>;
    requiredMinimum: z.ZodNumber;
    targetMaximum: z.ZodNumber;
    candidates: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        strategyId: z.ZodEnum<{
            contrarian: "contrarian";
            analogy: "analogy";
            premortem: "premortem";
        }>;
        title: z.ZodString;
        mechanism: z.ZodString;
        rationale: z.ZodString;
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
            sourceCandidateId: z.ZodOptional<z.ZodString>;
            reviewId: z.ZodOptional<z.ZodString>;
            verificationStatus: z.ZodOptional<z.ZodEnum<{
                unverified: "unverified";
                supported: "supported";
                refuted: "refuted";
                inconclusive: "inconclusive";
                pending: "pending";
                not_applicable: "not_applicable";
            }>>;
            blocking: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>>;
        factRefs: z.ZodArray<z.ZodString>;
        constraintRefs: z.ZodArray<z.ZodString>;
        assumptions: z.ZodArray<z.ZodObject<{
            assumptionId: z.ZodString;
            text: z.ZodString;
            validationAction: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        firstExperiment: z.ZodString;
        expectedEvidence: z.ZodArray<z.ZodString>;
        passCriteria: z.ZodArray<z.ZodString>;
        stopSignal: z.ZodArray<z.ZodString>;
        expectedBenefit: z.ZodArray<z.ZodString>;
        tradeoffs: z.ZodArray<z.ZodString>;
        riskNotes: z.ZodArray<z.ZodString>;
        contextHash: z.ZodString;
        normalizationGroup: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    duplicates: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        duplicateOf: z.ZodString;
        similarity: z.ZodNumber;
        reason: z.ZodString;
    }, z.core.$strip>>;
    rejected: z.ZodArray<z.ZodObject<{
        strategyId: z.ZodString;
        title: z.ZodOptional<z.ZodString>;
        reasons: z.ZodArray<z.ZodString>;
        raw: z.ZodOptional<z.ZodUnknown>;
    }, z.core.$strip>>;
    groups: z.ZodArray<z.ZodObject<{
        groupId: z.ZodString;
        candidateIds: z.ZodArray<z.ZodString>;
        representativeMechanism: z.ZodString;
    }, z.core.$strip>>;
    counts: z.ZodObject<{
        raw: z.ZodNumber;
        validStructure: z.ZodNumber;
        accepted: z.ZodNumber;
        duplicates: z.ZodNumber;
        rejected: z.ZodNumber;
        groups: z.ZodNumber;
    }, z.core.$strip>;
    strategyRuns: z.ZodArray<z.ZodObject<{
        strategyId: z.ZodEnum<{
            contrarian: "contrarian";
            analogy: "analogy";
            premortem: "premortem";
        }>;
        status: z.ZodEnum<{
            ok: "ok";
            invalid_output: "invalid_output";
            failed: "failed";
            skipped: "skipped";
            partial: "partial";
        }>;
        attempts: z.ZodNumber;
        promptId: z.ZodString;
        promptVersion: z.ZodString;
        promptHash: z.ZodString;
        provider: z.ZodOptional<z.ZodString>;
        model: z.ZodOptional<z.ZodString>;
        rawCandidateCount: z.ZodNumber;
        validCount: z.ZodNumber;
        error: z.ZodOptional<z.ZodString>;
        usage: z.ZodOptional<z.ZodObject<{
            inputTokens: z.ZodNullable<z.ZodNumber>;
            outputTokens: z.ZodNullable<z.ZodNumber>;
            totalTokens: z.ZodNullable<z.ZodNumber>;
            source: z.ZodEnum<{
                provider: "provider";
                estimated: "estimated";
                unavailable: "unavailable";
            }>;
            estimatedCostUsd: z.ZodNullable<z.ZodNumber>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    provenance: z.ZodObject<{
        provider: z.ZodString;
        model: z.ZodString;
        seed: z.ZodNullable<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        prompts: z.ZodArray<z.ZodObject<{
            provider: z.ZodString;
            model: z.ZodString;
            modelVersion: z.ZodOptional<z.ZodString>;
            promptId: z.ZodString;
            promptVersion: z.ZodString;
            promptHash: z.ZodString;
            temperature: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            seed: z.ZodOptional<z.ZodNullable<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>>;
            capabilities: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean, z.ZodNull]>>>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    normalizationPolicy: z.ZodObject<{
        similarityThreshold: z.ZodNumber;
        mechanismGroupingThreshold: z.ZodNumber;
        version: z.ZodString;
    }, z.core.$strip>;
    incompleteReason: z.ZodOptional<z.ZodString>;
    upstream: z.ZodArray<z.ZodObject<{
        artifactId: z.ZodString;
        artifactType: z.ZodString;
        artifactHash: z.ZodString;
    }, z.core.$strip>>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type CandidateSet = z.infer<typeof CandidateSetSchema>;
