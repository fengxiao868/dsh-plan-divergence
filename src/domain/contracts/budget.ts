import { z } from 'zod'

export const PricingSchema = z.object({
  inputUsdPerMillion: z.number().nonnegative(),
  outputUsdPerMillion: z.number().nonnegative(),
})
export type Pricing = z.infer<typeof PricingSchema>

export const BudgetPolicySchema = z.object({
  maxRequests: z.number().int().positive(),
  maxOutputTokensPerRequest: z.number().int().positive(),
  maxTotalTokens: z.number().int().positive().nullable(),
  maxEstimatedCostUsd: z.number().positive().nullable(),
  maxConcurrency: z.number().int().positive(),
  requestTimeoutMs: z.number().int().positive(),
  maxRetries: z.number().int().nonnegative(),
  pricing: PricingSchema.nullable(),
})
export type BudgetPolicy = z.infer<typeof BudgetPolicySchema>

export function defaultBudgetPolicy(): BudgetPolicy {
  return {
    maxRequests: 24,
    maxOutputTokensPerRequest: 4096,
    maxTotalTokens: 180_000,
    maxEstimatedCostUsd: null,
    maxConcurrency: 3,
    requestTimeoutMs: 120_000,
    maxRetries: 1,
    pricing: null,
  }
}

export const BudgetTotalsSchema = z.object({
  requests: z.number().int().nonnegative(),
  retries: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  allUsageKnown: z.boolean(),
  estimatedCostUsd: z.number().nonnegative().nullable(),
  costStatus: z.enum(['not_configured', 'estimated', 'partial', 'unavailable']),
})
export type BudgetTotals = z.infer<typeof BudgetTotalsSchema>

export function emptyBudgetTotals(): BudgetTotals {
  return {
    requests: 0,
    retries: 0,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    allUsageKnown: true,
    estimatedCostUsd: null,
    costStatus: 'not_configured',
  }
}
