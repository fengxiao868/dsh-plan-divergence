import type { EvalArm, EvalDisplay, EvalRunRecord, EvalSlotRating } from '../src/evals/analysis.js'

export function rawExample(overrides: Partial<EvalRunRecord> & { taskId: string; arm: EvalArm; rep: number }): EvalRunRecord {
  const defaultOutput: EvalDisplay = {
    planMarkdown: 'plan',
    slots: [1, 2, 3].map((slotIndex) => ({
      slotIndex: slotIndex as 1 | 2 | 3, title: `slot ${slotIndex}`, mechanism: 'm', rationale: 'r', assumptions: ['a'], experiment: 'e', evidence: ['ev'], passCriteria: ['p'], stopSignal: ['s'], benefits: ['b'], tradeoffs: ['t'], risks: ['r'],
    })),
  }
  return {
    taskId: overrides.taskId, category: overrides.category ?? '功能规划', arm: overrides.arm, rep: overrides.rep, runId: overrides.runId ?? `eval_${overrides.taskId}_${overrides.arm}_${overrides.rep}`,
    status: overrides.status ?? 'ok', provider: overrides.provider ?? 'mock', model: overrides.model ?? 'mock-deterministic-v1',
    output: overrides.output ?? defaultOutput,
    usage: overrides.usage ?? { totalTokens: 100, inputTokens: 80, outputTokens: 20, costUsd: 0, requests: 1, retries: 0, allUsageKnown: true, costStatus: 'estimated' },
    ...(overrides.error ? { error: overrides.error } : {}), startedAt: overrides.startedAt, finishedAt: overrides.finishedAt,
  }
}

export type { EvalSlotRating }
