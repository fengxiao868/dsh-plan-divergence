import path from 'node:path';
import { ContextSnapshotSchema, ConfirmContextOptionsSchema, PLACEHOLDER_HASH, } from '../contracts/context.js';
import { SCHEMA_VERSION } from '../contracts/primitives.js';
import { hashArtifact, hashText, sha256Hex } from '../shared/canonical.js';
import { newId, nowIso } from '../shared/ids.js';
import { ValidationError, ConflictError } from '../shared/errors.js';
/** Semantic hash of a context: canonical content excluding its own hash fields. */
export function computeContextHash(snapshot) {
    return hashArtifact({ ...snapshot, contextHash: undefined }, ['contextHash']);
}
export function resealContext(snapshot) {
    const withoutHashes = { ...snapshot, contextHash: PLACEHOLDER_HASH, artifactHash: PLACEHOLDER_HASH };
    const contextHash = computeContextHash(withoutHashes);
    const withContextHash = { ...withoutHashes, contextHash };
    const artifactHash = hashArtifact(withContextHash);
    return { ...withContextHash, artifactHash };
}
/**
 * Build a draft ContextSnapshot from a structured brief and the original plan.
 * Nothing is confirmed here: every fact and constraint starts as "proposed"
 * and the snapshot stays in draft status until confirmContext is called with a
 * human actor.
 */
