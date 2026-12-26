import fs from 'node:fs'
import { hashArtifact, canonicalize, sha256Hex } from '../domain/shared/canonical.js'
import { nowIso } from '../domain/shared/ids.js'
import { redactDeep } from '../security/secrets.js'
import { atomicWriteJson, ensureDir } from '../security/paths.js'

export interface AuditEntry {
  seq: number
  at: string
  runId: string
  type: string
  data: unknown
  prevHash: string
  entryHash: string
}

export const AUDIT_GENESIS_HASH = '0'.repeat(64)

function entryHash(entry: Omit<AuditEntry, 'entryHash'>): string {
  return sha256Hex(`pd-audit/v1\n${canonicalize(entry)}`)
}

export function computeAuditEntryHash(entry: Omit<AuditEntry, 'entryHash'>): string {
  return entryHash(entry)
}

/**
 * Append-only hash-chained JSONL event log for one run. Each entry binds the
 * previous entry hash. This detects edits/reordering/truncation relative to a
 * trusted checkpoint, but is not tamper-proof storage against a same-privilege
 * attacker, and is never described as such.
 */
export class AuditLog {
  readonly file: string
  readonly runId: string
  private seq = 0
  private headHash = AUDIT_GENESIS_HASH

  constructor(file: string, runId: string) {
    this.file = file
    this.runId = runId
    if (fs.existsSync(file)) {
      const entries = readAuditLog(file)
      const last = entries[entries.length - 1]
      if (last) {
        this.seq = last.seq
        this.headHash = last.entryHash
      }
    }
  }

  append(type: string, data: unknown): AuditEntry {
    ensureDir(requireDirname(this.file))
    const at = nowIso()
    const base: Omit<AuditEntry, 'entryHash'> = {
      seq: this.seq + 1,
      at,
      runId: this.runId,
      type,
      data: redactDeep(data) as unknown,
      prevHash: this.headHash,
    }
    const entry: AuditEntry = { ...base, entryHash: entryHash(base) }
    fs.appendFileSync(this.file, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 })
    this.seq = entry.seq
    this.headHash = entry.entryHash
    return entry
  }

  get head(): { seq: number; hash: string } {
    return { seq: this.seq, hash: this.headHash }
  }
}

function requireDirname(file: string): string {
  // Local import avoidance: node:path dirname
  return file.replace(/[\\/][^\\/]+$/, '') || '.'
}

export function readAuditLog(file: string): AuditEntry[] {
  if (!fs.existsSync(file)) return []
  const text = fs.readFileSync(file, 'utf8')
  const entries: AuditEntry[] = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] as string
    if (line.trim() === '') continue
    try {
      entries.push(JSON.parse(line) as AuditEntry)
    } catch {
      // Keep a marker entry so verification reports the corruption instead of hiding it.
      entries.push({ seq: -1, at: '', runId: '', type: '__corrupt_line__', data: { line: i + 1 }, prevHash: '', entryHash: '' })
    }
  }
  return entries
}

export interface AuditVerification {
  ok: boolean
  entries: number
  headHash: string | null
  problems: string[]
}

export function verifyAuditLog(file: string, expectedCheckpoint?: { seq: number; headHash: string }): AuditVerification {
  const entries = readAuditLog(file)
  const problems: string[] = []
  let prevHash = AUDIT_GENESIS_HASH
  let expectedSeq = 1
  let lastGood: AuditEntry | null = null
  for (const entry of entries) {
    if (entry.seq === -1) {
      problems.push(`corrupt JSON line ${(entry.data as { line?: number } | undefined)?.line ?? '?'}`)
      break
    }
    if (entry.seq !== expectedSeq) problems.push(`sequence gap/duplicate: expected ${expectedSeq}, found ${entry.seq}`)
    if (entry.prevHash !== prevHash) problems.push(`broken hash chain at seq ${entry.seq}`)
    const { entryHash: stored, ...base } = entry
    if (entryHash(base) !== stored) problems.push(`entry content modified at seq ${entry.seq}`)
    prevHash = stored
    expectedSeq = entry.seq + 1
    lastGood = entry
  }
  const headHash = lastGood ? lastGood.entryHash : null
  if (expectedCheckpoint) {
    if ((lastGood?.seq ?? 0) < expectedCheckpoint.seq) problems.push('log is shorter than its trusted checkpoint (truncation or rollback)')
    else {
      const anchor = entries.find((e) => e.seq === expectedCheckpoint.seq)
      if (!anchor || anchor.entryHash !== expectedCheckpoint.headHash) problems.push('log diverges from its trusted checkpoint')
    }
  }
  return { ok: problems.length === 0, entries: entries.filter((e) => e.seq !== -1).length, headHash, problems }
}

/** Write a checkpoint outside the append-only log so truncation can be detected later. */
export function writeAuditCheckpoint(checkpointFile: string, log: AuditLog): { seq: number; headHash: string; createdAt: string } {
  const checkpoint = { seq: log.head.seq, headHash: log.head.hash, createdAt: nowIso() }
  atomicWriteJson(checkpointFile, checkpoint)
  return checkpoint
}

export function readAuditCheckpoint(file: string): { seq: number; headHash: string; createdAt?: string } | null {
  if (!fs.existsSync(file)) return null
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as { seq?: number; headHash?: string; createdAt?: string }
    if (typeof parsed.seq !== 'number' || typeof parsed.headHash !== 'string') return null
    return { seq: parsed.seq, headHash: parsed.headHash, createdAt: parsed.createdAt }
  } catch {
    return null
  }
}

export { hashArtifact }
