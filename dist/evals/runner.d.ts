import { z } from 'zod';
import { hashText } from '../domain/shared/canonical.js';
import { type ProviderSelector } from '../gateway/factory.js';
import type { LLMClient } from '../gateway/types.js';
import { ReviewSetSchema } from '../domain/contracts/review.js';
import { SelectionSchema } from '../domain/contracts/selection.js';
import { PlanDeltaSchema } from '../domain/contracts/delta.js';
import { type EvalArm, type EvalDisplaySlot, type EvalRunRecord, type EvalSlotRating, type EvaluationReport } from './analysis.js';
export declare const EvalRunRecordSchema: z.ZodObject<{
    taskId: z.ZodString;
    category: z.ZodString;
    arm: z.ZodEnum<{
        A: "A";
        B: "B";
        C: "C";
    }>;
    rep: z.ZodNumber;
    runId: z.ZodString;
    status: z.ZodEnum<{
        ok: "ok";
        failed: "failed";
        incomplete: "incomplete";
    }>;
    provider: z.ZodString;
    model: z.ZodString;
    output: z.ZodObject<{
        planMarkdown: z.ZodString;
        slots: z.ZodArray<z.ZodObject<{
            slotIndex: z.ZodUnion<readonly [z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>]>;
            title: z.ZodString;
            mechanism: z.ZodString;
            rationale: z.ZodString;
            assumptions: z.ZodArray<z.ZodString>;
            experiment: z.ZodString;
            evidence: z.ZodArray<z.ZodString>;
            passCriteria: z.ZodArray<z.ZodString>;
            stopSignal: z.ZodArray<z.ZodString>;
            benefits: z.ZodArray<z.ZodString>;
            tradeoffs: z.ZodArray<z.ZodString>;
            risks: z.ZodArray<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    usage: z.ZodObject<{
        totalTokens: z.ZodNullable<z.ZodNumber>;
        inputTokens: z.ZodNullable<z.ZodNumber>;
        outputTokens: z.ZodNullable<z.ZodNumber>;
        costUsd: z.ZodNullable<z.ZodNumber>;
        requests: z.ZodNumber;
        retries: z.ZodNumber;
        allUsageKnown: z.ZodBoolean;
        costStatus: z.ZodString;
    }, z.core.$strip>;
    error: z.ZodOptional<z.ZodString>;
    startedAt: z.ZodOptional<z.ZodString>;
    finishedAt: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export interface RunEvaluationOptions {
    mode: 'smoke' | 'poc' | 'experiment';
    provider: ProviderSelector;
    outDir: string;
    tasksDir?: string;
    protocolPath?: string;
    reps?: number;
    baseSeed?: number;
    authorizeReal?: boolean;
    allowReal?: boolean;
    model?: string;
    baseUrl?: string;
    resume?: boolean;
    maxTotalCostUsd?: number;
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
    /** Test hook: inject a deterministic client instead of building from provider config. */
    client?: LLMClient;
    signal?: AbortSignal;
}
export interface RunEvaluationResult {
    mode: 'smoke' | 'poc' | 'experiment';
    outDir: string;
    status: 'completed' | 'stopped_early';
    provider: string;
    model: string;
    evidenceType: 'mock_only' | 'real';
    taskCount: number;
    reps: number;
    runs: EvalRunRecord[];
    runsFile: string;
    summaryFile: string;
    reportFile: string;
    report: EvaluationReport;
    stoppedReason?: string;
}
export declare const POC_PROTOCOL_DEFAULT = "evals/protocol/poc-protocol.v1.json";
/** Convert a raw alternative object to the unified blind-display slot. No text is invented. */
export declare function alternativeToSlot(raw: unknown, slotIndex: 1 | 2 | 3): EvalDisplaySlot | null;
export declare function runEvaluation(options: RunEvaluationOptions): Promise<RunEvaluationResult>;
/** Load an adjudicated blind-ratings file into typed slot ratings. */
export declare function loadRatingsFile(file: string, mapping?: Record<string, {
    taskId: string;
    arm: EvalArm;
    rep: number;
}>): EvalSlotRating[];
export declare function analyzeEvaluationDirectory(outDirInput: string, options?: {
    ratingsFiles?: string[];
    reviewerRatingsFiles?: Array<{
        reviewerId: string;
        file: string;
    }>;
    resamples?: number;
    seed?: number;
}): {
    report: EvaluationReport;
    markdown: string;
};
export { hashText, ReviewSetSchema, SelectionSchema, PlanDeltaSchema };
