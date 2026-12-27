import { z } from 'zod';
import { type BudgetPolicy, type BudgetTotals } from '../domain/contracts/budget.js';
export declare const STAGE_NAMES: readonly ["context", "confirm", "explore", "normalize", "review", "select", "merge", "feedback"];
export type StageName = (typeof STAGE_NAMES)[number];
export declare const StageStateSchema: z.ZodObject<{
    status: z.ZodEnum<{
        pending: "pending";
        failed: "failed";
        skipped: "skipped";
        incomplete: "incomplete";
        blocked: "blocked";
        running: "running";
        completed: "completed";
    }>;
    updatedAt: z.ZodString;
    detail: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type StageState = z.infer<typeof StageStateSchema>;
export declare const ArtifactIndexEntrySchema: z.ZodObject<{
    key: z.ZodString;
    file: z.ZodString;
    artifactType: z.ZodString;
    artifactHash: z.ZodString;
    version: z.ZodOptional<z.ZodNumber>;
    updatedAt: z.ZodString;
}, z.core.$strip>;
export type ArtifactIndexEntry = z.infer<typeof ArtifactIndexEntrySchema>;
export declare const RunManifestSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<"1.0.0">;
    artifactType: z.ZodLiteral<"RunManifest">;
    manifestVersion: z.ZodNumber;
    runId: z.ZodString;
    name: z.ZodString;
    createdAt: z.ZodString;
    updatedAt: z.ZodString;
    status: z.ZodEnum<{
        failed: "failed";
        incomplete: "incomplete";
        blocked: "blocked";
        initialized: "initialized";
        awaiting_context_confirmation: "awaiting_context_confirmation";
        in_progress: "in_progress";
        explored: "explored";
        reviewed: "reviewed";
        delta_ready: "delta_ready";
    }>;
    targetPlanIdentity: z.ZodNullable<z.ZodString>;
    planPath: z.ZodNullable<z.ZodString>;
    planHash: z.ZodNullable<z.ZodString>;
    contextHash: z.ZodNullable<z.ZodString>;
    contextStatus: z.ZodEnum<{
        draft: "draft";
        frozen: "frozen";
        missing: "missing";
        stale: "stale";
    }>;
    candidateSetHash: z.ZodNullable<z.ZodString>;
    candidateSetStatus: z.ZodEnum<{
        complete: "complete";
        incomplete: "incomplete";
        missing: "missing";
    }>;
    reviewSetHash: z.ZodNullable<z.ZodString>;
    reviewStatus: z.ZodEnum<{
        partial: "partial";
        complete: "complete";
        missing: "missing";
    }>;
    reviewVersion: z.ZodNumber;
    selectionHash: z.ZodNullable<z.ZodString>;
    selectionVersion: z.ZodNumber;
    feedbackCount: z.ZodNumber;
    feedbackHash: z.ZodNullable<z.ZodString>;
    deltaHash: z.ZodNullable<z.ZodString>;
    previewHash: z.ZodNullable<z.ZodString>;
    deltaStatus: z.ZodEnum<{
        ready: "ready";
        blocked: "blocked";
        missing: "missing";
    }>;
    approvalRequestId: z.ZodNullable<z.ZodString>;
    provider: z.ZodNullable<z.ZodObject<{
        name: z.ZodString;
        model: z.ZodString;
        realCallsAuthorized: z.ZodBoolean;
    }, z.core.$strip>>;
    budget: z.ZodObject<{
        policy: z.ZodObject<{
            maxRequests: z.ZodNumber;
            maxOutputTokensPerRequest: z.ZodNumber;
            maxTotalTokens: z.ZodNullable<z.ZodNumber>;
            maxEstimatedCostUsd: z.ZodNullable<z.ZodNumber>;
            maxConcurrency: z.ZodNumber;
            requestTimeoutMs: z.ZodNumber;
            maxRetries: z.ZodNumber;
            pricing: z.ZodNullable<z.ZodObject<{
                inputUsdPerMillion: z.ZodNumber;
                outputUsdPerMillion: z.ZodNumber;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        totals: z.ZodObject<{
            requests: z.ZodNumber;
            retries: z.ZodNumber;
            inputTokens: z.ZodNumber;
            outputTokens: z.ZodNumber;
            totalTokens: z.ZodNumber;
            allUsageKnown: z.ZodBoolean;
            estimatedCostUsd: z.ZodNullable<z.ZodNumber>;
            costStatus: z.ZodEnum<{
                estimated: "estimated";
                unavailable: "unavailable";
                partial: "partial";
                not_configured: "not_configured";
            }>;
        }, z.core.$strip>;
    }, z.core.$strip>;
    stages: z.ZodRecord<z.ZodString, z.ZodObject<{
        status: z.ZodEnum<{
            pending: "pending";
            failed: "failed";
            skipped: "skipped";
            incomplete: "incomplete";
            blocked: "blocked";
            running: "running";
            completed: "completed";
        }>;
        updatedAt: z.ZodString;
        detail: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    artifacts: z.ZodArray<z.ZodObject<{
        key: z.ZodString;
        file: z.ZodString;
        artifactType: z.ZodString;
        artifactHash: z.ZodString;
        version: z.ZodOptional<z.ZodNumber>;
        updatedAt: z.ZodString;
    }, z.core.$strip>>;
    audit: z.ZodObject<{
        checkpointSeq: z.ZodNumber;
        headHash: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>;
}, z.core.$strip>;
export type RunManifest = z.infer<typeof RunManifestSchema>;
export declare const MANIFEST_FILE = "manifest.json";
export interface InitRunOptions {
    runsRoot: string;
    /** Directory name below runsRoot (defaults to runId) or absolute path inside runsRoot. */
    runDirName?: string;
    runId?: string;
    name?: string;
    budgetPolicy?: BudgetPolicy;
}
export declare function initRun(options: InitRunOptions): {
    runDir: string;
    manifest: RunManifest;
};
export declare function openRun(runDir: string, options?: {
    runsRoot?: string;
}): {
    runDir: string;
    manifest: RunManifest;
};
export declare function saveManifest(runDir: string, manifest: RunManifest, options?: {
    touch?: boolean;
}): RunManifest;
export declare function setStage(manifest: RunManifest, stage: StageName, status: StageState['status'], detail?: string): void;
export interface WriteArtifactOptions {
    key: string;
    file: string;
    artifactType: string;
    artifact: unknown;
    artifactHash: string;
    version?: number;
    /** Keep the previous latest content under history/<key>.v<prevVersion>.json. */
    keepHistory?: boolean;
}
/**
 * Persist one JSON artifact atomically and index it in the manifest. Artifact
 * content is scanned for credentials before it touches disk.
 */
export declare function writeArtifact(runDir: string, manifest: RunManifest, options: WriteArtifactOptions): RunManifest;
export declare function writeTextArtifact(runDir: string, manifest: RunManifest, key: string, file: string, content: string, artifactType: string): RunManifest;
export declare function readRunArtifact<T>(runDir: string, file: string): T;
/**
 * Exclusive per-run mutation lock implemented as a heartbeat lease. A lock is
 * reclaimed after staleMs without a heartbeat; PID liveness is deliberately not
 * used as a veto because a dead owner's PID can be reused by an unrelated live
 * process, which would otherwise deadlock the run forever. The periodic renewal
 * is unref'd so it does not keep a Node process alive.
 */
export declare function acquireRunLock(runDir: string, options?: {
    staleMs?: number;
    heartbeatMs?: number;
}): () => void;
export declare function withRunLock<T>(runDir: string, fn: () => T | Promise<T>): Promise<T>;
export declare function updateStagesForBudget(manifest: RunManifest, totals: BudgetTotals, provider?: {
    name: string;
    model: string;
    realCallsAuthorized: boolean;
}): void;
