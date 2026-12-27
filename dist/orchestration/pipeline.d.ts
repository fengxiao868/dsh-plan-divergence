import { z } from 'zod';
import { type ContextSnapshot } from '../domain/contracts/context.js';
import { type CandidateSet, type RawCandidateLog } from '../domain/contracts/candidate.js';
import { type ReviewSet } from '../domain/contracts/review.js';
import { type Selection } from '../domain/contracts/selection.js';
import { type PlanDelta, type ApprovalRequest } from '../domain/contracts/delta.js';
import { type FeedbackRecord } from '../domain/contracts/feedback.js';
import { type BudgetPolicy } from '../domain/contracts/budget.js';
import { nowIso } from '../domain/shared/ids.js';
import { IncompleteError, NotFoundError, ProviderError } from '../domain/shared/errors.js';
import { type ClientBuildOptions, type ProviderSelector } from '../gateway/factory.js';
import type { LLMClient } from '../gateway/types.js';
import { ensureDir, readJsonFile, resolveInsideRoot } from '../security/paths.js';
import { type ResourceLimits } from '../security/limits.js';
import { type RunManifest } from '../storage/run-store.js';
export interface CreateRunOptions {
    runsRoot: string;
    runDirName?: string;
    runId?: string;
    /** Optional display name; defaults to the brief's project name. */
    name?: string;
    briefMarkdown: string;
    planText: string;
    planFile?: string;
    targetPlanIdentity?: string;
    briefLabel?: string;
    budgetPolicy?: BudgetPolicy;
    /** Optional overrides for byte-size resource limits (defaults/env otherwise). */
    limits?: Partial<ResourceLimits>;
}
export interface CreateRunResult {
    runDir: string;
    manifest: RunManifest;
    context: ContextSnapshot;
    briefMarkdown: string;
}
export declare function createRunContext(options: CreateRunOptions): CreateRunResult;
export declare const ConfirmRunInputSchema: z.ZodObject<{
    confirmedBy: z.ZodString;
    approveAll: z.ZodOptional<z.ZodBoolean>;
    rejectFactIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    rejectConstraintIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    confirmFactIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    confirmHardConstraintIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    confirmSoftConstraintIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    statement: z.ZodOptional<z.ZodString>;
    channel: z.ZodOptional<z.ZodEnum<{
        manual: "manual";
        cli: "cli";
        "host-human": "host-human";
        "eval-fixture": "eval-fixture";
    }>>;
}, z.core.$strip>;
export type ConfirmRunInput = z.infer<typeof ConfirmRunInputSchema>;
export declare function confirmRunContext(runDirInput: string, raw: ConfirmRunInput, options?: {
    runsRoot?: string;
}): {
    runDir: string;
    manifest: RunManifest;
    context: ContextSnapshot;
};
export interface ModelStageOptions {
    provider: ProviderSelector;
    allowReal?: boolean;
    model?: string;
    baseUrl?: string;
    /** Overrides for tests / embeddings; production callers leave these unset. */
    client?: LLMClient;
    clientInfo?: Pick<ClientBuildOptions, 'pricing' | 'maxOutputTokens' | 'supportsTemperature' | 'supportsSeed' | 'supportsJsonObject'>;
    seed?: number;
    temperature?: number;
    signal?: AbortSignal;
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
}
export interface ExploreOptions extends ModelStageOptions {
    runsRoot?: string;
    force?: boolean;
    repairAttempts?: number;
    minValidPerStrategy?: number;
}
export interface ExploreResult {
    runDir: string;
    manifest: RunManifest;
    candidateSet: CandidateSet;
    raw: RawCandidateLog;
}
export declare function exploreRun(runDirInput: string, options: ExploreOptions): Promise<ExploreResult>;
export interface ReviewOptions extends ModelStageOptions {
    runsRoot?: string;
    withFeedback?: boolean;
    /** With withFeedback: re-review every candidate instead of only feedback-affected ones. */
    fullReview?: boolean;
    force?: boolean;
    /** Maximum validation-repair calls after the initial review call (default 1, capped at 4). */
    repairAttempts?: number;
}
export interface ReviewResult {
    runDir: string;
    manifest: RunManifest;
    reviewSet: ReviewSet;
    selection: Selection | null;
}
export declare function reviewRun(runDirInput: string, options: ReviewOptions): Promise<ReviewResult>;
export interface MergeResult {
    runDir: string;
    manifest: RunManifest;
    delta: PlanDelta;
    approvalRequest: ApprovalRequest | null;
}
export declare function mergeRun(runDirInput: string, raw: {
    select: string[];
    runsRoot?: string;
}, options?: {
    throwOnBlocked?: boolean;
}): MergeResult;
export interface RecordFeedbackOptions {
    input: unknown;
    channel?: 'cli' | 'host-human' | 'manual';
    runsRoot?: string;
}
export declare function recordFeedbackRun(runDirInput: string, options: RecordFeedbackOptions): {
    runDir: string;
    manifest: RunManifest;
    record: FeedbackRecord;
    records: FeedbackRecord[];
};
export interface RunStatusView {
    runId: string;
    name: string;
    status: RunManifest['status'];
    runDir: string;
    contextStatus: RunManifest['contextStatus'];
    candidateSetStatus: RunManifest['candidateSetStatus'];
    reviewStatus: RunManifest['reviewStatus'];
    deltaStatus: RunManifest['deltaStatus'];
    counts: {
        candidates: number;
        accepted: number;
        reviews: number;
        recommendations: number;
        feedback: number;
    };
    stages: RunManifest['stages'];
    budget: RunManifest['budget'];
    provider: RunManifest['provider'];
    audit: {
        ok: boolean;
        problems: string[];
    };
    nextActions: string[];
    integrity: {
        ok: boolean;
        problems: string[];
    };
}
export declare function getRunStatus(runDirInput: string, options?: {
    runsRoot?: string;
}): RunStatusView;
/** Redacted diagnostic export (P1): manifest, artifacts, audit chain; no credentials are ever persisted in a run. */
export declare function exportRunDiagnostics(runDirInput: string, options?: {
    runsRoot?: string;
}): Record<string, unknown>;
export { bootstrapRunsRoot, ensureDir, readJsonFile, nowIso, NotFoundError, IncompleteError, ProviderError, zodVersionInfo };
declare function bootstrapRunsRoot(root: string): string;
declare const zodVersionInfo: {
    major: 4;
};
export type { LLMClient };
export { resolveInsideRoot };
