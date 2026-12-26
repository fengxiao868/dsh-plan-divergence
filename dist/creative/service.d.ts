import { type BudgetPolicy, type BudgetTotals } from '../domain/contracts/budget.js';
import { type ProviderSelector } from '../gateway/factory.js';
import type { LLMClient } from '../gateway/types.js';
import { type GameDesignReviewResult } from './game-review.js';
import { type CreativeCritiqueEnvelope, type CreativeFinalistEnvelope, type CreativeHybridEnvelope, type CreativeSeedEnvelope } from './schemas.js';
export type CreativeMode = 'creative' | 'direct';
export type CreativeStageName = 'seed' | 'hybrid' | 'critique' | 'finalize' | 'direct';
export interface CreativeOptions {
    /** Creative brief in Markdown/plain text. Required. */
    briefMarkdown: string;
    /** 'creative' (default) runs the four-stage protocol; 'direct' makes one strong single-shot call. */
    mode?: CreativeMode;
    /** Optional user-provided private raw material (e.g. deleted sentences or unpolished notes). Kept local to the run directory. */
    material?: string;
    name?: string;
    /** Directory that contains run directories. Defaults to process.cwd(). Output cannot escape it. */
    runsRoot?: string;
    /** Optional relative (or absolute inside runsRoot) output directory. Defaults to <runsRoot>/creative/<runId>. */
    outDir?: string;
    provider?: ProviderSelector;
    allowReal?: boolean;
    model?: string;
    baseUrl?: string;
    seed?: number;
    budgetPolicy?: BudgetPolicy;
    /** Optional AI审核: after the proposals are generated, run two independent blind reviewer calls. */
    aiReview?: boolean;
    /** Optional user-authored review criteria, one criterion per line (max 8); overrides the default rubric. */
    reviewCriteria?: string;
    signal?: AbortSignal;
    /** Test/embedding hook; when provided it is treated as host-authorized, same as ModelStageOptions.client. */
    client?: LLMClient;
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
}
export interface CreativePromptRecord {
    id: string;
    version: string;
    hash: string;
    task: string;
    rawOutputHash: string;
    attempts: number;
    latencyMs: number | null;
    model: string;
}
export interface CreativeStageRecord {
    stage: CreativeStageName;
    status: 'completed' | 'failed';
    prompt: CreativePromptRecord;
    budgetAfter: BudgetTotals;
    error?: string;
}
export interface CreativeArtifacts {
    brief: 'brief.md';
    material?: 'material.private.md';
    seeds?: 'seeds.json';
    hybrids?: 'hybrids.json';
    critiques?: 'critiques.json';
    direct?: 'direct.json';
    finalists: 'finalists.json';
    summary: 'summary.md';
    manifest: 'manifest.json';
    review?: 'ai-review.json';
    reviewMarkdown?: 'ai-review.md';
}
export interface CreativeRunResult {
    mode: CreativeMode;
    runId: string;
    runDir: string;
    name: string;
    status: 'complete';
    createdAt: string;
    completedAt: string;
    provider: string;
    model: string;
    realCalls: boolean;
    seed: number;
    materialProvided: boolean;
    budget: BudgetTotals;
    defaultAnswer: CreativeSeedEnvelope['defaultAnswer'];
    seeds: CreativeSeedEnvelope['seeds'];
    hybrids: CreativeHybridEnvelope['hybrids'];
    critiques: CreativeCritiqueEnvelope['reviews'];
    finalists: CreativeFinalistEnvelope['finalists'];
    prompts: Partial<Record<CreativeStageName, {
        id: string;
        version: string;
        hash: string;
    }>>;
    artifacts: CreativeArtifacts;
    summaryMarkdown: string;
    review?: GameDesignReviewResult;
    reviewError?: {
        code: string;
        message: string;
    };
}
/**
 * Run the four-stage Creative Mode protocol and write artifacts under the
 * configured runs root. This service never touches any target plan and never
 * creates a PlanDelta/approval request.
 */
export declare function runCreative(options: CreativeOptions): Promise<CreativeRunResult>;
export interface CreativeReviewExistingOptions {
    /** Existing standalone creative/direct run directory containing manifest.json, brief.md and finalists.json. */
    runDir: string;
    /** Optional user-authored review criteria, one criterion per line (max 8); overrides the default generic rubric. */
    reviewCriteria?: string;
    provider?: ProviderSelector;
    allowReal?: boolean;
    model?: string;
    baseUrl?: string;
    seed?: number;
    budgetPolicy?: BudgetPolicy;
    signal?: AbortSignal;
    client?: LLMClient;
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
}
export interface CreativeReviewExistingResult {
    runId: string;
    runDir: string;
    name: string;
    mode: CreativeMode;
    realCalls: boolean;
    totalRequests: number;
    review: GameDesignReviewResult;
    artifacts: CreativeArtifacts;
}
/**
 * Optional AI审核 against an already-generated standalone Creative/Direct run:
 * only the two blind reviewer calls run; proposals are reused as-is.
 */
export declare function runCreativeReviewForExistingRun(options: CreativeReviewExistingOptions): Promise<CreativeReviewExistingResult>;
