import type { BudgetManager } from '../../orchestration/budget.js';
import type { LLMClient } from '../../gateway/types.js';
import type { PromptContextData } from '../../gateway/mock.js';
import { type ReviewSet } from '../contracts/review.js';
import type { Candidate, CandidateSet } from '../contracts/candidate.js';
import type { ContextSnapshot } from '../contracts/context.js';
import type { FeedbackRecord } from '../contracts/feedback.js';
/** Deterministic PRNG (mulberry32) seeded from an arbitrary seed value. */
export declare function seededRandom(seed: number | string): () => number;
/** Fisher–Yates shuffle using a recorded seed; returns a new array. */
export declare function seededShuffle<T>(items: readonly T[], seed: number | string): T[];
export interface RunReviewOptions {
    runId: string;
    context: ContextSnapshot;
    candidateSet: CandidateSet;
    promptData: PromptContextData;
    client: LLMClient;
    model: string;
    budget: BudgetManager;
    seed: number | string;
    feedback?: FeedbackRecord[];
    previousReviewSet?: ReviewSet | null;
    /**
     * When provided, only these candidate IDs are re-reviewed (with their
     * feedback). Requires a verified, complete previousReviewSet for the same
     * context and candidate set; unaffected reviews are carried forward.
     */
    affectedCandidateIds?: string[];
    /** Maximum validation-repair calls after the initial review call (default 1, capped at 4). */
    repairAttempts?: number;
    signal?: AbortSignal;
}
/** Only the public fields a reviewer may see; strategyId and generator provenance are withheld to reduce bias. */
export declare function reviewerCandidateView(candidate: Candidate): Record<string, unknown>;
export declare function feedbackHashOf(feedback: readonly FeedbackRecord[]): string | null;
export declare function verifyReviewSet(set: ReviewSet, context?: ContextSnapshot, candidateSet?: CandidateSet): {
    ok: boolean;
    problems: string[];
};
/**
 * Independent review: a separate model request over the accepted candidates in
 * seeded shuffled order, with the frozen rubric and optional human-recorded
 * feedback. Output is strictly validated and passed through the deterministic
 * admission policy; reviewer self-reported totals are ignored (recomputed).
 */
export declare function runReview(options: RunReviewOptions): Promise<ReviewSet>;
