import { z } from 'zod';
import { type BudgetPolicy, type BudgetTotals } from '../domain/contracts/budget.js';
import { type ProviderSelector } from '../gateway/factory.js';
import type { LLMClient } from '../gateway/types.js';
import type { CreativeFinalist } from './schemas.js';
export type GameReviewReviewer = 'designer' | 'producer';
export type GameReviewWillingness = '愿意' | '有条件愿意' | '不愿意';
export type GameReviewDomain = 'game' | 'general';
export type GameReviewRubricPreset = 'game-default' | 'general-default' | 'custom';
export interface GameReviewCriterion {
    id: string;
    label: string;
    description: string;
    maxScore: 10;
}
export interface GameReviewRubric {
    preset: GameReviewRubricPreset;
    domain: GameReviewDomain;
    criteria: GameReviewCriterion[];
    /** Original user-authored criteria text when preset === 'custom'. */
    sourceText?: string;
}
export interface GameReviewInputFinalist {
    arm: 'direct' | 'creative';
    finalist: CreativeFinalist;
}
export interface GameReviewOptions {
    runId: string;
    name?: string;
    briefMarkdown: string;
    candidates: GameReviewInputFinalist[];
    /** Existing parent run directory where ai-review.json / ai-review.md are written. */
    outDir: string;
    /** 'game' uses game review framing and game-default scoring; 'general' is for non-game design modes. */
    reviewDomain?: GameReviewDomain;
    /** User-authored review criteria, one criterion per line (max 8, each 0–10). Overrides the default rubric. */
    customCriteria?: string;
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
/** Validate user-authored criteria early (before spending model calls); whitespace-only means "use default rubric". */
export declare function validateReviewCriteriaText(customCriteria: string): void;
export interface GameReviewScore {
    candidateId: string;
    dimensions: Record<string, number>;
    total: number;
    willingness: GameReviewWillingness;
    verdict: string;
    firstHook?: number;
    emergentStories?: number;
    replayDepth?: number;
    originality?: number;
    feasibility?: number;
}
declare const ReviewerOutputSchema: z.ZodObject<{
    reviewer: z.ZodEnum<{
        producer: "producer";
        designer: "designer";
    }>;
    scores: z.ZodArray<z.ZodObject<{
        candidateId: z.ZodString;
        dimensions: z.ZodRecord<z.ZodString, z.ZodNumber>;
        total: z.ZodNumber;
        willingness: z.ZodEnum<{
            愿意: "愿意";
            有条件愿意: "有条件愿意";
            不愿意: "不愿意";
        }>;
        verdict: z.ZodString;
    }, z.core.$strip>>;
    ranking: z.ZodArray<z.ZodString>;
    topPick: z.ZodString;
    mostSurprising: z.ZodString;
    mostOverhyped: z.ZodString;
}, z.core.$strip>;
export type GameReviewReviewerOutput = z.infer<typeof ReviewerOutputSchema>;
export interface GameReviewPromptRecord {
    id: string;
    version: string;
    hash: string;
    reviewer: GameReviewReviewer;
    attempts: number;
    latencyMs: number | null;
    model: string;
}
export interface GameReviewerResult {
    reviewer: GameReviewReviewer;
    prompt: GameReviewPromptRecord;
    scores: GameReviewScore[];
    ranking: string[];
    topPick: string;
    mostSurprising: string;
    mostOverhyped: string;
}
export interface GameReviewAggregate {
    candidateId: string;
    title: string;
    arm: 'direct' | 'creative';
    originalId: string;
    dimensions: Record<string, number>;
    averageTotal: number;
    totalMax: number;
    designerTotal: number;
    producerTotal: number;
    designerRank: number;
    producerRank: number;
    averageRank: number;
    willingness: Record<GameReviewReviewer, GameReviewWillingness>;
    firstHook?: number;
    emergentStories?: number;
    replayDepth?: number;
    originality?: number;
    feasibility?: number;
}
export interface GameReviewAnonCandidate {
    candidateId: string;
    title: string;
    oneLine: string;
    mechanism: string;
    novelty: string;
    keyActorSelfInterest: string;
    feedbackLoop: string;
    oneWeekTest: string;
    failureCriteria: string;
    maxRisk: string;
}
export interface GameDesignReviewResult {
    status: 'complete';
    domain: GameReviewDomain;
    rubric: GameReviewRubric;
    totalMax: number;
    reviewerCount: 2;
    blindMapping: Record<string, {
        arm: 'direct' | 'creative';
        originalId: string;
        title: string;
    }>;
    reviewers: GameReviewerResult[];
    aggregates: GameReviewAggregate[];
    ranking: string[];
    topPick: string;
    topPickTitle: string;
    budget: BudgetTotals;
    provider: string;
    model: string;
    realCalls: boolean;
    seed: number;
    markdown: string;
    artifacts: {
        report: 'ai-review.md';
        data: 'ai-review.json';
    };
}
/**
 * Optional AI review (AI审核): two independent blind reviewer calls score all
 * proposals on a 0–10 rubric (game-default, generic design default or
 * user-authored criteria), then aggregate and write ai-review.json / ai-review.md.
 */
export declare function runGameDesignReview(options: GameReviewOptions): Promise<GameDesignReviewResult>;
export {};
