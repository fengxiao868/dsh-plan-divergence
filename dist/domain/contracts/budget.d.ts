import { z } from 'zod';
export declare const PricingSchema: z.ZodObject<{
    inputUsdPerMillion: z.ZodNumber;
    outputUsdPerMillion: z.ZodNumber;
}, z.core.$strip>;
export type Pricing = z.infer<typeof PricingSchema>;
export declare const BudgetPolicySchema: z.ZodObject<{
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
export type BudgetPolicy = z.infer<typeof BudgetPolicySchema>;
export declare function defaultBudgetPolicy(): BudgetPolicy;
export declare const BudgetTotalsSchema: z.ZodObject<{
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
export type BudgetTotals = z.infer<typeof BudgetTotalsSchema>;
export declare function emptyBudgetTotals(): BudgetTotals;
