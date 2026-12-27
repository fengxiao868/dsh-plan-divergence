import { z } from 'zod';
import { ConfirmationStatusSchema } from './primitives.js';
export declare const ContextProjectSchema: z.ZodObject<{
    name: z.ZodString;
    brief: z.ZodString;
    nonGoals: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export declare const ContextPlanSchema: z.ZodObject<{
    targetPlanIdentity: z.ZodString;
    planPath: z.ZodNullable<z.ZodString>;
    planHash: z.ZodString;
    basePlanFile: z.ZodLiteral<"plan.base.md">;
    originalPlanChars: z.ZodNumber;
}, z.core.$strip>;
export declare const ContextConfirmationSchema: z.ZodObject<{
    confirmedBy: z.ZodString;
    confirmedAt: z.ZodString;
    channel: z.ZodEnum<{
        manual: "manual";
        cli: "cli";
        "host-human": "host-human";
        "eval-fixture": "eval-fixture";
    }>;
    statement: z.ZodString;
}, z.core.$strip>;
export declare const ContextSnapshotSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"ContextSnapshot">;
    artifactId: z.ZodString;
    runId: z.ZodString;
    createdAt: z.ZodString;
    status: z.ZodEnum<{
        draft: "draft";
        frozen: "frozen";
    }>;
    project: z.ZodObject<{
        name: z.ZodString;
        brief: z.ZodString;
        nonGoals: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    plan: z.ZodObject<{
        targetPlanIdentity: z.ZodString;
        planPath: z.ZodNullable<z.ZodString>;
        planHash: z.ZodString;
        basePlanFile: z.ZodLiteral<"plan.base.md">;
        originalPlanChars: z.ZodNumber;
    }, z.core.$strip>;
    facts: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
    hardConstraints: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
    softConstraints: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
    assumptions: z.ZodArray<z.ZodObject<{
        assumptionId: z.ZodString;
        text: z.ZodString;
        status: z.ZodEnum<{
            unverified: "unverified";
            supported: "supported";
            refuted: "refuted";
            inconclusive: "inconclusive";
        }>;
        validationAction: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    unknowns: z.ZodArray<z.ZodObject<{
        unknownId: z.ZodString;
        text: z.ZodString;
        impact: z.ZodOptional<z.ZodString>;
        neededEvidence: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    sources: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
    confirmation: z.ZodNullable<z.ZodObject<{
        confirmedBy: z.ZodString;
        confirmedAt: z.ZodString;
        channel: z.ZodEnum<{
            manual: "manual";
            cli: "cli";
            "host-human": "host-human";
            "eval-fixture": "eval-fixture";
        }>;
        statement: z.ZodString;
    }, z.core.$strip>>;
    contextHash: z.ZodString;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type ContextSnapshot = z.infer<typeof ContextSnapshotSchema>;
/** Draft has no meaningful hashes yet; these placeholders are replaced when frozen. */
export declare const PLACEHOLDER_HASH: string;
export declare const DraftFactInputSchema: z.ZodObject<{
    factId: z.ZodString;
    text: z.ZodString;
    sourceRefs: z.ZodArray<z.ZodObject<{
        sourceId: z.ZodString;
        locator: z.ZodString;
        quote: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    confirmationStatus: z.ZodOptional<z.ZodEnum<{
        proposed: "proposed";
        confirmed: "confirmed";
        rejected: "rejected";
    }>>;
    confirmedBy: z.ZodOptional<z.ZodString>;
    confirmedAt: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const DraftConstraintInputSchema: z.ZodObject<{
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
    confirmationStatus: z.ZodOptional<z.ZodEnum<{
        proposed: "proposed";
        confirmed: "confirmed";
        rejected: "rejected";
    }>>;
    confirmedBy: z.ZodOptional<z.ZodString>;
    confirmedAt: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const DraftAssumptionInputSchema: z.ZodObject<{
    assumptionId: z.ZodString;
    text: z.ZodString;
    status: z.ZodOptional<z.ZodEnum<{
        unverified: "unverified";
        supported: "supported";
        refuted: "refuted";
        inconclusive: "inconclusive";
    }>>;
    validationAction: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
/** Structured brief format accepted by the context service (also parsed from markdown). */
export declare const BriefInputSchema: z.ZodObject<{
    name: z.ZodString;
    summary: z.ZodString;
    nonGoals: z.ZodOptional<z.ZodArray<z.ZodString>>;
    facts: z.ZodArray<z.ZodObject<{
        factId: z.ZodOptional<z.ZodString>;
        text: z.ZodString;
        sourceRefs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            sourceId: z.ZodOptional<z.ZodString>;
            locator: z.ZodOptional<z.ZodString>;
            quote: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    hardConstraints: z.ZodArray<z.ZodObject<{
        constraintId: z.ZodOptional<z.ZodString>;
        text: z.ZodString;
        rationale: z.ZodOptional<z.ZodString>;
        sourceRefs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            sourceId: z.ZodOptional<z.ZodString>;
            locator: z.ZodOptional<z.ZodString>;
            quote: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    softConstraints: z.ZodArray<z.ZodObject<{
        constraintId: z.ZodOptional<z.ZodString>;
        text: z.ZodString;
        rationale: z.ZodOptional<z.ZodString>;
        sourceRefs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            sourceId: z.ZodOptional<z.ZodString>;
            locator: z.ZodOptional<z.ZodString>;
            quote: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    assumptions: z.ZodArray<z.ZodObject<{
        assumptionId: z.ZodOptional<z.ZodString>;
        text: z.ZodString;
        validationAction: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    unknowns: z.ZodArray<z.ZodObject<{
        unknownId: z.ZodOptional<z.ZodString>;
        text: z.ZodString;
        impact: z.ZodOptional<z.ZodString>;
        neededEvidence: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type BriefInput = z.infer<typeof BriefInputSchema>;
/** Input to change proposed items or confirm a draft; confirmedBy is required to freeze. */
export declare const ConfirmContextOptionsSchema: z.ZodObject<{
    confirmedBy: z.ZodString;
    channel: z.ZodDefault<z.ZodEnum<{
        manual: "manual";
        cli: "cli";
        "host-human": "host-human";
        "eval-fixture": "eval-fixture";
    }>>;
    statement: z.ZodOptional<z.ZodString>;
    approveAll: z.ZodDefault<z.ZodBoolean>;
    decisions: z.ZodOptional<z.ZodObject<{
        confirmFactIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
        rejectFactIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
        confirmHardConstraintIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
        confirmSoftConstraintIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
        rejectConstraintIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type ConfirmContextOptions = z.infer<typeof ConfirmContextOptionsSchema>;
export declare const ContextStatusSchema: z.ZodEnum<{
    draft: "draft";
    frozen: "frozen";
}>;
export { ConfirmationStatusSchema };
