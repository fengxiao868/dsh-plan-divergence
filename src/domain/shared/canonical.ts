import { createHash } from 'node:crypto'

/**
 * Versioned canonical serialization: object keys sorted by UTF-16 code units,
 * no insignificant whitespace, JSON primitives only. The algorithm version is
 * part of every hash domain separator so a future change cannot silently
 * collide with existing hashes.
 */
export const CANONICAL_ALGORITHM = 'pd-canon/v1'

export type JsonPrimitive = string | number | boolean | null
export type JsonLike = JsonPrimitive | JsonLike[] | { [key: string]: JsonLike | undefined }

function normalize(value: unknown, seen: Set<object>): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('canonical JSON cannot encode a non-finite number')
    return Object.is(value, -0) ? 0 : value
  }
  if (typeof value === 'bigint') throw new TypeError('canonical JSON cannot encode bigint')
  if (typeof value === 'undefined' || typeof value === 'function' || typeof value === 'symbol') return undefined
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) {
    if (seen.has(value)) throw new TypeError('canonical JSON cannot encode a cycle')
    seen.add(value)
    const out = value.map((item) => {
      const n = normalize(item, seen)
      return n === undefined ? null : n
    })
    seen.delete(value)
    return out
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>
    if (seen.has(obj)) throw new TypeError('canonical JSON cannot encode a cycle')
    seen.add(obj)
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(obj).sort()) {
      const n = normalize(obj[key], seen)
      if (n !== undefined) out[key] = n
    }
    seen.delete(obj)
    return out
  }
  return undefined
}

/** Canonical JSON string of any JSON-compatible value. */
export function canonicalize(value: unknown): string {
  return JSON.stringify(normalize(value, new Set<object>()))
}

export function sha256Hex(input: string | Uint8Array): string {
  return createHash('sha256').update(input).digest('hex')
}

/**
 * Content hash of a structured artifact: SHA-256 over a domain-separated
 * canonical serialization excluding the integrity field itself, creation
 * timestamps (non-semantic metadata) and any caller-declared derived fields.
 */
export function hashArtifact(artifact: Record<string, unknown>, exclude: readonly string[] = []): string {
  const excluded = new Set(['artifactHash', 'createdAt', ...exclude])
  const copy: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(artifact)) {
    if (!excluded.has(key)) copy[key] = value
  }
  return sha256Hex(`${CANONICAL_ALGORITHM}\n${canonicalize(copy)}`)
}

export function hashText(text: string): string {
  return sha256Hex(text)
}

/** Compare two strings in constant time where lengths allow (used for approval nonces). */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
