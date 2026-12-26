/**
 * Versioned canonical serialization: object keys sorted by UTF-16 code units,
 * no insignificant whitespace, JSON primitives only. The algorithm version is
 * part of every hash domain separator so a future change cannot silently
 * collide with existing hashes.
 */
export declare const CANONICAL_ALGORITHM = "pd-canon/v1";
export type JsonPrimitive = string | number | boolean | null;
export type JsonLike = JsonPrimitive | JsonLike[] | {
    [key: string]: JsonLike | undefined;
};
/** Canonical JSON string of any JSON-compatible value. */
export declare function canonicalize(value: unknown): string;
export declare function sha256Hex(input: string | Uint8Array): string;
/**
 * Content hash of a structured artifact: SHA-256 over a domain-separated
 * canonical serialization excluding the integrity field itself, creation
 * timestamps (non-semantic metadata) and any caller-declared derived fields.
 */
export declare function hashArtifact(artifact: Record<string, unknown>, exclude?: readonly string[]): string;
export declare function hashText(text: string): string;
/** Compare two strings in constant time where lengths allow (used for approval nonces). */
export declare function timingSafeEqualHex(a: string, b: string): boolean;
