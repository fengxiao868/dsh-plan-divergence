import type { BudgetManager } from '../../orchestration/budget.js';
import type { LLMClient } from '../../gateway/types.js';
import type { PromptContextData } from '../../gateway/mock.js';
import { type PromptTemplate } from '../../prompts/index.js';
import { type StrategyId, type StrategyRunSummary, type RawCandidateLog } from '../contracts/candidate.js';
import { hashText } from '../shared/canonical.js';
import { ValidationError } from '../shared/errors.js';
export interface DivergeOptions {
    runId: string;
    contextHash: string;
    promptData: PromptContextData;
    client: LLMClient;
    model: string;
    budget: BudgetManager;
    seed: number;
    temperature?: number;
    /** One supplement attempt per strategy when fewer than this many candidates parse structurally. */
    minValidPerStrategy?: number;
    repairAttempts?: number;
    signal?: AbortSignal;
    contextArtifactHash: string;
}
export interface StrategyOutcome {
    strategyId: StrategyId;
    summary: StrategyRunSummary;
    candidates: unknown[];
    rawText?: string;
    prompt: PromptTemplate;
}
export interface DivergeResult {
    artifact: RawCandidateLog;
    outcomes: StrategyOutcome[];
}
/**
 * Execute the three strategies as independent model calls over the same frozen
 * context. Normal cases target 8–12 raw candidates (4 per strategy). Missing or
 * malformed output is recorded, never invented; at most `repairAttempts` extra
 * calls per strategy are allowed, all through the shared budget.
 */
export declare function runDivergence(options: DivergeOptions): Promise<DivergeResult>;
export { hashText, ValidationError };
