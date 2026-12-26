import type { Candidate } from '../contracts/candidate.js';
import type { ContextSnapshot } from '../contracts/context.js';
import type { Review } from '../contracts/review.js';
import type { DeltaSection, DeltaSource } from '../contracts/delta.js';
export declare const PLAN_BLOCK_BEGIN = "<!-- PLAN-DIVERGENCE:BEGIN";
export declare const PLAN_BLOCK_END = "<!-- PLAN-DIVERGENCE:END";
/**
 * Render one candidate delta as a self-contained appended markdown section.
 * Project facts are only ever rendered as verbatim quotations from the frozen
 * snapshot with their IDs; every other statement is explicitly labelled as a
 * suggestion, inference, assumption or pending validation.
 */
export declare function renderCandidateSection(input: {
    deltaHashSeed: string;
    candidate: Candidate;
    review: Review;
    context: ContextSnapshot;
    source: DeltaSource;
}): DeltaSection;
export declare function renderAppendix(sections: readonly DeltaSection[]): string;
/** Append-only composition: the original plan text is preserved byte-for-byte as a prefix. */
export declare function composeProposedPlan(basePlan: string, appendix: string): string;
