import { randomBytes, randomUUID } from 'node:crypto';
import { sha256Hex } from './canonical.js';
/** Time-ordered-ish opaque identifier with a readable domain prefix. */
export function newId(prefix) {
    const raw = randomUUID().replace(/-/g, '');
    return `${prefix}_${raw}`;
}
export function newRunId() {
    const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
    return `run_${stamp}_${randomBytes(4).toString('hex')}`;
}
/** Deterministic identifier derived from content (for content-addressed entities). */
export function derivedId(prefix, content) {
    return `${prefix}_${sha256Hex(JSON.stringify(content)).slice(0, 16)}`;
}
export function newApprovalId() {
    return `apr_${randomBytes(16).toString('hex')}`;
}
export function newNonce() {
    return randomBytes(24).toString('hex');
}
export function nowIso() {
    return new Date().toISOString();
}
//# sourceMappingURL=ids.js.map