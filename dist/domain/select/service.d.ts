import { type Recommendation, type Selection } from '../contracts/selection.js';
import type { CandidateSet } from '../contracts/candidate.js';
import type { ContextSnapshot } from '../contracts/context.js';
import type { ReviewSet } from '../contracts/review.js';
export interface SelectOptions {
    runId: string;
    context: ContextSnapshot;
    candidateSet: CandidateSet;
    reviewSet: ReviewSet;
    previousSelection?: Selection | null;
}
export interface SelectionCore {
    contextHash: string;
    candidateSetHash: string;
    reviewSetHash: string;
    recommendations: Recommendation[];
    selectedCandidateIds: string[];
    mechanismGroups: Record<string, string>;
    selectionReasons: Array<{
        candidateId: string;
        reason: string;
    }>;
    deferred: Array<{
        candidateId: string;
        reason: string;
    }>;
    rejected: Array<{
        candidateId: string;
        reason: string;
    }>;
    recommendationStatus: Selection['recommendationStatus'];
    blockingIssues: string[];
}
/**
 * Deterministic portfolio selection. It is not "top three by score": slots are
 * typed, mechanism groups must differ, adopt and experiment candidates are
 * treated differently, and an empty portfolio is a valid outcome.
 */
export declare function buildSelectionCore(candidateSet: CandidateSet, reviewSet: ReviewSet): SelectionCore;
export declare function computeSelectionHash(core: SelectionCore): string;
export declare function selectPortfolio(options: SelectOptions): Selection;
export declare function verifySelection(selection: Selection, candidateSet?: CandidateSet, reviewSet?: ReviewSet): {
    ok: boolean;
    problems: string[];
};
