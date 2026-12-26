import { assertNoSecrets, redactText } from '../../security/secrets.js';
import { makeUsage, UNAVAILABLE_USAGE } from '../types.js';
function normalizeBaseUrl(baseUrl) {
    let url;
    try {
        url = new URL(baseUrl);
    }
    catch {
        throw new Error('openai-compatible baseUrl must be a valid http(s) URL');
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:')
        throw new Error('openai-compatible baseUrl must use http or https');
    if (url.username || url.password)
        throw new Error('openai-compatible baseUrl must not embed credentials');
    return url.toString().replace(/\/+$/, '');
}
function seedToInt(seed) {
    if (seed === undefined)
        return undefined;
    if (typeof seed === 'number')
        return Number.isInteger(seed) ? seed : Math.trunc(seed);
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
        hash ^= seed.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}
function extractMessageContent(message) {
    if (!message || typeof message !== 'object')
        return null;
    const content = message.content;
    if (typeof content === 'string')
        return content;
    if (Array.isArray(content)) {
        const parts = content.map((part) => (part && typeof part === 'object' && typeof part.text === 'string' ? part.text : '')).join('');
        return parts.length > 0 ? parts : null;
    }
    return null;
}
function safeErrorMessage(raw) {
    const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
    return redactText(text).slice(0, 500);
}
/**
 * OpenAI-compatible Chat Completions adapter. Works with any server exposing
 * POST {baseUrl}/chat/completions; capabilities are declared, not assumed, so
 * unsupported optional parameters are never sent.
 */
export class OpenAICompatibleClient {
    provider;
    capabilities;
    config;
    baseUrl;
    fetchImpl;
    constructor(config) {
        this.config = config;
        this.provider = config.providerName ?? 'openai-compatible';
        this.baseUrl = normalizeBaseUrl(config.baseUrl);
        this.fetchImpl = config.fetchImpl ?? fetch;
        this.capabilities = {
            supportsTemperature: config.supportsTemperature ?? true,
            supportsSeed: config.supportsSeed ?? false,
            supportsJsonObject: config.supportsJsonObject ?? true,
            supportsJsonSchema: false,
            maxOutputTokens: config.maxOutputTokens ?? 8192,
            pricing: config.pricing ?? null,
            notes: ['capabilities are declared by configuration; verify against the chosen server/model before relying on them'],
        };
    }
    async generate(request, options) {
        const started = Date.now();
        try {
            assertNoSecrets(`${request.system}\n${request.user}`, 'model request');
        }
        catch (error) {
            return { status: 'error', rawText: null, providerRequestId: null, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs: Date.now() - started, error: { code: 'SECRET_DETECTED', message: error.message, retryable: false } };
        }
        const body = {
            model: this.config.model,
            messages: [
                { role: 'system', content: request.system },
                { role: 'user', content: request.user },
            ],
            [this.config.maxTokensField ?? 'max_tokens']: Math.min(request.maxOutputTokens, this.capabilities.maxOutputTokens),
            stream: false,
        };
        if (this.capabilities.supportsTemperature && request.temperature !== undefined)
            body.temperature = request.temperature;
        if (this.capabilities.supportsSeed && request.seed !== undefined)
            body.seed = seedToInt(request.seed);
        if (request.json && this.capabilities.supportsJsonObject)
            body.response_format = { type: 'json_object' };
        const headers = {
            'content-type': 'application/json',
            accept: 'application/json',
            authorization: `Bearer ${this.config.apiKey}`,
            ...this.config.extraHeaders,
        };
        try {
            const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
                method: 'POST',
                headers,
                body: JSON.stringify(body),
                signal: options?.signal,
            });
            const latencyMs = Date.now() - started;
            const requestId = response.headers.get('x-request-id') ?? response.headers.get('request-id') ?? null;
            const text = await response.text();
            let data = null;
            try {
                data = JSON.parse(text);
            }
            catch {
                data = null;
            }
            if (!response.ok) {
                const err = data?.error;
                const retryable = response.status === 408 || response.status === 409 || response.status === 429 || response.status >= 500;
                return {
                    status: 'error', rawText: null, providerRequestId: requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs,
                    error: { code: `HTTP_${response.status}`, message: safeErrorMessage(err?.message ?? data ?? text), retryable, httpStatus: response.status },
                };
            }
            if (!data) {
                return { status: 'error', rawText: null, providerRequestId: requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs, error: { code: 'INVALID_JSON_RESPONSE', message: 'provider returned a non-JSON body', retryable: false, httpStatus: response.status } };
            }
            const choices = data.choices;
            const first = choices?.[0];
            if (!first || first.message === undefined) {
                return { status: 'error', rawText: null, providerRequestId: typeof data.id === 'string' ? data.id : requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs, error: { code: 'EMPTY_CHOICES', message: 'provider response contains no choices', retryable: false, httpStatus: response.status } };
            }
            const refusal = first.message.refusal;
            const rawText = extractMessageContent(first.message);
            if (rawText === null) {
                return { status: 'error', rawText: null, providerRequestId: typeof data.id === 'string' ? data.id : requestId, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs, error: { code: refusal ? 'MODEL_REFUSAL' : 'EMPTY_CONTENT', message: refusal ? safeErrorMessage(refusal) : 'provider returned empty content', retryable: false, httpStatus: response.status } };
            }
            const usageRaw = data.usage;
            let usage = UNAVAILABLE_USAGE;
            if (usageRaw && typeof usageRaw.prompt_tokens === 'number' && typeof usageRaw.completion_tokens === 'number') {
                usage = makeUsage(usageRaw.prompt_tokens, usageRaw.completion_tokens, typeof usageRaw.total_tokens === 'number' ? usageRaw.total_tokens : null, 'provider');
            }
            return {
                status: 'ok', rawText, providerRequestId: typeof data.id === 'string' ? data.id : requestId, usage,
                model: typeof data.model === 'string' ? data.model : this.config.model, latencyMs,
                finishReason: typeof first.finish_reason === 'string' ? first.finish_reason : null,
            };
        }
        catch (error) {
            const aborted = options?.signal?.aborted === true || (error instanceof Error && error.name === 'AbortError');
            return {
                status: aborted ? 'cancelled' : 'error', rawText: null, providerRequestId: null, usage: UNAVAILABLE_USAGE, model: this.config.model, latencyMs: Date.now() - started,
                error: aborted
                    ? { code: 'CANCELLED', message: 'request was aborted', retryable: false }
                    : { code: 'NETWORK_ERROR', message: safeErrorMessage(error instanceof Error ? error.message : String(error)), retryable: true },
            };
        }
    }
}
//# sourceMappingURL=openai-compatible.js.map