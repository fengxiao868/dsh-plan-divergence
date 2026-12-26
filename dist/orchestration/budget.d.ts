import { type BudgetPolicy, type BudgetTotals } from '../domain/contracts/budget.js';
import type { LLMClient, LLMRequest, LLMResponse } from '../gateway/types.js';
/**
 * Conservative token estimate. ASCII text is roughly 4 characters per token;
 * CJK and other non-ASCII characters are counted as one token each. It is an
 * upper-bound-ish estimate for budgeting, never reported as provider usage.
 */
export declare function estimateTokens(text: string): number;
export interface BudgetEstimate {
    estimatedInputTokens: number;
    maxOutputTokens: number;
}
export interface CallModelResult {
    response: LLMResponse;
    attempts: number;
}
export declare class BudgetManager {
    readonly policy: BudgetPolicy;
    private totals;
    private reservedRequests;
    private reservedInput;
    private reservedOutput;
    private reservedCost;
    private active;
    private waiters;
    private modelLabel;
    constructor(policy: BudgetPolicy, initialTotals?: BudgetTotals);
    snapshot(): BudgetTotals;
    private effectivePricing;
    private reserve;
    private settle;
    private acquire;
    private releaseSlot;
    private sleep;
    /**
     * Call one model through the shared budget boundary. Each attempt (including
     * retries) reserves request, output-token and cost budget up front; the
     * concurrency slot is shared by all callers of this manager.
     */
    callModel(client: LLMClient, request: LLMRequest, options?: {
        signal?: AbortSignal;
        maxRetries?: number;
        timeoutMs?: number;
        retryDelayMs?: number;
    }): Promise<CallModelResult>;
}
export type { LLMRequest };
