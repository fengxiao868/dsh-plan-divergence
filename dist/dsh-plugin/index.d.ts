export declare const name = "plan-divergence";
export declare const inject: readonly ["tools", "workingDirectory"];
export interface PlanDivergencePluginConfig {
    provider?: 'mock' | 'dsh' | 'configured' | 'openai-compatible' | 'anthropic';
    /** Must be explicitly enabled by the human in cordis.patch.yml before any real remote call can be made. */
    allowRealProviders?: boolean;
    /** Relative to the session working directory; must stay inside it. */
    runsDir?: string;
    model?: string;
    baseUrl?: string;
    maxRequests?: number;
    maxOutputTokensPerRequest?: number;
    maxTotalTokens?: number;
    maxEstimatedCostUsd?: number | null;
    maxConcurrency?: number;
    requestTimeoutMs?: number;
    maxRetries?: number;
}
interface MinimalToolContext {
    tools: {
        register(tool: unknown): () => void;
    };
    effect(execute: () => (() => void) | void): () => void;
    workingDirectory: {
        ensure(agent: unknown, signal?: AbortSignal): Promise<string>;
    };
    inject?(deps: string[], callback: (host: MinimalInjectedHost) => void): unknown;
    get?(name: string): unknown;
    llm?: unknown;
    agentDefaultModel?: unknown;
    logger?: {
        warn?: (message: string) => void;
    };
}
type WorkspaceSource = string | (() => readonly {
    path: string;
}[]);
/** DSH 0.4 workspace records carry an environment id; older versions carried `path` directly. */
interface RegisteredWorkspaceLike {
    path?: unknown;
    id?: unknown;
    defaultEnvironmentId?: unknown;
}
interface MinimalInjectedHost {
    workspaceRegistry: {
        list(): readonly RegisteredWorkspaceLike[];
        environments?: {
            mainDirectory(id: unknown): string;
        };
    };
    connection?: {
        fetch?: {
            register(route: {
                path: string;
                methods: string[];
                requestBody: 'buffered' | 'streaming';
                fetch: (request: Request) => Promise<Response>;
            }): () => unknown;
        };
    };
    effect?(execute: () => (() => void) | void): () => void;
    logger?: {
        warn?: (message: string) => void;
    };
}
/** Exact POST route for the sidebar panel; only owner Peers reach connection.fetch routes. */
export declare function createGameDesignFetchHandler(rawConfig?: PlanDivergencePluginConfig, source?: WorkspaceSource, hostCtx?: unknown): (request: Request) => Promise<Response>;
/** Exact POST route: run optional AI审核 against an existing game-design run without regenerating proposals. */
export declare function createGameDesignReviewFetchHandler(rawConfig?: PlanDivergencePluginConfig, source?: WorkspaceSource, hostCtx?: unknown): (request: Request) => Promise<Response>;
/** Exact POST route for non-game sidebar modes: Creative Mode (4 calls) or Direct Mode (1 call), optional AI review (+2). */
export declare function createCreativeFetchHandler(rawConfig?: PlanDivergencePluginConfig, source?: WorkspaceSource, hostCtx?: unknown): (request: Request) => Promise<Response>;
/** Exact POST route: run optional AI审核 against an existing standalone Creative/Direct run without regenerating proposals. */
export declare function createCreativeReviewFetchHandler(rawConfig?: PlanDivergencePluginConfig, source?: WorkspaceSource, hostCtx?: unknown): (request: Request) => Promise<Response>;
export declare function createPlanDivergenceTool(ctx: MinimalToolContext, rawConfig?: PlanDivergencePluginConfig): Record<string, unknown>;
export declare function apply(ctx: MinimalToolContext, config?: PlanDivergencePluginConfig): void;
declare const _default: {
    name: string;
    inject: readonly ["tools", "workingDirectory"];
    apply: typeof apply;
};
export default _default;
