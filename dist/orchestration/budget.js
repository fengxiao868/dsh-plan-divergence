import { BudgetExceededError, ProviderError, ValidationError } from '../domain/shared/errors.js';
import { BudgetTotalsSchema, } from '../domain/contracts/budget.js';
import { newId } from '../domain/shared/ids.js';
/**
 * Conservative token estimate. ASCII text is roughly 4 characters per token;
 * CJK and other non-ASCII characters are counted as one token each. It is an
 * upper-bound-ish estimate for budgeting, never reported as provider usage.
 */
export function estimateTokens(text) {
    let ascii = 0;
    let other = 0;
    for (const ch of text) {
        if (ch.charCodeAt(0) < 128)
            ascii += 1;
        else
            other += 1;
    }
    return Math.ceil(ascii / 4) + other + 4;
}
export class BudgetManager {
    policy;
    totals;
    reservedRequests = 0;
    reservedInput = 0;
    reservedOutput = 0;
    reservedCost = 0;
    active = 0;
    waiters = [];
    modelLabel = null;
    constructor(policy, initialTotals) {
        if (policy.maxRequests < 1 || policy.maxOutputTokensPerRequest < 1 || policy.maxConcurrency < 1) {
            throw new ValidationError('budget policy limits must be positive', { code: 'BUDGET_POLICY_INVALID' });
        }
        this.policy = policy;
        this.totals = initialTotals ? BudgetTotalsSchema.parse(initialTotals) : {
            requests: 0,
            retries: 0,
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            allUsageKnown: true,
            estimatedCostUsd: null,
            costStatus: 'not_configured',
        };
    }
    snapshot() {
        return { ...this.totals };
    }
    effectivePricing(clientPricing) {
        return this.policy.pricing ?? clientPricing ?? null;
    }
    reserve(estimate, pricing) {
        if (!Number.isInteger(estimate.estimatedInputTokens) || estimate.estimatedInputTokens < 0) {
            throw new ValidationError('estimatedInputTokens must be a non-negative integer', { code: 'BUDGET_ESTIMATE_INVALID' }, 'BUDGET_ESTIMATE_INVALID');
        }
        if (estimate.maxOutputTokens < 1 || !Number.isInteger(estimate.maxOutputTokens)) {
            throw new ValidationError('maxOutputTokens must be a positive integer', { code: 'BUDGET_ESTIMATE_INVALID' }, 'BUDGET_ESTIMATE_INVALID');
        }
        if (estimate.maxOutputTokens > this.policy.maxOutputTokensPerRequest) {
            throw new BudgetExceededError('OUTPUT_LIMIT_EXCEEDED', `requested maxOutputTokens ${estimate.maxOutputTokens} exceeds policy limit ${this.policy.maxOutputTokensPerRequest}`);
        }
        if (this.policy.maxEstimatedCostUsd !== null && pricing === null) {
            throw new BudgetExceededError('COST_UNPRICEABLE', 'a strict USD budget was configured but the model has no price table; refusing to run because an upper bound cannot be established');
        }
        const nextRequests = this.totals.requests + this.reservedRequests + 1;
        if (nextRequests > this.policy.maxRequests) {
            throw new BudgetExceededError('REQUEST_BUDGET_EXHAUSTED', `request budget exhausted (${this.policy.maxRequests})`, { requested: nextRequests, limit: this.policy.maxRequests });
        }
        const nextTokens = this.totals.totalTokens + this.reservedOutput + this.reservedInput + estimate.estimatedInputTokens + estimate.maxOutputTokens;
        if (this.policy.maxTotalTokens !== null && nextTokens > this.policy.maxTotalTokens) {
            throw new BudgetExceededError('TOKEN_BUDGET_EXHAUSTED', `token budget would be exceeded (limit ${this.policy.maxTotalTokens})`, {
                reservedAndUsed: this.totals.totalTokens + this.reservedOutput + this.reservedInput,
                nextEstimate: estimate.estimatedInputTokens + estimate.maxOutputTokens,
                limit: this.policy.maxTotalTokens,
            });
        }
        let cost = null;
        if (pricing !== null) {
            cost = (estimate.estimatedInputTokens / 1_000_000) * pricing.inputUsdPerMillion
                + (estimate.maxOutputTokens / 1_000_000) * pricing.outputUsdPerMillion;
            const nextCost = (this.totals.estimatedCostUsd ?? 0) + this.reservedCost + cost;
            if (this.policy.maxEstimatedCostUsd !== null && nextCost > this.policy.maxEstimatedCostUsd + 1e-12) {
                throw new BudgetExceededError('COST_BUDGET_EXHAUSTED', `estimated cost budget would be exceeded (limit $${this.policy.maxEstimatedCostUsd})`, {
                    reservedAndUsedUsd: (this.totals.estimatedCostUsd ?? 0) + this.reservedCost,
                    nextEstimateUsd: cost,
                    limitUsd: this.policy.maxEstimatedCostUsd,
                });
            }
        }
        const id = newId('rsv');
        this.reservedRequests += 1;
        this.reservedInput += estimate.estimatedInputTokens;
        this.reservedOutput += estimate.maxOutputTokens;
        this.reservedCost += cost ?? 0;
        return { id, inputTokens: estimate.estimatedInputTokens, outputTokens: estimate.maxOutputTokens, costUsd: cost };
    }
    settle(reservation, usage, pricing) {
        this.reservedRequests -= 1;
        this.reservedInput -= reservation.inputTokens;
        this.reservedOutput -= reservation.outputTokens;
        this.reservedCost -= reservation.costUsd ?? 0;
        this.totals.requests += 1;
        const inputKnown = usage.inputTokens !== null;
        const outputKnown = usage.outputTokens !== null;
        const input = inputKnown ? usage.inputTokens : reservation.inputTokens;
        const output = outputKnown ? usage.outputTokens : reservation.outputTokens;
        const total = usage.totalTokens !== null ? usage.totalTokens : input + output;
        this.totals.inputTokens += input;
        this.totals.outputTokens += output;
        this.totals.totalTokens += total;
        if (!inputKnown || !outputKnown || usage.source === 'unavailable')
            this.totals.allUsageKnown = false;
        if (pricing === null) {
            this.totals.costStatus = this.totals.costStatus === 'partial' ? 'partial' : 'unavailable';
        }
        else {
            const cost = (input / 1_000_000) * pricing.inputUsdPerMillion + (output / 1_000_000) * pricing.outputUsdPerMillion;
            this.totals.estimatedCostUsd = (this.totals.estimatedCostUsd ?? 0) + cost;
            this.totals.costStatus = inputKnown && outputKnown ? (this.totals.costStatus === 'partial' ? 'partial' : 'estimated') : 'partial';
        }
    }
    async acquire() {
        if (this.active < this.policy.maxConcurrency) {
            this.active += 1;
            return;
        }
        await new Promise((resolve) => this.waiters.push(resolve));
        this.active += 1;
    }
    releaseSlot() {
        this.active -= 1;
        const next = this.waiters.shift();
        if (next)
            next();
    }
    async sleep(ms, signal) {
        if (ms <= 0)
            return;
        await new Promise((resolve) => {
            const timer = setTimeout(() => {
                signal?.removeEventListener('abort', onAbort);
                resolve();
            }, ms);
            const onAbort = () => {
                clearTimeout(timer);
                resolve();
            };
            signal?.addEventListener('abort', onAbort, { once: true });
        });
    }
    /**
     * Call one model through the shared budget boundary. Each attempt (including
     * retries) reserves request, output-token and cost budget up front; the
     * concurrency slot is shared by all callers of this manager.
     */
    async callModel(client, request, options = {}) {
        const pricing = this.effectivePricing(client.capabilities.pricing);
        const maxRetries = Math.max(0, Math.min(options.maxRetries ?? this.policy.maxRetries, this.policy.maxRetries));
        const inputEstimate = estimateTokens(request.system) + estimateTokens(request.user) + 24;
        let attempt = 0;
        let lastResponse = null;
        for (;;) {
            if (options.signal?.aborted) {
                return {
                    attempts: attempt,
                    response: { status: 'cancelled', rawText: null, providerRequestId: null, usage: { inputTokens: null, outputTokens: null, totalTokens: null, source: 'unavailable' }, model: request.model, latencyMs: 0, error: { code: 'CANCELLED', message: 'caller cancelled before request', retryable: false } },
                };
            }
            const reservation = this.reserve({ estimatedInputTokens: inputEstimate, maxOutputTokens: request.maxOutputTokens }, pricing);
            await this.acquire();
            const started = Date.now();
            const timeoutMs = Math.min(options.timeoutMs ?? this.policy.requestTimeoutMs, this.policy.requestTimeoutMs);
            const controller = new AbortController();
            let timedOut = false;
            const timer = setTimeout(() => {
                timedOut = true;
                controller.abort();
            }, timeoutMs);
            const onCallerAbort = () => controller.abort();
            options.signal?.addEventListener('abort', onCallerAbort, { once: true });
            if (options.signal?.aborted)
                controller.abort();
            let response;
            try {
                response = await client.generate(request, { signal: controller.signal });
                if (timedOut) {
                    response = { ...response, status: 'timeout', error: { code: 'TIMEOUT', message: `model call exceeded ${timeoutMs}ms`, retryable: true }, rawText: null };
                }
            }
            catch (error) {
                response = {
                    status: timedOut ? 'timeout' : 'error',
                    rawText: null,
                    providerRequestId: null,
                    usage: { inputTokens: null, outputTokens: null, totalTokens: null, source: 'unavailable' },
                    model: request.model,
                    latencyMs: Date.now() - started,
                    error: { code: timedOut ? 'TIMEOUT' : 'PROVIDER_EXCEPTION', message: error.message ?? 'provider call failed', retryable: !timedOut ? true : true },
                };
            }
            finally {
                clearTimeout(timer);
                options.signal?.removeEventListener('abort', onCallerAbort);
                this.releaseSlot();
            }
            if (options.signal?.aborted && !timedOut) {
                response = { ...response, status: 'cancelled', error: { code: 'CANCELLED', message: 'caller cancelled the request', retryable: false } };
            }
            this.settle(reservation, response.usage, pricing);
            if (attempt > 0)
                this.totals.retries += 1;
            lastResponse = response;
            attempt += 1;
            const retryable = response.status !== 'ok' && response.error?.retryable === true && response.status !== 'cancelled';
            if (!retryable || attempt > maxRetries)
                break;
            if (options.signal?.aborted)
                break;
            await this.sleep(options.retryDelayMs ?? Math.min(200 * attempt, 2000), options.signal);
        }
        if (!lastResponse)
            throw new ProviderError('NO_ATTEMPT', 'model call was never attempted');
        return { response: lastResponse, attempts: attempt };
    }
}
//# sourceMappingURL=budget.js.map