import { type LLMCallOptions, type LLMClient, type LLMRequest, type LLMResponse, type ModelCapabilities } from './types.js';
/**
 * Deterministic offline provider used for demos, tests and smoke evaluation.
 * It is a scripted mock: outputs are NOT evidence of real-model effect, and
 * every artifact produced from it records provider "mock".
 */
export interface PromptFact {
    factId: string;
    text: string;
}
export interface PromptConstraint {
    constraintId: string;
    text: string;
}
export interface PromptContextData {
    project: {
        name: string;
        brief: string;
        nonGoals: string[];
    };
    planExcerpt: string;
    facts: PromptFact[];
    hardConstraints: PromptConstraint[];
    softConstraints: PromptConstraint[];
    assumptions: Array<{
        assumptionId: string;
        text: string;
        status: string;
    }>;
    unknowns: Array<{
        unknownId: string;
        text: string;
    }>;
    sources: Array<{
        sourceId: string;
        kind: string;
        label: string;
    }>;
}
export declare class MockLLMClient implements LLMClient {
    private readonly options;
    readonly provider = "mock";
    readonly capabilities: ModelCapabilities;
    constructor(options?: {
        failFirstN?: number;
    });
    private calls;
    generate(request: LLMRequest, _options?: LLMCallOptions): Promise<LLMResponse>;
}
