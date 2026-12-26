/** Time-ordered-ish opaque identifier with a readable domain prefix. */
export declare function newId(prefix: string): string;
export declare function newRunId(): string;
/** Deterministic identifier derived from content (for content-addressed entities). */
export declare function derivedId(prefix: string, content: unknown): string;
export declare function newApprovalId(): string;
export declare function newNonce(): string;
export declare function nowIso(): string;
