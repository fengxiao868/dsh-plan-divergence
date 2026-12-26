import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { ApprovalDecisionSchema, ApprovalRecordSchema, ApplyResultSchema, TRUSTED_ASSURANCE_LEVELS, } from '../domain/contracts/trust.js';
import { ApprovalRequestSchema, PlanDeltaSchema } from '../domain/contracts/delta.js';
import { SCHEMA_VERSION } from '../domain/contracts/primitives.js';
import { hashArtifact, hashText, sha256Hex } from '../domain/shared/canonical.js';
import { nowIso } from '../domain/shared/ids.js';
import { AuthorizationError, ConflictError } from '../domain/shared/errors.js';
import { verifyApprovalRequest, approvalRequestMatchesDelta, verifyDeltaArtifact } from '../domain/merge/service.js';
import { assertNoLinksBelow, atomicWriteFile, ensureDir, isPathInside, readJsonFile, resolveInsideRoot } from '../security/paths.js';
import { acquireRunLock } from '../storage/run-store.js';
function readTextOrNull(file) {
    try {
        return fs.readFileSync(file, 'utf8');
    }
    catch {
        return null;
    }
}
/** Read and cryptographically verify all run artifacts involved in a pending application. */
export function loadAndVerifyApplyBundle(runDirInput, allowedRootInput) {
    const allowedRoot = path.resolve(allowedRootInput);
    ensureDir(allowedRoot);
    const rootReal = fs.existsSync(allowedRoot) ? fs.realpathSync.native(allowedRoot) : allowedRoot;
    const runDir = resolveInsideRoot(rootReal, runDirInput, { label: 'run directory', createRoot: false });
    const problems = [];
    const readJson = (name) => {
        try {
            return readJsonFile(path.join(runDir, name));
        }
        catch (error) {
            problems.push(`${name}: ${error.message}`);
            return null;
        }
    };
    const rawRequest = readJson('approval-request.json');
    const rawDelta = readJson('plan.delta.json');
    const basePlanText = readTextOrNull(path.join(runDir, 'plan.base.md'));
    const proposedPlanText = readTextOrNull(path.join(runDir, 'plan.proposed.md'));
    const diffText = readTextOrNull(path.join(runDir, 'plan.diff'));
    if (basePlanText === null)
        problems.push('plan.base.md: missing');
    if (proposedPlanText === null)
        problems.push('plan.proposed.md: missing');
    if (diffText === null)
        problems.push('plan.diff: missing');
    const requestParsed = ApprovalRequestSchema.safeParse(rawRequest);
    if (!requestParsed.success)
        problems.push('approval-request.json does not match the contract');
    const deltaParsed = PlanDeltaSchema.safeParse(rawDelta);
    if (!deltaParsed.success)
        problems.push('plan.delta.json does not match the contract');
    if (!requestParsed.success || !deltaParsed.success || basePlanText === null || proposedPlanText === null || diffText === null) {
        return {
            runDir, request: (requestParsed.success ? requestParsed.data : {}), delta: (deltaParsed.success ? deltaParsed.data : {}),
            basePlanText: basePlanText ?? '', proposedPlanText: proposedPlanText ?? '', diffText: diffText ?? '', problems,
        };
    }
    const request = requestParsed.data;
    const delta = deltaParsed.data;
    const reqCheck = verifyApprovalRequest(request);
    problems.push(...reqCheck.problems);
    const match = approvalRequestMatchesDelta(request, delta);
    problems.push(...match.problems);
    const deltaCheck = verifyDeltaArtifact(delta, basePlanText);
    problems.push(...deltaCheck.problems);
    if (delta.status !== 'ready')
        problems.push(`delta status is ${delta.status}, not ready`);
    if (sha256Hex(proposedPlanText) !== delta.previewHash)
        problems.push('plan.proposed.md does not match previewHash');
    if (request.previewHash !== sha256Hex(proposedPlanText))
        problems.push('approval request previewHash does not match plan.proposed.md');
    if (diffText !== delta.renderedDiff)
        problems.push('plan.diff does not match the verified delta rendering');
    if (delta.runId !== delta.runId || request.runId !== delta.runId)
        problems.push('runId mismatch between request and delta');
    if (delta.planPath !== null && !isPathInside(rootReal, path.resolve(delta.planPath)))
        problems.push('target plan path escapes the allowed root');
    else if (delta.planPath && delta.targetPlanIdentity !== `file:${path.resolve(delta.planPath)}`)
        problems.push('targetPlanIdentity does not match planPath');
    return { runDir, request, delta, basePlanText, proposedPlanText, diffText, problems };
}
function sealApproval(base) {
    const record = { ...base, artifactHash: hashArtifact(base) };
    return ApprovalRecordSchema.parse(record);
}
function verifyApprovalRecord(record) {
    if (hashArtifact({ ...record, artifactHash: undefined }) !== record.artifactHash) {
        throw new AuthorizationError('APPROVAL_TAMPERED', 'approval record failed integrity verification');
    }
}
function sealApplyResult(base) {
    return ApplyResultSchema.parse({ ...base, artifactHash: hashArtifact(base) });
}
function recoveryFile(trustedRoot, approvalId) {
    return path.join(trustedRoot, 'recovery', `${approvalId}.json`);
}
function writeRecovery(trustedRoot, result) {
    const file = recoveryFile(trustedRoot, result.approvalId);
    ensureDir(path.dirname(file));
    atomicWriteFile(file, `${JSON.stringify(result, null, 2)}\n`);
    return file;
}
/**
 * Request human approval through an injected authority and, only if trusted
 * human approval is granted, apply the verified delta to its target plan.
 */
