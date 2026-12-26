import { z } from 'zod';
/**
 * Assurance levels. Only the first two may authorize an automatic write in the
 * independent trusted-apply boundary. A local terminal confirmation is useful
 * for a human-driven manual merge, but it is not proof of human identity and is
 * therefore rejected as authorization for automated application.
 */
export declare const ASSURANCE_LEVELS: readonly ["trusted-host-human", "independent-os-identity", "local-terminal-confirmation"];
export declare const AssuranceLevelSchema: z.ZodEnum<{
    "trusted-host-human": "trusted-host-human";
    "independent-os-identity": "independent-os-identity";
    "local-terminal-confirmation": "local-terminal-confirmation";
}>;
export type AssuranceLevel = z.infer<typeof AssuranceLevelSchema>;
export declare const TRUSTED_ASSURANCE_LEVELS: readonly AssuranceLevel[];
export declare const ApprovalDecisionSchema: z.ZodObject<{
    approved: z.ZodBoolean;
    approvedActor: z.ZodOptional<z.ZodString>;
    authorizationEvidence: z.ZodOptional<z.ZodString>;
    assurance: z.ZodEnum<{
        "trusted-host-human": "trusted-host-human";
        "independent-os-identity": "independent-os-identity";
        "local-terminal-confirmation": "local-terminal-confirmation";
    }>;
    decidedAt: z.ZodString;
    statement: z.ZodOptional<z.ZodString>;
    reason: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;
export declare const ApprovalRecordSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"Approval">;
    approvalId: z.ZodString;
    approvalRequestId: z.ZodString;
    authorizedActor: z.ZodString;
    authorizationEvidence: z.ZodString;
    assurance: z.ZodEnum<{
        "trusted-host-human": "trusted-host-human";
        "independent-os-identity": "independent-os-identity";
        "local-terminal-confirmation": "local-terminal-confirmation";
    }>;
    targetPlanIdentity: z.ZodString;
    planPath: z.ZodNullable<z.ZodString>;
    planHash: z.ZodString;
    contextHash: z.ZodString;
    selectionHash: z.ZodString;
    deltaHash: z.ZodString;
    previewHash: z.ZodString;
    issuedAt: z.ZodString;
    expiresAt: z.ZodNullable<z.ZodString>;
    status: z.ZodEnum<{
        active: "active";
        consumed: "consumed";
        revoked: "revoked";
        expired: "expired";
    }>;
    consumedAt: z.ZodNullable<z.ZodString>;
    resultPlanHash: z.ZodNullable<z.ZodString>;
    backupFile: z.ZodNullable<z.ZodString>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type ApprovalRecord = z.infer<typeof ApprovalRecordSchema>;
export declare const ApplyResultSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"ApplyResult">;
    approvalId: z.ZodString;
    runId: z.ZodString;
    applied: z.ZodBoolean;
    appliedAt: z.ZodString;
    targetPlanIdentity: z.ZodString;
    beforePlanHash: z.ZodString;
    afterPlanHash: z.ZodNullable<z.ZodString>;
    backupFile: z.ZodNullable<z.ZodString>;
    recoveryFile: z.ZodNullable<z.ZodString>;
    reason: z.ZodOptional<z.ZodString>;
    artifactHash: z.ZodString;
}, z.core.$strip>;
export type ApplyResult = z.infer<typeof ApplyResultSchema>;