export function createContextDraft(input) {
    const at = nowIso();
    const briefMarkdown = input.briefMarkdown ?? JSON.stringify(input.brief);
    const planText = input.planText;
    if (typeof planText !== 'string')
        throw new ValidationError('plan text must be a string', undefined, 'PLAN_TEXT_REQUIRED');
    const briefHash = sha256Hex(briefMarkdown);
    const planHash = hashText(planText);
    const briefSourceId = 'SRC-brief';
    const planSourceId = 'SRC-plan';
    const planPath = input.planFile ? path.resolve(input.planFile) : null;
    const targetPlanIdentity = input.targetPlanIdentity ?? (planPath ? `file:${planPath}` : `inline:${input.brief.name}`);
    const sourceRef = (sourceId, locator, allowed) => {
        if (!allowed.has(sourceId)) {
            throw new ValidationError(`sourceRef points to an unknown source: ${sourceId}`, { sourceId }, 'CONTEXT_UNKNOWN_SOURCE');
        }
        return { sourceId, locator };
    };
    const allowedSources = new Set([briefSourceId, planSourceId]);
    const seen = new Set();
    const facts = input.brief.facts.map((item, index) => {
        const factId = item.factId ?? `F${index + 1}`;
        if (seen.has(factId))
            throw new ValidationError(`duplicate factId: ${factId}`, undefined, 'CONTEXT_DUPLICATE_ID');
        seen.add(factId);
        return {
            factId,
            text: item.text.trim(),
            sourceRefs: item.sourceRefs && item.sourceRefs.length > 0
                ? item.sourceRefs.map((r) => sourceRef(r.sourceId ?? briefSourceId, r.locator ?? `facts:${factId}`, allowedSources))
                : [{ sourceId: briefSourceId, locator: `facts:${factId}` }],
            confirmationStatus: 'proposed',
        };
    });
    const hardConstraints = input.brief.hardConstraints.map((item, index) => {
        const constraintId = item.constraintId ?? `H${index + 1}`;
        if (seen.has(constraintId))
            throw new ValidationError(`duplicate constraintId: ${constraintId}`, undefined, 'CONTEXT_DUPLICATE_ID');
        seen.add(constraintId);
        return {
            constraintId, text: item.text.trim(), classification: 'hard',
            ...(item.rationale ? { rationale: item.rationale } : {}),
            sourceRefs: item.sourceRefs && item.sourceRefs.length > 0
                ? item.sourceRefs.map((r) => sourceRef(r.sourceId ?? briefSourceId, r.locator ?? `hardConstraints:${constraintId}`, allowedSources))
                : [{ sourceId: briefSourceId, locator: `hardConstraints:${constraintId}` }],
            confirmationStatus: 'proposed',
        };
    });
    const softConstraints = input.brief.softConstraints.map((item, index) => {
        const constraintId = item.constraintId ?? `S${index + 1}`;
        if (seen.has(constraintId))
            throw new ValidationError(`duplicate constraintId: ${constraintId}`, undefined, 'CONTEXT_DUPLICATE_ID');
        seen.add(constraintId);
        return {
            constraintId, text: item.text.trim(), classification: 'soft',
            ...(item.rationale ? { rationale: item.rationale } : {}),
            sourceRefs: item.sourceRefs && item.sourceRefs.length > 0
                ? item.sourceRefs.map((r) => sourceRef(r.sourceId ?? briefSourceId, r.locator ?? `softConstraints:${constraintId}`, allowedSources))
                : [{ sourceId: briefSourceId, locator: `softConstraints:${constraintId}` }],
            confirmationStatus: 'proposed',
        };
    });
    const assumptions = (input.brief.assumptions ?? []).map((item, index) => {
        const assumptionId = item.assumptionId ?? `A${index + 1}`;
        if (seen.has(assumptionId))
            throw new ValidationError(`duplicate assumptionId: ${assumptionId}`, undefined, 'CONTEXT_DUPLICATE_ID');
        seen.add(assumptionId);
        return { assumptionId, text: item.text.trim(), status: 'unverified', ...(item.validationAction ? { validationAction: item.validationAction } : {}) };
    });
    const unknowns = (input.brief.unknowns ?? []).map((item, index) => {
        const unknownId = item.unknownId ?? `U${index + 1}`;
        if (seen.has(unknownId))
            throw new ValidationError(`duplicate unknownId: ${unknownId}`, undefined, 'CONTEXT_DUPLICATE_ID');
        seen.add(unknownId);
        return { unknownId, text: item.text.trim(), ...(item.impact ? { impact: item.impact } : {}), ...(item.neededEvidence ? { neededEvidence: item.neededEvidence } : {}) };
    });
    const draft = {
        schemaVersion: SCHEMA_VERSION,
        artifactType: 'ContextSnapshot',
        artifactId: newId('ctx'),
        runId: input.runId,
        createdAt: at,
        status: 'draft',
        project: { name: input.brief.name, brief: input.brief.summary, nonGoals: input.brief.nonGoals ?? [] },
        plan: {
            targetPlanIdentity,
            planPath,
            planHash,
            basePlanFile: 'plan.base.md',
            originalPlanChars: planText.length,
        },
        facts,
        hardConstraints,
        softConstraints,
        assumptions,
        unknowns,
        sources: [
            { sourceId: briefSourceId, kind: 'brief', label: input.briefLabel ?? 'brief', locator: input.briefLabel ?? 'inline:brief', contentHash: briefHash, capturedAt: at, authorized: true },
            { sourceId: planSourceId, kind: 'plan', label: '当前计划', locator: planPath ?? 'inline:plan', contentHash: planHash, capturedAt: at, authorized: true },
        ],
        confirmation: null,
        contextHash: PLACEHOLDER_HASH,
        artifactHash: PLACEHOLDER_HASH,
    };
    const parsed = ContextSnapshotSchema.parse(draft);
    return { snapshot: resealContext(parsed), briefMarkdown };
}
/**
 * Confirm and freeze a draft. Only confirmed facts and constraints remain.
 * Rejected items are removed from the frozen baseline; any item still left
 * "proposed" blocks freezing (fail closed).
 */
