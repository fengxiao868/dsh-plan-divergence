import { ApprovalDecisionSchema, ApprovalRecordSchema, ApplyResultSchema, type ApprovalDecision, type ApprovalRecord, type ApplyResult } from '../domain/contracts/trust.js';
import { type ApprovalRequest, type PlanDelta } from '../domain/contracts/delta.js';
/**
 * Independent authorization and application boundary.
 *
 * This module is intentionally NOT imported by the generation engine, the CLI
 * generation commands, or the DSH plugin tools. It only applies a ready delta
 * when an injected ApprovalAuthority supplies a human approval with trusted
 * assurance. Local terminal confirmations are recorded but cannot authorize a
 * write. Apply is fail-closed, one-time, hash-bound, lock-protected and backs
 * up the original plan before replacement.
 */
export interface ApprovalAuthority {
    readonly name: string;
    /** Ask the authority's human-facing mechanism for a decision on this exact request. */
    requestApproval(request: ApprovalRequest, delta: PlanDelta): Promise<ApprovalDecision>;
    /** Persist an approval record in a store outside the generation-writable run directory. */
    saveApproval(record: ApprovalRecord): Promise<void>;
    getApproval(approvalId: string): Promise<ApprovalRecord | null>;
    markConsumed(approvalId: string, update: {
        consumedAt: string;
        resultPlanHash: string;
        backupFile: string;
    }): Promise<ApprovalRecord>;
}
export interface TrustedApplyOptions {
    runDir: string;
    /** Root directory the target plan and trusted state must stay inside. */
    allowedRoot: string;
    authority: ApprovalAuthority;
    trustedRoot?: string;
    /** Approval validity window; defaults to 15 minutes from issue. */
    approvalTtlMs?: number;
    signal?: AbortSignal;
}
export interface LoadedRequestBundle {
    runDir: string;
    request: ApprovalRequest;
    delta: PlanDelta;
    basePlanText: string;
    proposedPlanText: string;
    diffText: string;
    problems: string[];
}
/** Read and cryptographically verify all run artifacts involved in a pending application. */
export declare function loadAndVerifyApplyBundle(runDirInput: string, allowedRootInput: string): LoadedRequestBundle;
/**
 * Request human approval through an injected authority and, only if trusted
 * human approval is granted, apply the verified delta to its target plan.
 */
export declare function requestAndApplyPlanDelta(options: TrustedApplyOptions): Promise<ApplyResult>;
/** Verification helper exposed to a human-facing inspect command. */
export declare function inspectApplyBundle(runDirInput: string, allowedRoot: string): {
    ok: boolean;
    request: ApprovalRequest | null;
    delta: PlanDelta | null;
    problems: string[];
    diffText: string;
};
export { ApprovalRecordSchema, ApprovalDecisionSchema, ApplyResultSchema };
export type { ApprovalDecision, ApprovalRecord, ApplyResult };
export declare const MemoryApprovalStore: {
    map: () => Map<string, {
        schemaVersion: "1.0.0";
        artifactType: "Approval";
        approvalId: string;
        approvalRequestId: string;
        authorizedActor: string;
        authorizationEvidence: string;
        assurance: "trusted-host-human" | "independent-os-identity" | "local-terminal-confirmation";
        targetPlanIdentity: string;
        planPath: string | null;
        planHash: string;
        contextHash: string;
        selectionHash: string;
        deltaHash: string;
        previewHash: string;
        issuedAt: string;
        expiresAt: string | null;
        status: "active" | "consumed" | "revoked" | "expired";
        consumedAt: string | null;
        resultPlanHash: string | null;
        backupFile: string | null;
        artifactHash: string;
    }>;
};
export declare const ApprovalRecordJsonSchemaHint: {};
