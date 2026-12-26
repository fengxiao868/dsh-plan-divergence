export const UNAVAILABLE_USAGE = {
    inputTokens: null,
    outputTokens: null,
    totalTokens: null,
    source: 'unavailable',
};
export function makeUsage(inputTokens, outputTokens, totalTokens, source) {
    const total = totalTokens ?? (inputTokens !== null && outputTokens !== null ? inputTokens + outputTokens : null);
    return { inputTokens, outputTokens, totalTokens: total, source };
}
//# sourceMappingURL=types.js.map