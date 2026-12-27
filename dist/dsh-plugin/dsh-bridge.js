/**
 * Bridge between PlanDivergence's narrow LLMClient seam and the DeepSeek
 * Harness host LLM service (`ctx.llm`).
 *
 * In DSH the user already chose a provider/model, signed in or configured the
 * route, and granted that route to the host. Auxiliary design-lab calls should
 * use that same route instead of keeping a second provider/key configuration
 * or bypassing host middleware. This module only uses the documented public
 * service (`ctx.llm.stream` + optional `agentDefaultModel` / agent model
 * selection); it never reads credentials or performs its own HTTP requests.
 */
import { ValidationError } from '../domain/shared/errors.js';
import { randomUUID } from 'node:crypto';
import { UNAVAILABLE_USAGE, makeUsage } from '../gateway/types.js';
function readService(ctx, name) {
    if (!ctx || typeof ctx !== 'object')
        return undefined;
    const record = ctx;
    const getter = record.get;
    if (typeof getter === 'function') {
        try {
            const value = getter.call(ctx, name);
            if (value !== undefined && value !== null)
                return value;
        }
        catch {
            /* fall back to direct property access */
        }
    }
    return record[name];
}
/** Read the optional DSH services used by the bridge without requiring them in non-DSH hosts. */
export function resolveDshHost(ctx) {
    const llm = readService(ctx, 'llm');
    if (!llm || typeof llm !== 'object' || typeof llm.stream !== 'function')
        return undefined;
    const defaultModel = readService(ctx, 'agentDefaultModel');
    return {
        llm: llm,
        ...(defaultModel && typeof defaultModel === 'object' && typeof defaultModel.currentSelection === 'function'
            ? { agentDefaultModel: defaultModel }
            : {}),
    };
}
function readAgentSelection(agent) {
    if (!agent || typeof agent !== 'object')
        return undefined;
    const model = agent.model;
    if (!model || typeof model !== 'object' || typeof model.current !== 'function')
        return undefined;
    try {
        const value = model.current();
        return normalizeSelection(value);
    }
    catch {
        return undefined;
    }
}
function normalizeSelection(value) {
    if (!value || typeof value !== 'object')
        return undefined;
    const provider = value.provider;
    const model = value.model;
    if (typeof provider !== 'string' || provider.trim() === '' || typeof model !== 'string' || model.trim() === '')
        return undefined;
    const effort = value.reasoningEffort;
    return {
        provider: provider.trim(),
        model: model.trim(),
        ...(typeof effort === 'string' && effort.trim() !== '' ? { reasoningEffort: effort.trim() } : {}),
    };
}
/**
 * Resolve the route for an auxiliary request: the current agent's durable
 * choice when available, otherwise the DSH default selection. An explicit
 * model override keeps the resolved provider route and replaces only the model.
 */
