import { type DimensionKey, type ReviewDraft, type Scores, type UnsupportedClaim, type VerificationItem, type BlockingIssue, type Verdict } from '../contracts/review.js';
import type { Candidate } from '../contracts/candidate.js';
import type { ContextSnapshot } from '../contracts/context.js';
import { RUBRIC_VERSION } from '../contracts/primitives.js';
export interface DimensionSpec {
    key: DimensionKey;
    label: string;
    weight: number;
    anchors: {
        zero: string;
        two: string;
        four: string;
    };
}
/** Frozen rubric v1.0.0. Changing weights or anchors requires a new rubric version and RFC/ADR. */
export declare const RUBRIC: readonly DimensionSpec[];
export declare const DIMENSION_WEIGHTS: Record<DimensionKey, number>;
/**
 * Weighted 0–100 auxiliary score. Returns null when ANY dimension is unknown:
 * a partial total would invite false precision and formal comparison on
 * missing information.
 */
export declare function computeWeightedScore(scores: Scores): number | null;
export interface PolicyAdjusted {
    verdict: Verdict;
    weightedScore: number | null;
    unsupportedClaims: UnsupportedClaim[];
    verificationItems: VerificationItem[];
    blockingIssues: BlockingIssue[];
    hardConstraintViolations: string[];
    policyAdjustments: string[];
    rationale: string;
}
/**
 * Deterministic admission policy layered on top of the model's judgement.
 * The reviewer can only ever be downgraded by this layer, never upgraded.
 * Unknown scores cannot yield adopt; hard constraint violations and blocking
 * issues cannot yield adopt or experiment.
 */
export declare function enforceReviewPolicy(draft: ReviewDraft, context: ContextSnapshot, _candidate: Candidate): PolicyAdjusted;
export { RUBRIC_VERSION };
export type { Candidate };
