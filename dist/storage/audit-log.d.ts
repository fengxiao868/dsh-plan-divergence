import { hashArtifact } from '../domain/shared/canonical.js';
export interface AuditEntry {
    seq: number;
    at: string;
    runId: string;
    type: string;
    data: unknown;
    prevHash: string;
    entryHash: string;
}
export declare const AUDIT_GENESIS_HASH: string;
export declare function computeAuditEntryHash(entry: Omit<AuditEntry, 'entryHash'>): string;
/**
 * Append-only hash-chained JSONL event log for one run. Each entry binds the
 * previous entry hash. This detects edits/reordering/truncation relative to a
 * trusted checkpoint, but is not tamper-proof storage against a same-privilege
 * attacker, and is never described as such.
 */
export declare class AuditLog {
    readonly file: string;
    readonly runId: string;
    private seq;
    private headHash;
    constructor(file: string, runId: string);
    append(type: string, data: unknown): AuditEntry;
    get head(): {
        seq: number;
        hash: string;
    };
}
export declare function readAuditLog(file: string): AuditEntry[];
export interface AuditVerification {
    ok: boolean;
    entries: number;
    headHash: string | null;
    problems: string[];
}
export declare function verifyAuditLog(file: string, expectedCheckpoint?: {
    seq: number;
    headHash: string;
}): AuditVerification;
/** Write a checkpoint outside the append-only log so truncation can be detected later. */
export declare function writeAuditCheckpoint(checkpointFile: string, log: AuditLog): {
    seq: number;
    headHash: string;
    createdAt: string;
};
export declare function readAuditCheckpoint(file: string): {
    seq: number;
    headHash: string;
    createdAt?: string;
} | null;
export { hashArtifact };
