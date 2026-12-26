import { ValidationError } from '../domain/shared/errors.js';
export const DEFAULT_RESOURCE_LIMITS = Object.freeze({
    maxBriefBytes: 1024 * 1024,
    maxPlanBytes: 5 * 1024 * 1024,
    maxArtifactBytes: 8 * 1024 * 1024,
    maxTextArtifactBytes: 16 * 1024 * 1024,
    maxFeedbackRecordBytes: 256 * 1024,
    maxExportBytes: 32 * 1024 * 1024,
});
export const RESOURCE_LIMIT_ENV = Object.freeze({
    maxBriefBytes: 'PLAN_DIVERGENCE_MAX_BRIEF_BYTES',
    maxPlanBytes: 'PLAN_DIVERGENCE_MAX_PLAN_BYTES',
    maxArtifactBytes: 'PLAN_DIVERGENCE_MAX_ARTIFACT_BYTES',
    maxTextArtifactBytes: 'PLAN_DIVERGENCE_MAX_TEXT_ARTIFACT_BYTES',
    maxFeedbackRecordBytes: 'PLAN_DIVERGENCE_MAX_FEEDBACK_RECORD_BYTES',
    maxExportBytes: 'PLAN_DIVERGENCE_MAX_EXPORT_BYTES',
});
function parseLimit(raw, name, source) {
    const value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        throw new ValidationError(`invalid resource limit ${name} from ${source}: expected a positive integer number of bytes`, { name, source }, 'LIMIT_CONFIG_INVALID');
    }
    return value;
}
/** Resolve limits from defaults, then environment (if present), then explicit overrides. */
export function resolveResourceLimits(overrides = {}, env = process.env) {
    const out = { ...DEFAULT_RESOURCE_LIMITS };
    for (const key of Object.keys(DEFAULT_RESOURCE_LIMITS)) {
        const envName = RESOURCE_LIMIT_ENV[key];
        const rawEnv = env[envName];
        if (rawEnv !== undefined && rawEnv !== '')
            out[key] = parseLimit(rawEnv, key, `environment ${envName}`);
        if (overrides[key] !== undefined)
            out[key] = parseLimit(overrides[key], key, 'caller options');
    }
    return out;
}
export function byteLengthOf(text) {
    return Buffer.byteLength(text, 'utf8');
}
export function assertTextWithinLimit(text, label, limit, code = 'INPUT_TOO_LARGE') {
    const bytes = byteLengthOf(text);
    if (bytes > limit) {
        throw new ValidationError(`${label} exceeds the configured size limit (${bytes} > ${limit} bytes)`, { label, bytes, limit }, code);
    }
}
export function assertJsonWithinLimit(value, label, limit, code = 'ARTIFACT_TOO_LARGE') {
    assertTextWithinLimit(JSON.stringify(value, null, 2) + '\n', label, limit, code);
}
//# sourceMappingURL=limits.js.map