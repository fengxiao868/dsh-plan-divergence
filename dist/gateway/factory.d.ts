import type { Pricing } from '../domain/contracts/budget.js';
import type { LLMClient, ModelCapabilities } from './types.js';
export type ProviderSelector = 'mock' | 'configured' | 'openai-compatible' | 'anthropic';
export interface ClientBuildOptions {
    provider: ProviderSelector;
    /** Real-provider authorization must be granted explicitly by the caller (human CLI flag or host config). */
    allowReal?: boolean;
    model?: string;
    baseUrl?: string;
    pricing?: Pricing | null;
    maxOutputTokens?: number;
    supportsTemperature?: boolean;
    supportsSeed?: boolean;
    supportsJsonObject?: boolean;
    maxTokensField?: 'max_tokens' | 'max_completion_tokens';
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
}
export interface BuiltClient {
    client: LLMClient;
    providerName: string;
    model: string;
    real: boolean;
    authorization: 'mock' | 'explicit-human-flag' | 'host-authorized';
    credentialSource: string | null;
    capabilities: ModelCapabilities;
}
export declare function parsePricing(env?: NodeJS.ProcessEnv): Pricing | null;
export declare function buildClient(options: ClientBuildOptions): BuiltClient;
/** Extract a JSON object from model text: strict JSON first, then a single fenced block. Never repairs truncation. */
export declare function parseModelJson(rawText: string, label?: string): {
    ok: true;
    value: unknown;
} | {
    ok: false;
    error: string;
};
