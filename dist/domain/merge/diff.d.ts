export interface DiffOptions {
    /** File name shown after a/ and b/ in the unified diff headers. */
    fileName?: string;
    context?: number;
}
/**
 * Deterministic unified diff (line based, three lines of context by default).
 * Returns an empty string when the texts are identical.
 */
export declare function unifiedDiff(oldText: string, newText: string, options?: DiffOptions): string;
