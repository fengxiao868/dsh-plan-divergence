import { type BriefInput, type ConfirmContextOptions, type ContextSnapshot } from '../contracts/context.js';
import type { PromptContextData } from '../../gateway/mock.js';
export interface CreateContextInput {
    runId: string;
    brief: BriefInput;
    briefMarkdown?: string;
    briefLabel?: string;
    planText: string;
    planFile?: string;
    targetPlanIdentity?: string;
}
export interface CreateContextResult {
    snapshot: ContextSnapshot;
    briefMarkdown: string;
}
/** Semantic hash of a context: canonical content excluding its own hash fields. */
export declare function computeContextHash(snapshot: Omit<ContextSnapshot, 'contextHash' | 'artifactHash'> | ContextSnapshot): string;
export declare function resealContext(snapshot: ContextSnapshot): ContextSnapshot;
/**
 * Build a draft ContextSnapshot from a structured brief and the original plan.
 * Nothing is confirmed here: every fact and constraint starts as "proposed"
 * and the snapshot stays in draft status until confirmContext is called with a
 * human actor.
 */
export declare function createContextDraft(input: CreateContextInput): CreateContextResult;
/**
 * Confirm and freeze a draft. Only confirmed facts and constraints remain.
 * Rejected items are removed from the frozen baseline; any item still left
 * "proposed" blocks freezing (fail closed).
 */
export declare function confirmContext(snapshot: ContextSnapshot, rawOptions: ConfirmContextOptions): ContextSnapshot;
export interface ContextVerification {
    ok: boolean;
    problems: string[];
}
/** Recompute hashes and business invariants without mutating the snapshot. */
export declare function verifyContextSnapshot(input: unknown): ContextVerification;
/** Throws unless the snapshot is frozen, verified and free of unconfirmed facts/constraints. */
export declare function assertContextUsable(input: unknown): ContextSnapshot;
/** Recompute hashes after plan text verification; throws if the recorded plan hash mismatches. */
export declare function assertPlanMatchesSnapshot(snapshot: ContextSnapshot, planText: string): void;
/** Clean, model-facing view of the frozen context. Only frozen snapshots are accepted. */
export declare function buildPromptContext(snapshot: ContextSnapshot, planText: string): PromptContextData;
