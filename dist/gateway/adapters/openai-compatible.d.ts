import type { Pricing } from '../../domain/contracts/budget.js';
import { type LLMCallOptions, type LLMClient, type LLMRequest, type LLMResponse, type ModelCapabilities } from '../types.js';
export interface OpenAICompatibleConfig {
    baseUrl: string;
    apiKey: string;
    model: string;
    providerName?: string;
    supportsTemperature?: boolean;
    supportsSeed?: boolean;
    supportsJsonObject?: boolean;
    maxTokensField?: 'max_tokens' | 'max_completion_tokens';
    maxOutputTokens?: number;
    pricing?: Pricing | null;
    fetchImpl?: typeof fetch;
    extraHeaders?: Record<string, string>;
}
/**
 * OpenAI-compatible Chat Completions adapter. Works with any server exposing
 * POST {baseUrl}/chat/completions; capabilities are declared, not assumed, so
 * unsupported optional parameters are never sent.
 */
export declare class OpenAICompatibleClient implements LLMClient {
    readonly provider: string;
    readonly capabilities: ModelCapabilities;
    private readonly config;
    private readonly baseUrl;
    private readonly fetchImpl;
    constructor(config: OpenAICompatibleConfig);
    generate(request: LLMRequest, options?: LLMCallOptions): Promise<LLMResponse>;
}
