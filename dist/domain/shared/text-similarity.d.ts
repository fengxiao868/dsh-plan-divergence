/**
 * Lightweight, dependency-free text similarity for deduplication and mechanism
 * grouping. It is intentionally lexical (no embeddings, no vector database):
 * it catches near-copies and leaves semantic judgement to the evaluator and the
 * human reviewers.
 */
/** Normalize text: lowercase, strip punctuation and collapse whitespace. */
export declare function normalizeText(input: string): string;
/** Token set: Latin words plus character bigrams for CJK runs (embedded in one token stream). */
export declare function tokenSet(input: string): Set<string>;
export declare function jaccard(a: Set<string>, b: Set<string>): number;
/** Cosine similarity over token-frequency vectors (cheap, deterministic). */
export declare function tokenCosine(a: string, b: string): number;
export declare function textSimilarity(a: string, b: string): number;
