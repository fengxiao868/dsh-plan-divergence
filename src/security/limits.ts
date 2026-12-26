import { ValidationError } from '../domain/shared/errors.js'

/**
 * Configurable resource limits for local inputs, artifacts, feedback records
 * and diagnostics exports (NFR-09). Limits are byte sizes (UTF-8) and can be
 * overridden per call (programmatic/SDK) or through the listed environment
 * variables for CLI/plugin deployments. Invalid values fail closed.
 */
export interface ResourceLimits {
  maxBriefBytes: number
  maxPlanBytes: number
  maxArtifactBytes: number
  maxTextArtifactBytes: number
  maxFeedbackRecordBytes: number
  maxExportBytes: number
}

export const DEFAULT_RESOURCE_LIMITS: Readonly<ResourceLimits> = Object.freeze({
  maxBriefBytes: 1024 * 1024,
  maxPlanBytes: 5 * 1024 * 1024,
  maxArtifactBytes: 8 * 1024 * 1024,
  maxTextArtifactBytes: 16 * 1024 * 1024,
  maxFeedbackRecordBytes: 256 * 1024,
  maxExportBytes: 32 * 1024 * 1024,
})

export const RESOURCE_LIMIT_ENV: Readonly<Record<keyof ResourceLimits, string>> = Object.freeze({
  maxBriefBytes: 'PLAN_DIVERGENCE_MAX_BRIEF_BYTES',
  maxPlanBytes: 'PLAN_DIVERGENCE_MAX_PLAN_BYTES',
  maxArtifactBytes: 'PLAN_DIVERGENCE_MAX_ARTIFACT_BYTES',
  maxTextArtifactBytes: 'PLAN_DIVERGENCE_MAX_TEXT_ARTIFACT_BYTES',
  maxFeedbackRecordBytes: 'PLAN_DIVERGENCE_MAX_FEEDBACK_RECORD_BYTES',
  maxExportBytes: 'PLAN_DIVERGENCE_MAX_EXPORT_BYTES',
})

function parseLimit(raw: unknown, name: string, source: string): number {
  const value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new ValidationError(`invalid resource limit ${name} from ${source}: expected a positive integer number of bytes`, { name, source }, 'LIMIT_CONFIG_INVALID')
  }
  return value
}

/** Resolve limits from defaults, then environment (if present), then explicit overrides. */
export function resolveResourceLimits(overrides: Partial<ResourceLimits> = {}, env: NodeJS.ProcessEnv = process.env): ResourceLimits {
  const out = { ...DEFAULT_RESOURCE_LIMITS } as ResourceLimits
  for (const key of Object.keys(DEFAULT_RESOURCE_LIMITS) as Array<keyof ResourceLimits>) {
    const envName = RESOURCE_LIMIT_ENV[key]
    const rawEnv = env[envName]
    if (rawEnv !== undefined && rawEnv !== '') out[key] = parseLimit(rawEnv, key, `environment ${envName}`)
    if (overrides[key] !== undefined) out[key] = parseLimit(overrides[key], key, 'caller options')
  }
  return out
}

export function byteLengthOf(text: string): number {
  return Buffer.byteLength(text, 'utf8')
}

export function assertTextWithinLimit(text: string, label: string, limit: number, code = 'INPUT_TOO_LARGE'): void {
  const bytes = byteLengthOf(text)
  if (bytes > limit) {
    throw new ValidationError(`${label} exceeds the configured size limit (${bytes} > ${limit} bytes)`, { label, bytes, limit }, code)
  }
}

export function assertJsonWithinLimit(value: unknown, label: string, limit: number, code = 'ARTIFACT_TOO_LARGE'): void {
  assertTextWithinLimit(JSON.stringify(value, null, 2) + '\n', label, limit, code)
}
