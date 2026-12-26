import { ValidationError } from '../domain/shared/errors.js'

/**
 * Best-effort secret detection used before remote transmission, artifact
 * persistence and logging. This lowers risk; it does not prove the absence of
 * sensitive data and is documented as such.
 */

export interface SecretFinding {
  kind: string
  line: number
}

const PATTERNS: Array<{ kind: string; re: RegExp }> = [
  { kind: 'pem-private-key', re: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/g },
  { kind: 'openai-style-key', re: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{16,}\b/g },
  { kind: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g },
  { kind: 'github-token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g },
  { kind: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { kind: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { kind: 'slack-token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { kind: 'bearer-token', re: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/g },
  { kind: 'env-secret-assignment', re: /\b(?:API_KEY|APIKEY|SECRET|SECRET_KEY|ACCESS_TOKEN|AUTH_TOKEN|PASSWORD)\s*=\s*["']?[^\s"']{8,}/gi },
]

const REDACTIONS: Array<{ kind: string; re: RegExp }> = [
  { kind: 'private-key', re: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----[\s\S]*?-----END (?:[A-Z ]+ )?PRIVATE KEY-----/g },
  { kind: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g },
  { kind: 'openai-style-key', re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}\b/g },
  { kind: 'github-token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g },
  { kind: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { kind: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { kind: 'slack-token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { kind: 'bearer-token', re: /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/g },
  { kind: 'credential-assignment', re: /\b((?:API_KEY|APIKEY|SECRET|SECRET_KEY|ACCESS_TOKEN|AUTH_TOKEN|PASSWORD)\s*=\s*)["']?[^\s"']{8,}/gi },
]

export function scanForSecrets(text: string): SecretFinding[] {
  const findings: SecretFinding[] = []
  const lines = text.split(/\r?\n/)
  for (const { kind, re } of PATTERNS) {
    const matcher = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`)
    lines.forEach((line, index) => {
      matcher.lastIndex = 0
      if (matcher.test(line)) findings.push({ kind, line: index + 1 })
    })
  }
  return findings
}

/** Throw without echoing the matched secret. */
export function assertNoSecrets(text: string, label: string): void {
  const findings = scanForSecrets(text)
  if (findings.length > 0) {
    const kinds = [...new Set(findings.map((f) => f.kind))].join(', ')
    const lines = [...new Set(findings.map((f) => f.line))].slice(0, 10).join(', ')
    throw new ValidationError(`${label} appears to contain credentials (${kinds}); remove or redact them before continuing`, { label, kinds, lines }, 'SECRET_DETECTED')
  }
}

export function redactText(text: string): string {
  let out = text
  for (const { kind, re } of REDACTIONS) {
    out = out.replace(re, (match, prefix: string | undefined) => {
      if (kind === 'credential-assignment' && typeof prefix === 'string') return `${prefix}[REDACTED:${kind}]`
      return `[REDACTED:${kind}]`
    })
  }
  return out
}

const SENSITIVE_KEY_RE = /^(authorization|api[-_]?key|secret|password|passwd|token|access[-_]?token|refresh[-_]?token|cookie|set-cookie|x-api-key)$/i

export function redactDeep(value: unknown, depth = 0): unknown {
  if (depth > 12) return '[TRUNCATED_DEPTH]'
  if (typeof value === 'string') return redactText(value)
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, depth + 1))
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(key)) out[key] = '[REDACTED]'
    else out[key] = redactDeep(item, depth + 1)
  }
  return out
}

/**
 * Read a credential from the environment. Values are never logged, persisted
 * or included in errors; only the variable name is reported by diagnostics.
 */
export function resolveEnvCredential(env: NodeJS.ProcessEnv, names: readonly string[]): { value: string | null; source: string | null } {
  for (const name of names) {
    const raw = env[name]
    if (typeof raw === 'string' && raw.trim().length > 0) return { value: raw.trim(), source: name }
  }
  return { value: null, source: null }
}
