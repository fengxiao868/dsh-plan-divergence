import { type GameDesignReviewResult } from './game-review.js';
import { type CreativeOptions, type CreativeRunResult } from './service.js';
/** Options for the dual-track game-design workflow. Same inputs as CreativeOptions minus `mode`, plus optional AI review. */
export type GameDesignOptions = Omit<CreativeOptions, 'mode'> & {
    /** Optional AI审核: when true, two independent blind reviewer calls score all Direct + Creative proposals (2 extra model calls). Default false. */
    aiReview?: boolean;
};
export interface GameDesignArtifacts {
    brief: 'brief.md';
    proposals: 'game-proposals.md';
    manifest: 'manifest.json';
    directDir: 'direct';
    creativeDir: 'creative';
    review?: 'ai-review.json';
    reviewMarkdown?: 'ai-review.md';
}
export interface GameDesignRunResult {
    runId: string;
    runDir: string;
    name: string;
    status: 'complete';
    createdAt: string;
    completedAt: string;
    provider: string;
    model: string;
    realCalls: boolean;
    materialProvided: boolean;
    direct: CreativeRunResult;
    creative: CreativeRunResult;
    review?: GameDesignReviewResult;
    reviewError?: {
        code: string;
        message: string;
    };
    totalRequests: number;
    artifacts: GameDesignArtifacts;
    proposalsMarkdown: string;
}
/**
 * Game-design workflow: run Direct Mode and Creative Mode on the same brief and
 * write both sets plus a combined proposal document. Never writes a plan.
 */
export declare function runGameDesign(options: GameDesignOptions): Promise<GameDesignRunResult>;
export interface GameDesignReviewExistingOptions {
    /** Existing game-design run directory (contains manifest.json, direct/finalists.json, creative/finalists.json, brief.md). */
    runDir: string;
    provider?: CreativeOptions['provider'];
    allowReal?: boolean;
    model?: string;
    baseUrl?: string;
    seed?: number;
    budgetPolicy?: CreativeOptions['budgetPolicy'];
    /** Optional user-authored AI review criteria, one criterion per line. */
    reviewCriteria?: string;
    signal?: AbortSignal;
    client?: CreativeOptions['client'];
    env?: CreativeOptions['env'];
    fetchImpl?: CreativeOptions['fetchImpl'];
}
export interface GameDesignReviewExistingResult {
    runId: string;
    runDir: string;
    name: string;
    realCalls: boolean;
    totalRequests: number;
    review: GameDesignReviewResult;
    artifacts: GameDesignArtifacts;
}
/**
 * Optional AI审核 against an already-generated game-design run: only the two
 * blind reviewer calls run; Direct/Creative proposals are reused as-is.
 */
export declare function runGameDesignReviewForExistingRun(options: GameDesignReviewExistingOptions): Promise<GameDesignReviewExistingResult>;