export async function requestAndApplyPlanDelta(options) {
    const { authority } = options;
    const root = path.resolve(options.allowedRoot);
    ensureDir(root);
    const rootReal = fs.realpathSync.native(root);
    const trustedRoot = options.trustedRoot ? path.resolve(options.trustedRoot) : path.join(rootReal, '.plan-divergence', 'trusted');
    ensureDir(trustedRoot);
    const bundle = loadAndVerifyApplyBundle(options.runDir, rootReal);
    if (bundle.problems.length > 0) {
        throw new ConflictError('APPLY_BUNDLE_INVALID', `refusing to request approval: run bundle failed verification`, bundle.problems);
    }
    const { request, delta, runDir } = bundle;
    if (!delta.planPath)
        throw new ConflictError('NO_TARGET_FILE', 'inline plans have no file target; merge manually');
    const targetPath = path.resolve(delta.planPath);
    if (!isPathInside(rootReal, targetPath))
        throw new ConflictError('TARGET_OUTSIDE_ROOT', 'target plan must stay inside the allowed root');
    assertNoLinksBelow(rootReal, targetPath, 'target plan');
    const beforeStat = fs.lstatSync(targetPath, { throwIfNoEntry: false });
    if (!beforeStat || !beforeStat.isFile() || beforeStat.isSymbolicLink()) {
        throw new ConflictError('TARGET_NOT_REGULAR_FILE', 'target plan must be an existing regular file (create an empty plan first)');
    }
    const beforeText = fs.readFileSync(targetPath, 'utf8');
    if (hashText(beforeText) !== request.planHash) {
        throw new ConflictError('TARGET_CHANGED', 'target plan changed since the frozen context; refusing to request approval on stale material');
    }
    // 1) Ask the trusted human-facing authority (external to this process's generation path).
    const decision = ApprovalDecisionSchema.parse(await authority.requestApproval(request, delta));
    if (!decision.approved) {
        const base = {
            schemaVersion: SCHEMA_VERSION, artifactType: 'ApplyResult', approvalId: 'none', runId: delta.runId, applied: false, appliedAt: nowIso(),
            targetPlanIdentity: delta.targetPlanIdentity, beforePlanHash: request.planHash, afterPlanHash: null, backupFile: null, recoveryFile: null,
            reason: decision.reason ?? 'approval was declined by the authority',
        };
        return sealApplyResult(base);
    }
    if (!TRUSTED_ASSURANCE_LEVELS.includes(decision.assurance)) {
        throw new AuthorizationError('UNTRUSTED_ASSURANCE', `approval assurance "${decision.assurance}" is not sufficient to authorize an automatic write; a local terminal confirmation may only guide a manual merge`);
    }
    if (!decision.approvedActor || !decision.authorizationEvidence) {
        throw new AuthorizationError('APPROVAL_INCOMPLETE', 'approval decision must name the authorized actor and authorization evidence');
    }
    // 2) Record a sealed one-time approval in the authority's store.
    const issuedAt = nowIso();
    const ttl = options.approvalTtlMs ?? 15 * 60 * 1000;
    const expiresAt = new Date(Date.parse(issuedAt) + ttl).toISOString();
    const approvalBase = {
        schemaVersion: SCHEMA_VERSION, artifactType: 'Approval', approvalId: `apr_${randomBytes(16).toString('hex')}`,
        approvalRequestId: request.approvalRequestId, authorizedActor: decision.approvedActor, authorizationEvidence: decision.authorizationEvidence,
        assurance: decision.assurance, targetPlanIdentity: request.targetPlanIdentity, planPath: request.planPath, planHash: request.planHash,
        contextHash: request.contextHash, selectionHash: request.selectionHash, deltaHash: request.deltaHash, previewHash: request.previewHash,
        issuedAt, expiresAt, status: 'active', consumedAt: null, resultPlanHash: null, backupFile: null,
    };
    const approval = sealApproval(approvalBase);
    await authority.saveApproval(approval);
    // 3) Re-verify everything under an exclusive lock immediately before writing.
    const release = acquireRunLock(runDir);
    let backupFileAbs = null;
    try {
        const stored = await authority.getApproval(approval.approvalId);
        if (!stored)
            throw new AuthorizationError('APPROVAL_MISSING', 'approval record was not found in the trusted store');
        verifyApprovalRecord(stored);
        if (stored.status !== 'active')
            throw new AuthorizationError('APPROVAL_NOT_ACTIVE', `approval status is ${stored.status}; one-time approvals cannot be reused`);
        if (stored.expiresAt && Date.parse(stored.expiresAt) < Date.now())
            throw new AuthorizationError('APPROVAL_EXPIRED', 'approval has expired');
        for (const key of ['targetPlanIdentity', 'planPath', 'planHash', 'contextHash', 'selectionHash', 'deltaHash', 'previewHash']) {
            if (stored[key] !== request[key])
                throw new AuthorizationError('APPROVAL_MISMATCH', `approval field ${key} does not match the pending request`);
        }
        const fresh = loadAndVerifyApplyBundle(runDir, rootReal);
        if (fresh.problems.length > 0)
            throw new ConflictError('APPLY_BUNDLE_INVALID', 'run bundle changed after approval was issued', fresh.problems);
        if (fresh.request.deltaHash !== request.deltaHash || fresh.request.previewHash !== request.previewHash) {
            throw new ConflictError('REQUEST_CHANGED', 'approval request changed after approval was issued');
        }
        assertNoLinksBelow(rootReal, targetPath, 'target plan');
        const stat = fs.lstatSync(targetPath, { throwIfNoEntry: false });
        if (!stat || !stat.isFile() || stat.isSymbolicLink())
            throw new ConflictError('TARGET_NOT_REGULAR_FILE', 'target plan is no longer a regular file');
        const currentText = fs.readFileSync(targetPath, 'utf8');
        if (hashText(currentText) !== request.planHash)
            throw new ConflictError('TARGET_CHANGED', 'target plan changed after approval; the stale approval cannot be applied');
        const expectedText = fresh.proposedPlanText;
        if (sha256Hex(expectedText) !== request.previewHash)
            throw new ConflictError('PREVIEW_MISMATCH', 'verified proposed plan no longer matches previewHash');
        if (!expectedText.startsWith(currentText))
            throw new ConflictError('NON_APPEND_ONLY', 'proposed plan does not preserve the original plan as a prefix');
        // 4) Backup outside the generation-writable run directory.
        const backupDir = path.join(trustedRoot, 'backups');
        ensureDir(backupDir);
        backupFileAbs = path.join(backupDir, `${approval.approvalId}.plan.bak`);
        atomicWriteFile(backupFileAbs, currentText);
        if (hashText(fs.readFileSync(backupFileAbs, 'utf8')) !== request.planHash)
            throw new Error('backup checksum verification failed');
        // 5) Atomic replacement in the target directory, then verify the written hash.
        let appliedOk = false;
        try {
            atomicWriteFile(targetPath, expectedText);
            const written = fs.readFileSync(targetPath, 'utf8');
            appliedOk = sha256Hex(written) === request.previewHash;
        }
        catch {
            appliedOk = false;
        }
        const recFile = recoveryFile(trustedRoot, approval.approvalId);
        ensureDir(path.dirname(recFile));
        if (!appliedOk) {
            // Attempt to restore the original bytes from the verified backup.
            try {
                atomicWriteFile(targetPath, fs.readFileSync(backupFileAbs, 'utf8'));
            }
            catch {
                /* recovery record below documents the failure */
            }
            const failed = sealApplyResult({
                schemaVersion: SCHEMA_VERSION, artifactType: 'ApplyResult', approvalId: approval.approvalId, runId: delta.runId, applied: false, appliedAt: nowIso(),
                targetPlanIdentity: delta.targetPlanIdentity, beforePlanHash: request.planHash, afterPlanHash: null, backupFile: backupFileAbs, recoveryFile: recFile,
                reason: 'post-write verification failed; the original content was restored from the verified backup when possible (verify target against backup)',
            });
            atomicWriteFile(recFile, `${JSON.stringify(failed, null, 2)}\n`);
            return failed;
        }
        // 6) Mark approval consumed exactly once. If the authority store cannot
        // finalize this, roll the plan back so a failed approval never leaves a write.
        let consumedOk = false;
        try {
            const consumed = await authority.markConsumed(approval.approvalId, { consumedAt: nowIso(), resultPlanHash: request.previewHash, backupFile: backupFileAbs });
            consumedOk = consumed.status === 'consumed';
        }
        catch {
            consumedOk = false;
        }
        if (!consumedOk) {
            try {
                atomicWriteFile(targetPath, fs.readFileSync(backupFileAbs, 'utf8'));
            }
            catch {
                /* recovery record below documents the state */
            }
            const failed = sealApplyResult({
                schemaVersion: SCHEMA_VERSION, artifactType: 'ApplyResult', approvalId: approval.approvalId, runId: delta.runId, applied: false, appliedAt: nowIso(),
                targetPlanIdentity: delta.targetPlanIdentity, beforePlanHash: request.planHash, afterPlanHash: null, backupFile: backupFileAbs, recoveryFile: recFile,
                reason: 'authority could not mark the one-time approval consumed; the original plan was restored from the verified backup',
            });
            atomicWriteFile(recFile, `${JSON.stringify(failed, null, 2)}\n`);
            return failed;
        }
        const success = sealApplyResult({
            schemaVersion: SCHEMA_VERSION, artifactType: 'ApplyResult', approvalId: approval.approvalId, runId: delta.runId, applied: true, appliedAt: nowIso(),
            targetPlanIdentity: delta.targetPlanIdentity, beforePlanHash: request.planHash, afterPlanHash: request.previewHash, backupFile: backupFileAbs, recoveryFile: recFile,
        });
        atomicWriteFile(recFile, `${JSON.stringify(success, null, 2)}\n`);
        return success;
    }
    finally {
        release();
    }
}
/** Verification helper exposed to a human-facing inspect command. */
export function inspectApplyBundle(runDirInput, allowedRoot) {
    const bundle = loadAndVerifyApplyBundle(runDirInput, allowedRoot);
    return bundlesToInspect(bundle);
}
function bundlesToInspect(bundle) {
    return { ok: bundle.problems.length === 0, request: bundle.request?.approvalRequestId ? bundle.request : null, delta: bundle.delta?.deltaHash ? bundle.delta : null, problems: bundle.problems, diffText: bundle.diffText };
}
// Re-export schemas/types for embedders.
export { ApprovalRecordSchema, ApprovalDecisionSchema, ApplyResultSchema };
// Helper used by tests and embedders implementing an in-process trusted authority.
export const MemoryApprovalStore = {
    map: () => new Map(),
};
// Zod helper for host configs that want to validate a persisted approval.
export const ApprovalRecordJsonSchemaHint = z.object({}).passthrough().shape;
//# sourceMappingURL=index.js.map