export function confirmContext(snapshot, rawOptions) {
    const options = ConfirmContextOptionsSchema.parse(rawOptions);
    if (snapshot.status !== 'draft')
        throw new ConflictError('CONTEXT_ALREADY_FROZEN', 'context is already frozen; create a new snapshot instead of mutating this one');
    const verified = verifyContextSnapshot(snapshot);
    if (!verified.ok)
        throw new ValidationError('draft context failed integrity verification', verified.problems, 'CONTEXT_TAMPERED');
    const at = nowIso();
    const rejectFact = new Set(options.decisions?.rejectFactIds ?? []);
    const rejectConstraint = new Set(options.decisions?.rejectConstraintIds ?? []);
    const confirmFact = new Set(options.decisions?.confirmFactIds ?? []);
    const confirmHard = new Set(options.decisions?.confirmHardConstraintIds ?? []);
    const confirmSoft = new Set(options.decisions?.confirmSoftConstraintIds ?? []);
    const allFactIds = new Set(snapshot.facts.map((f) => f.factId));
    const allConstraintIds = new Set([...snapshot.hardConstraints, ...snapshot.softConstraints].map((c) => c.constraintId));
    for (const id of [...rejectFact, ...confirmFact])
        if (!allFactIds.has(id))
            throw new ValidationError(`confirm decisions reference unknown factId: ${id}`, undefined, 'CONTEXT_DECISION_UNKNOWN_ID');
    for (const id of [...rejectConstraint, ...confirmHard, ...confirmSoft])
        if (!allConstraintIds.has(id))
            throw new ValidationError(`confirm decisions reference unknown constraintId: ${id}`, undefined, 'CONTEXT_DECISION_UNKNOWN_ID');
    const facts = snapshot.facts
        .filter((f) => !rejectFact.has(f.factId))
        .map((f) => {
        const confirmed = options.approveAll || confirmFact.has(f.factId);
        return confirmed
            ? { ...f, confirmationStatus: 'confirmed', confirmedBy: options.confirmedBy, confirmedAt: at }
            : f;
    });
    const remaining = facts.filter((f) => f.confirmationStatus !== 'confirmed');
    if (remaining.length > 0) {
        throw new ValidationError(`cannot freeze: facts still awaiting human confirmation: ${remaining.map((f) => f.factId).join(', ')}`, { pending: remaining.map((f) => f.factId) }, 'CONTEXT_CONFIRMATION_INCOMPLETE');
    }
    const mapConstraint = (c, kind) => {
        const confirmed = options.approveAll || (kind === 'hard' ? confirmHard.has(c.constraintId) : confirmSoft.has(c.constraintId));
        return confirmed
            ? { ...c, confirmationStatus: 'confirmed', confirmedBy: options.confirmedBy, confirmedAt: at }
            : c;
    };
    const hardConstraints = snapshot.hardConstraints.filter((c) => !rejectConstraint.has(c.constraintId)).map((c) => mapConstraint(c, 'hard'));
    const softConstraints = snapshot.softConstraints.filter((c) => !rejectConstraint.has(c.constraintId)).map((c) => mapConstraint(c, 'soft'));
    const pendingConstraints = [...hardConstraints, ...softConstraints].filter((c) => c.confirmationStatus !== 'confirmed').map((c) => c.constraintId);
    if (pendingConstraints.length > 0) {
        throw new ValidationError(`cannot freeze: constraints still awaiting human confirmation: ${pendingConstraints.join(', ')}`, { pending: pendingConstraints }, 'CONTEXT_CONFIRMATION_INCOMPLETE');
    }
    const next = {
        ...snapshot,
        status: 'frozen',
        facts,
        hardConstraints,
        softConstraints,
        confirmation: {
            confirmedBy: options.confirmedBy,
            confirmedAt: at,
            channel: options.channel,
            statement: options.statement?.trim() || '本人已逐项检查事实、硬约束、软约束、假设与未知项，并确认以此为本次规划发散的冻结基线。',
        },
        contextHash: PLACEHOLDER_HASH,
        artifactHash: PLACEHOLDER_HASH,
    };
    return resealContext(ContextSnapshotSchema.parse(next));
}
/** Recompute hashes and business invariants without mutating the snapshot. */
export function verifyContextSnapshot(input) {
    const parsed = ContextSnapshotSchema.safeParse(input);
    if (!parsed.success)
        return { ok: false, problems: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || 'root'}: ${i.message}`) };
    const snapshot = parsed.data;
    const problems = [];
    const expectedContextHash = computeContextHash(snapshot);
    if (expectedContextHash !== snapshot.contextHash)
        problems.push('contextHash does not match canonical content');
    const expectedArtifactHash = hashArtifact({ ...snapshot, contextHash: expectedContextHash });
    if (expectedArtifactHash !== snapshot.artifactHash)
        problems.push('artifactHash does not match canonical content');
    const sourceIds = new Set(snapshot.sources.map((s) => s.sourceId));
    const ids = new Set();
    const checkUnique = (id) => {
        if (ids.has(id))
            problems.push(`duplicate identifier: ${id}`);
        ids.add(id);
    };
    for (const fact of snapshot.facts) {
        checkUnique(fact.factId);
        for (const ref of fact.sourceRefs)
            if (!sourceIds.has(ref.sourceId))
                problems.push(`fact ${fact.factId} references unknown source ${ref.sourceId}`);
    }
    const allConstraints = [...snapshot.hardConstraints, ...snapshot.softConstraints];
    for (const c of allConstraints) {
        checkUnique(c.constraintId);
        for (const ref of c.sourceRefs ?? [])
            if (!sourceIds.has(ref.sourceId))
                problems.push(`constraint ${c.constraintId} references unknown source ${ref.sourceId}`);
    }
    for (const a of snapshot.assumptions)
        checkUnique(a.assumptionId);
    for (const u of snapshot.unknowns)
        checkUnique(u.unknownId);
    for (const c of snapshot.hardConstraints)
        if (c.classification !== 'hard')
            problems.push(`constraint ${c.constraintId} in hardConstraints is not classified hard`);
    for (const c of snapshot.softConstraints)
        if (c.classification !== 'soft')
            problems.push(`constraint ${c.constraintId} in softConstraints is not classified soft`);
    const planSource = snapshot.sources.find((s) => s.kind === 'plan');
    if (!planSource)
        problems.push('context has no plan source');
    else if (planSource.contentHash !== snapshot.plan.planHash)
        problems.push('planHash does not match the recorded plan source hash');
    if (snapshot.status === 'frozen') {
        if (!snapshot.confirmation)
            problems.push('frozen context has no human confirmation record');
        const actor = snapshot.confirmation?.confirmedBy;
        for (const fact of snapshot.facts)
            if (fact.confirmationStatus !== 'confirmed' || fact.confirmedBy !== actor)
                problems.push(`fact ${fact.factId} is not properly confirmed`);
        for (const c of allConstraints)
            if (c.confirmationStatus !== 'confirmed' || c.confirmedBy !== actor)
                problems.push(`constraint ${c.constraintId} is not properly confirmed`);
    }
    return { ok: problems.length === 0, problems };
}
/** Throws unless the snapshot is frozen, verified and free of unconfirmed facts/constraints. */
export function assertContextUsable(input) {
    const snapshot = ContextSnapshotSchema.parse(input);
    const verification = verifyContextSnapshot(snapshot);
    if (!verification.ok)
        throw new ValidationError('context snapshot failed integrity/contract verification', verification.problems, 'CONTEXT_INVALID');
    if (snapshot.status !== 'frozen')
        throw new ConflictError('CONTEXT_NOT_CONFIRMED', 'context must be confirmed by a human and frozen before divergence or review');
    return snapshot;
}
/** Recompute hashes after plan text verification; throws if the recorded plan hash mismatches. */
export function assertPlanMatchesSnapshot(snapshot, planText) {
    const actual = hashText(planText);
    if (actual !== snapshot.plan.planHash) {
        throw new ConflictError('PLAN_CHANGED', 'the current plan text no longer matches the frozen planHash; create a new context snapshot');
    }
}
const PLAN_EXCERPT_LIMIT = 8000;
/** Clean, model-facing view of the frozen context. Only frozen snapshots are accepted. */
export function buildPromptContext(snapshot, planText) {
    const excerpt = planText.length > PLAN_EXCERPT_LIMIT
        ? `${planText.slice(0, PLAN_EXCERPT_LIMIT)}\n\n[计划节选：原文 ${planText.length} 字符，仅前 ${PLAN_EXCERPT_LIMIT} 字符]`
        : planText;
    return {
        project: { name: snapshot.project.name, brief: snapshot.project.brief, nonGoals: snapshot.project.nonGoals },
        planExcerpt: excerpt,
        facts: snapshot.facts.map((f) => ({ factId: f.factId, text: f.text })),
        hardConstraints: snapshot.hardConstraints.map((c) => ({ constraintId: c.constraintId, text: c.text })),
        softConstraints: snapshot.softConstraints.map((c) => ({ constraintId: c.constraintId, text: c.text })),
        assumptions: snapshot.assumptions.map((a) => ({ assumptionId: a.assumptionId, text: a.text, status: a.status })),
        unknowns: snapshot.unknowns.map((u) => ({ unknownId: u.unknownId, text: u.text })),
        sources: snapshot.sources.map((s) => ({ sourceId: s.sourceId, kind: s.kind, label: s.label })),
    };
}
//# sourceMappingURL=service.js.map