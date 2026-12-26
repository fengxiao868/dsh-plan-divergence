import type { Pricing } from '../../domain/contracts/budget.js';
import { type LLMCallOptions, type LLMClient, type LLMRequest, type LLMResponse, type ModelCapabilities } from '../types.js';
export interface AnthropicConfig {
    baseUrl?: string;
    apiKey: string;
    model: string;
    apiVersion?: string;
    supportsTemperature?: boolean;
    maxOutputTokens?: number;
    pricing?: Pricing | null;
    fetchImpl?: typeof fetch;
    extraHeaders?: Record<string, string>;
}
/**
 * Anthropic Messages API adapter. Declares capabilities honestly: no seed and
 * no JSON response_format guarantee; structured output relies on the prompt
 * plus strict local validation.
 */
export declare class AnthropicClient implements LLMClient {
    readonly provider = "anthropic";
    readonly capabilities: ModelCapabilities;
    private readonly config;
    private readonly baseUrl;
    private readonly fetchImpl;
    constructor(config: AnthropicConfig);
    generate(request: LLMRequest, options?: LLMCallOptions): Promise<LLMResponse>;
}
