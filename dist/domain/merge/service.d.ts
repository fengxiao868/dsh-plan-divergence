import { type ApprovalRequest, type PlanDelta, type PlanDeltaCore } from '../contracts/delta.js';
import type { CandidateSet } from '../contracts/candidate.js';
import type { ContextSnapshot } from '../contracts/context.js';
import type { ReviewSet } from '../contracts/review.js';
import type { Selection } from '../contracts/selection.js';
import { hashArtifact } from '../shared/canonical.js';
export interface MergeOptions {
    runId: string;
    context: ContextSnapshot;
    planText: string;
    candidateSet: CandidateSet;
    reviewSet: ReviewSet;
    selection: Selection;
    /** Candidate IDs explicitly chosen by the human. */
    humanSelectedIds: string[];
}
export declare function composeDeltaArtifact(core: PlanDeltaCore, basePlanText: string): PlanDelta;
export declare function verifyDeltaArtifact(input: unknown, basePlanText: string): {
    ok: boolean;
    problems: string[];
    delta?: PlanDelta;
};
/**
 * Build a typed PlanDelta from human-selected candidates. Conflicts never get
 * silently dropped: a blocked delta carries only conflict details and no
 * sections, and no approval request may be issued for it.
 */
export declare function mergePlan(options: MergeOptions): PlanDelta;
/** Only a ready delta can produce an approval request; the request is not an approval. */
export declare function buildApprovalRequest(delta: PlanDelta): ApprovalRequest;
export declare function verifyApprovalRequest(request: ApprovalRequest): {
    ok: boolean;
    problems: string[];
};
/** Every hash-bound field of an approval request must match the delta it names. */
export declare function approvalRequestMatchesDelta(request: ApprovalRequest, delta: PlanDelta): {
    ok: boolean;
    problems: string[];
};
export { hashArtifact };
