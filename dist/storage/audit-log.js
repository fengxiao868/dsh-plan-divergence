import fs from 'node:fs';
import { hashArtifact, canonicalize, sha256Hex } from '../domain/shared/canonical.js';
import { nowIso } from '../domain/shared/ids.js';
import { redactDeep } from '../security/secrets.js';
import { atomicWriteJson, ensureDir } from '../security/paths.js';
export const AUDIT_GENESIS_HASH = '0'.repeat(64);
function entryHash(entry) {
    return sha256Hex(`pd-audit/v1\n${canonicalize(entry)}`);
}
export function computeAuditEntryHash(entry) {
    return entryHash(entry);
}
/**
 * Append-only hash-chained JSONL event log for one run. Each entry binds the
 * previous entry hash. This detects edits/reordering/truncation relative to a
 * trusted checkpoint, but is not tamper-proof storage against a same-privilege
 * attacker, and is never described as such.
 */
export class AuditLog {
    file;
    runId;
    seq = 0;
    headHash = AUDIT_GENESIS_HASH;
    constructor(file, runId) {
        this.file = file;
        this.runId = runId;
        if (fs.existsSync(file)) {
            const entries = readAuditLog(file);
            const last = entries[entries.length - 1];
            if (last) {
                this.seq = last.seq;
                this.headHash = last.entryHash;
            }
        }
    }
    append(type, data) {
        ensureDir(requireDirname(this.file));
        const at = nowIso();
        const base = {
            seq: this.seq + 1,
            at,
            runId: this.runId,
            type,
            data: redactDeep(data),
            prevHash: this.headHash,
        };
        const entry = { ...base, entryHash: entryHash(base) };
        fs.appendFileSync(this.file, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 });
        this.seq = entry.seq;
        this.headHash = entry.entryHash;
        return entry;
    }
    get head() {
        return { seq: this.seq, hash: this.headHash };
    }
}
function requireDirname(file) {
    // Local import avoidance: node:path dirname
    return file.replace(/[\\/][^\\/]+$/, '') || '.';
}
export function readAuditLog(file) {
    if (!fs.existsSync(file))
        return [];
    const text = fs.readFileSync(file, 'utf8');
    const entries = [];
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        if (line.trim() === '')
            continue;
        try {
            entries.push(JSON.parse(line));
        }
        catch {
            // Keep a marker entry so verification reports the corruption instead of hiding it.
            entries.push({ seq: -1, at: '', runId: '', type: '__corrupt_line__', data: { line: i + 1 }, prevHash: '', entryHash: '' });
        }
    }
    return entries;
}
export function verifyAuditLog(file, expectedCheckpoint) {
    const entries = readAuditLog(file);
    const problems = [];
    let prevHash = AUDIT_GENESIS_HASH;
    let expectedSeq = 1;
    let lastGood = null;
    for (const entry of entries) {
        if (entry.seq === -1) {
            problems.push(`corrupt JSON line ${entry.data?.line ?? '?'}`);
            break;
        }
        if (entry.seq !== expectedSeq)
            problems.push(`sequence gap/duplicate: expected ${expectedSeq}, found ${entry.seq}`);
        if (entry.prevHash !== prevHash)
            problems.push(`broken hash chain at seq ${entry.seq}`);
        const { entryHash: stored, ...base } = entry;
        if (entryHash(base) !== stored)
            problems.push(`entry content modified at seq ${entry.seq}`);
        prevHash = stored;
        expectedSeq = entry.seq + 1;
        lastGood = entry;
    }
    const headHash = lastGood ? lastGood.entryHash : null;
    if (expectedCheckpoint) {
        if ((lastGood?.seq ?? 0) < expectedCheckpoint.seq)
            problems.push('log is shorter than its trusted checkpoint (truncation or rollback)');
        else {
            const anchor = entries.find((e) => e.seq === expectedCheckpoint.seq);
            if (!anchor || anchor.entryHash !== expectedCheckpoint.headHash)
                problems.push('log diverges from its trusted checkpoint');
        }
    }
    return { ok: problems.length === 0, entries: entries.filter((e) => e.seq !== -1).length, headHash, problems };
}
/** Write a checkpoint outside the append-only log so truncation can be detected later. */
export function writeAuditCheckpoint(checkpointFile, log) {
    const checkpoint = { seq: log.head.seq, headHash: log.head.hash, createdAt: nowIso() };
    atomicWriteJson(checkpointFile, checkpoint);
    return checkpoint;
}
export function readAuditCheckpoint(file) {
    if (!fs.existsSync(file))
        return null;
    try {
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (typeof parsed.seq !== 'number' || typeof parsed.headHash !== 'string')
            return null;
        return { seq: parsed.seq, headHash: parsed.headHash, createdAt: parsed.createdAt };
    }
    catch {
        return null;
    }
}
export { hashArtifact };
//# sourceMappingURL=audit-log.js.map