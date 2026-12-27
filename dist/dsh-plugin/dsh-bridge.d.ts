import type { LLMClient, LLMRequest, LLMResponse, LLMUsage, ModelCapabilities } from '../gateway/types.js';
export interface DshSelection {
    provider: string;
    model: string;
    reasoningEffort?: string;
}
export interface DshStreamUsage {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
    reasoningTokens?: number;
}
export interface DshFinishFailure {
    code?: string;
    message?: string;
    status?: number;
}
export interface DshStreamChunk {
    type: string;
    index?: number;
    text?: string;
    block?: {
        type?: string;
        text?: string;
    };
    usage?: DshStreamUsage;
    reason?: {
        kind?: string;
        failure?: DshFinishFailure;
    };
}
export interface DshGenerateOptions {
    provider: string;
    model: string;
    reasoningEffort?: string;
    messages: Array<{
        role: 'user';
        content: Array<{
            type: 'text';
            text: string;
        }>;
    }>;
    system: string;
    maxTokens: number;
    signal: AbortSignal;
    purpose: string;
    sessionId?: string;
}
export interface DshPreparedLlmCall {
    readonly config: {
        provider: string;
        model: string;
        reasoningEffort?: string;
        maxTokens?: number;
        temperature?: number;
        stop?: string[];
    };
    stream(options: DshGenerateOptions): AsyncIterable<DshStreamChunk>;
}
export interface DshLlmService {
    stream(options: DshGenerateOptions): AsyncIterable<DshStreamChunk>;
    prepareCall?(config: {
        provider: string;
        model: string;
        maxTokens?: number;
    }, signal?: AbortSignal, configure?: (controls: Readonly<Record<string, unknown>>, model: Readonly<{
        reasoning?: {
            efforts?: ReadonlyArray<{
                id?: string;
            }>;
        };
    }>) => Record<string, unknown>): Promise<DshPreparedLlmCall>;
}
export interface DshDefaultModelService {
    currentSelection(): DshSelection;
}
export interface DshHost {
    llm: DshLlmService;
    agentDefaultModel?: DshDefaultModelService;
}
export type DshBridgeTraceEvent = {
    type: 'route';
    provider: string;
    model: string;
    upstreamProvider: string;
    upstreamModel: string;
} | {
    type: 'request-start';
    requestId: string;
    task: string;
    provider: string;
    model: string;
    sequence: number;
} | {
    type: 'request-end';
    requestId: string;
    task: string;
    provider: string;
    model: string;
    sequence: number;
    status: 'ok' | 'error' | 'cancelled' | 'timeout';
    latencyMs: number;
    usage: LLMUsage;
    error?: {
        code: string;
        message: string;
    };
};
export type DshBridgeTracer = (event: DshBridgeTraceEvent) => void;
/** Read the optional DSH services used by the bridge without requiring them in non-DSH hosts. */
export declare function resolveDshHost(ctx: unknown): DshHost | undefined;
/**
 * Resolve the route for an auxiliary request: the current agent's durable
 * choice when available, otherwise the DSH default selection. An explicit
 * model override keeps the resolved provider route and replaces only the model.
 */
export declare function resolveDshSelection(host: DshHost, agent?: unknown, modelOverride?: string): DshSelection;
export declare function resolveDshHostOrThrow(ctx: unknown): DshHost;
export interface DshLlmClientOptions {
    llm: DshLlmService;
    selection: DshSelection;
    tracer?: DshBridgeTracer;
    sessionId?: string;
    purpose?: string;
    maxRequestOutputTokens?: number;
}
/** Narrow LLMClient adapter that turns PlanDivergence requests into DSH host model calls. */
export declare class DshLlmClient implements LLMClient {
    readonly provider = "dsh";
    readonly capabilities: ModelCapabilities;
    readonly selection: DshSelection;
    private readonly options;
    private sequence;
    constructor(options: DshLlmClientOptions);
    private emit;
    generate(request: LLMRequest, options?: {
        signal?: AbortSignal;
    }): Promise<LLMResponse>;
}
/** Build a bridge client for one operation; the route is pinned for the whole run. */
export declare function createDshClient(host: DshHost, selection: DshSelection, options?: {
    tracer?: DshBridgeTracer;
    agent?: unknown;
    sessionId?: string;
    purpose?: string;
    maxRequestOutputTokens?: number;
}): DshLlmClient;
