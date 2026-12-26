/**
 * Lightweight, dependency-free text similarity for deduplication and mechanism
 * grouping. It is intentionally lexical (no embeddings, no vector database):
 * it catches near-copies and leaves semantic judgement to the evaluator and the
 * human reviewers.
 */
const STOPWORDS = new Set([
    'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'by', 'is', 'are', 'be', 'this', 'that', 'it', 'as', 'at', 'from', 'we', 'will',
]);
/** Normalize text: lowercase, strip punctuation and collapse whitespace. */
export function normalizeText(input) {
    return input
        .toLowerCase()
        .normalize('NFKC')
        .replace(/[\p{P}\p{S}]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
/** Token set: Latin words plus character bigrams for CJK runs (embedded in one token stream). */
export function tokenSet(input) {
    const text = normalizeText(input);
    const tokens = new Set();
    if (!text)
        return tokens;
    const words = text.split(' ').filter(Boolean);
    for (const word of words) {
        if (/^[a-z0-9]+$/.test(word)) {
            if (word.length > 1 && !STOPWORDS.has(word))
                tokens.add(word);
            continue;
        }
        // Mixed or CJK token: use character bigrams (and unigrams for single-char tokens).
        const chars = Array.from(word);
        if (chars.length === 1) {
            tokens.add(chars[0]);
            continue;
        }
        for (let i = 0; i < chars.length - 1; i += 1)
            tokens.add(`${chars[i]}${chars[i + 1]}`);
    }
    return tokens;
}
export function jaccard(a, b) {
    if (a.size === 0 || b.size === 0)
        return 0;
    let intersection = 0;
    const [small, large] = a.size <= b.size ? [a, b] : [b, a];
    for (const item of small)
        if (large.has(item))
            intersection += 1;
    return intersection / (a.size + b.size - intersection);
}
/** Cosine similarity over token-frequency vectors (cheap, deterministic). */
export function tokenCosine(a, b) {
    const ta = tokenSet(a);
    const tb = tokenSet(b);
    if (ta.size === 0 || tb.size === 0)
        return 0;
    let inter = 0;
    for (const t of ta)
        if (tb.has(t))
            inter += 1;
    return inter / Math.sqrt(ta.size * tb.size);
}
export function textSimilarity(a, b) {
    const na = normalizeText(a);
    const nb = normalizeText(b);
    if (!na || !nb)
        return 0;
    if (na === nb)
        return 1;
    return Math.max(jaccard(tokenSet(na), tokenSet(nb)), tokenCosine(na, nb));
}
//# sourceMappingURL=text-similarity.js.map