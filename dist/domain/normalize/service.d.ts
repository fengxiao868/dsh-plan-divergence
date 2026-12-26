import { type CandidateSet, type RawCandidateLog } from '../contracts/candidate.js';
import type { ContextSnapshot } from '../contracts/context.js';
export declare const NORMALIZATION_POLICY: {
    readonly version: "1.0.0";
    readonly similarityThreshold: 0.62;
    readonly mechanismGroupingThreshold: 0.5;
};
export declare const REQUIRED_MINIMUM_CANDIDATES = 8;
export declare const TARGET_MAXIMUM_CANDIDATES = 12;
export interface NormalizeOptions {
    raw: RawCandidateLog;
    context: ContextSnapshot;
    requiredMinimum?: number;
    targetMaximum?: number;
    similarityThreshold?: number;
    groupingThreshold?: number;
}
/**
 * Pure, deterministic normalization: schema validation, referential integrity,
 * hard-constraint acknowledgment, near-duplicate removal and mechanism grouping.
 * Every rejected or duplicate candidate keeps its reason for audit.
 */
export declare function normalizeCandidates(options: NormalizeOptions): CandidateSet;
export declare function verifyCandidateSet(set: CandidateSet, context?: ContextSnapshot): {
    ok: boolean;
    problems: string[];
};