export function resolveDshSelection(host, agent, modelOverride) {
    let selection = readAgentSelection(agent);
    if (!selection && host.agentDefaultModel) {
        try {
            selection = normalizeSelection(host.agentDefaultModel.currentSelection());
        }
        catch {
            selection = undefined;
        }
    }
    if (!selection) {
        throw new ValidationError('DSH 模型路由尚未就绪：未找到当前 Agent 或 DSH 默认选择的提供方/模型。请先在 DSH 中选择模型后再试。', undefined, 'DSH_MODEL_NOT_CONFIGURED');
    }
    const override = typeof modelOverride === 'string' ? modelOverride.trim() : '';
    return { provider: selection.provider, ...(override !== '' ? { model: override } : { model: selection.model }) };
}
export function resolveDshHostOrThrow(ctx) {
    const host = resolveDshHost(ctx);
    if (!host) {
        throw new ValidationError('provider=dsh 需要 DSH 宿主提供 LLM 服务（ctx.llm），但当前运行环境没有该服务。请改由 DSH 内运行，或切回 provider=mock / 显式外部提供方。', undefined, 'DSH_LLM_UNAVAILABLE');
    }
    return host;
}
function readAgentSessionId(agent) {
    if (!agent || typeof agent !== 'object')
        return undefined;
    const sessionId = agent.session?.id;
    return typeof sessionId === 'string' && sessionId !== '' ? sessionId : undefined;
}
function mapUsage(raw) {
    if (!raw || typeof raw !== 'object')
        return { ...UNAVAILABLE_USAGE };
    const hasInput = typeof raw.inputTokens === 'number' || typeof raw.cacheReadTokens === 'number' || typeof raw.cacheWriteTokens === 'number';
    const input = hasInput
        ? (raw.inputTokens ?? 0) + (raw.cacheReadTokens ?? 0) + (raw.cacheWriteTokens ?? 0)
        : null;
    const output = typeof raw.outputTokens === 'number' ? raw.outputTokens : null;
    const total = typeof raw.totalTokens === 'number' ? raw.totalTokens : null;
    if (!hasInput && output === null && total === null)
        return { ...UNAVAILABLE_USAGE };
    return makeUsage(input, output, total, 'provider');
}
function isRetryableFailure(failure) {
    if (typeof failure?.status !== 'number')
        return true;
    return failure.status === 408 || failure.status === 409 || failure.status === 425 || failure.status === 429 || failure.status >= 500;
}
function errorText(error) {
    return error instanceof Error ? error.message : String(error);
}
function statusFromSignal(optionsSignal, timeoutSignal) {
    if (optionsSignal?.aborted)
        return optionsSignal.reason === timeoutSignal.reason && timeoutSignal.aborted ? 'timeout' : 'cancelled';
    if (timeoutSignal.aborted)
        return 'timeout';
    return null;
}
/** Narrow LLMClient adapter that turns PlanDivergence requests into DSH host model calls. */
export class DshLlmClient {
    provider = 'dsh';
    capabilities;
    selection;
    options;
    sequence = 0;
    constructor(options) {
        this.options = options;
        this.selection = { ...options.selection };
        this.capabilities = {
            supportsTemperature: false,
            supportsSeed: false,
            supportsJsonObject: false,
            supportsJsonSchema: false,
            maxOutputTokens: options.maxRequestOutputTokens ?? 8192,
            pricing: null,
            notes: ['模型请求经由 DSH 宿主 LLM 服务（ctx.llm）路由；模型、凭据与提供方均由 DSH 管理。'],
        };
    }
    emit(event) {
        try {
            this.options.tracer?.(event);
        }
        catch {
            /* tracing must never break a model call */
        }
    }
    async generate(request, options) {
        const started = Date.now();
        const sequence = ++this.sequence;
        const route = this.selection;
        const timeoutMs = Number.isFinite(request.timeoutMs) && request.timeoutMs > 0 ? request.timeoutMs : 120000;
        const timeoutSignal = AbortSignal.timeout(timeoutMs);
        const signal = options?.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
        this.emit({ type: 'request-start', requestId: request.requestId, task: request.task, provider: route.provider, model: route.model, sequence });
        const finish = (response) => {
            const full = {
                ...response,
                providerRequestId: null,
                model: route.model,
                latencyMs: Date.now() - started,
            };
            this.emit({
                type: 'request-end',
                requestId: request.requestId,
                task: request.task,
                provider: route.provider,
                model: route.model,
                sequence,
                status: full.status === 'ok' ? 'ok' : full.status,
                latencyMs: full.latencyMs,
                usage: full.usage,
                ...(full.error ? { error: { code: full.error.code, message: full.error.message } } : {}),
            });
            return full;
        };
        const aborted = statusFromSignal(options?.signal, timeoutSignal);
        if (aborted) {
            return finish({
                status: aborted,
                rawText: null,
                usage: { ...UNAVAILABLE_USAGE },
                error: aborted === 'timeout'
                    ? { code: 'TIMEOUT', message: `model call exceeded ${timeoutMs}ms`, retryable: true }
                    : { code: 'CANCELLED', message: 'caller cancelled before request', retryable: false },
            });
        }
        const deltas = new Map();
        const blocks = new Map();
        let sawDelta = false;
        let usage;
        let finishKind;
        let failure;
        try {
            const streamOptions = {
                provider: route.provider,
                model: route.model,
                messages: [{ role: 'user', content: [{ type: 'text', text: request.user }] }],
                system: request.system,
                maxTokens: request.maxOutputTokens,
                signal,
                purpose: this.options.purpose ?? 'plan-divergence',
                ...(this.options.sessionId ? { sessionId: this.options.sessionId } : {}),
            };
            let iterable;
            if (typeof this.options.llm.prepareCall === 'function') {
                // Match DSH's own auxiliary calls (session titles): prepare the exact
                // route and choose the least supported reasoning effort so structured
                // JSON output is not starved by an interactive default like "max".
                const prepared = await this.options.llm.prepareCall({ provider: route.provider, model: route.model, maxTokens: request.maxOutputTokens }, signal, (controls, model) => {
                    const leastEffort = model.reasoning?.efforts?.[0]?.id;
                    return leastEffort ? { ...controls, reasoningEffort: leastEffort } : { ...controls };
                });
                iterable = prepared.stream({ ...streamOptions, ...prepared.config });
            }
            else {
                iterable = this.options.llm.stream(streamOptions);
            }
            for await (const chunk of iterable) {
                if (signal.aborted)
                    break;
                if (!chunk || typeof chunk !== 'object')
                    continue;
                if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
                    const index = typeof chunk.index === 'number' ? chunk.index : 0;
                    deltas.set(index, (deltas.get(index) ?? '') + chunk.text);
                    sawDelta = true;
                }
                else if (chunk.type === 'block-end' && chunk.block?.type === 'text' && typeof chunk.block.text === 'string') {
                    const index = typeof chunk.index === 'number' ? chunk.index : 0;
                    blocks.set(index, chunk.block.text);
                }
                else if (chunk.type === 'usage' && chunk.usage) {
                    usage = chunk.usage;
                }
                else if (chunk.type === 'finish') {
                    finishKind = chunk.reason?.kind;
                    failure = chunk.reason?.failure;
                }
            }
        }
        catch (error) {
            const abortedAfter = statusFromSignal(options?.signal, timeoutSignal);
            if (abortedAfter) {
                return finish({
                    status: abortedAfter,
                    rawText: null,
                    usage: { ...UNAVAILABLE_USAGE },
                    error: abortedAfter === 'timeout'
                        ? { code: 'TIMEOUT', message: `model call exceeded ${timeoutMs}ms`, retryable: true }
                        : { code: 'CANCELLED', message: 'caller cancelled the request', retryable: false },
                });
            }
            return finish({
                status: 'error',
                rawText: null,
                usage: { ...UNAVAILABLE_USAGE },
                error: { code: 'DSH_STREAM_EXCEPTION', message: errorText(error), retryable: true },
            });
        }
        const mappedUsage = mapUsage(usage);
        const abortedAfterLoop = statusFromSignal(options?.signal, timeoutSignal);
        if (abortedAfterLoop) {
            return finish({
                status: abortedAfterLoop,
                rawText: null,
                usage: mappedUsage,
                error: abortedAfterLoop === 'timeout'
                    ? { code: 'TIMEOUT', message: `model call exceeded ${timeoutMs}ms`, retryable: true }
                    : { code: 'CANCELLED', message: 'caller cancelled the request', retryable: false },
            });
        }
        if (finishKind === undefined) {
            return finish({
                status: 'error',
                rawText: null,
                usage: mappedUsage,
                error: { code: 'DSH_STREAM_INCOMPLETE', message: 'DSH 模型流在 finish 之前结束', retryable: true },
            });
        }
        if (finishKind === 'error' || finishKind === 'aborted') {
            const isAborted = finishKind === 'aborted';
            const status = isAborted ? 'cancelled' : 'error';
            const code = failure?.code ?? (isAborted ? 'ABORTED' : 'DSH_STREAM_ERROR');
            const message = failure?.message ?? (isAborted ? 'DSH 模型调用被中止' : 'DSH 模型调用失败');
            return finish({
                status,
                rawText: null,
                usage: mappedUsage,
                error: {
                    code,
                    message,
                    retryable: status === 'error' && isRetryableFailure(failure),
                    ...(typeof failure?.status === 'number' ? { httpStatus: failure.status } : {}),
                },
            });
        }
        const joinMap = (map) => [...map.entries()].sort((a, b) => a[0] - b[0]).map(([, text]) => text).join('');
        let rawText = sawDelta ? joinMap(deltas) : joinMap(blocks);
        if (rawText === '' && blocks.size > 0)
            rawText = joinMap(blocks);
        return finish({
            status: 'ok',
            rawText,
            usage: mappedUsage,
            finishReason: finishKind,
        });
    }
}
/** Build a bridge client for one operation; the route is pinned for the whole run. */
export function createDshClient(host, selection, options = {}) {
    // opencode-go (and other session-affine gateways) require an x-opencode-session
    // header derived from GenerateOptions.sessionId. Tool calls have the live
    // agent's session; sidebar HTTP runs have no agent, so allocate a stable
    // pseudo-session for the whole run instead of sending sessionId-less calls.
    const sessionId = readAgentSessionId(options.agent)
        ?? (typeof options.sessionId === 'string' && options.sessionId.trim() !== '' ? options.sessionId.trim() : `plan-divergence-${randomUUID()}`);
    return new DshLlmClient({
        llm: host.llm,
        selection,
        ...(options.tracer ? { tracer: options.tracer } : {}),
        ...(sessionId ? { sessionId } : {}),
        ...(options.purpose ? { purpose: options.purpose } : {}),
        ...(options.maxRequestOutputTokens ? { maxRequestOutputTokens: options.maxRequestOutputTokens } : {}),
    });
}
//# sourceMappingURL=dsh-bridge.js.map