import fs from 'node:fs'
import path from 'node:path'
import { hostname } from 'node:os'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  BudgetPolicySchema,
  BudgetTotalsSchema,
  emptyBudgetTotals,
  defaultBudgetPolicy,
  type BudgetPolicy,
  type BudgetTotals,
} from '../domain/contracts/budget.js'
import { HashSchema, IsoDateSchema, NonEmptyString, SCHEMA_VERSION, SchemaVersionSchema } from '../domain/contracts/primitives.js'
import { newRunId, nowIso } from '../domain/shared/ids.js'
import { hashArtifact } from '../domain/shared/canonical.js'
import { ConflictError, NotFoundError, StorageError, ValidationError } from '../domain/shared/errors.js'
import { assertNoSecrets } from '../security/secrets.js'
import { atomicWriteFile, atomicWriteJson, ensureDir, readJsonFile, resolveInsideRoot } from '../security/paths.js'
import { assertTextWithinLimit, resolveResourceLimits } from '../security/limits.js'

export const STAGE_NAMES = ['context', 'confirm', 'explore', 'normalize', 'review', 'select', 'merge', 'feedback'] as const
export type StageName = (typeof STAGE_NAMES)[number]

export const StageStateSchema = z.object({
  status: z.enum(['pending', 'running', 'completed', 'incomplete', 'failed', 'blocked', 'skipped']),
  updatedAt: IsoDateSchema,
  detail: z.string().optional(),
})
export type StageState = z.infer<typeof StageStateSchema>

export const ArtifactIndexEntrySchema = z.object({
  key: NonEmptyString,
  file: NonEmptyString,
  artifactType: NonEmptyString,
  artifactHash: HashSchema,
  version: z.number().int().positive().optional(),
  updatedAt: IsoDateSchema,
})
export type ArtifactIndexEntry = z.infer<typeof ArtifactIndexEntrySchema>

export const RunManifestSchema = z.object({
  schemaVersion: SchemaVersionSchema,
  artifactType: z.literal('RunManifest'),
  manifestVersion: z.number().int().positive(),
  runId: NonEmptyString,
  name: NonEmptyString,
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
  status: z.enum(['initialized', 'awaiting_context_confirmation', 'in_progress', 'explored', 'reviewed', 'delta_ready', 'blocked', 'incomplete', 'failed']),
  targetPlanIdentity: NonEmptyString.nullable(),
  planPath: z.string().nullable(),
  planHash: HashSchema.nullable(),
  contextHash: HashSchema.nullable(),
  contextStatus: z.enum(['missing', 'draft', 'frozen', 'stale']),
  candidateSetHash: HashSchema.nullable(),
  candidateSetStatus: z.enum(['missing', 'complete', 'incomplete']),
  reviewSetHash: HashSchema.nullable(),
  reviewStatus: z.enum(['missing', 'complete', 'partial']),
  reviewVersion: z.number().int().nonnegative(),
  selectionHash: HashSchema.nullable(),
  selectionVersion: z.number().int().nonnegative(),
  feedbackCount: z.number().int().nonnegative(),
  feedbackHash: HashSchema.nullable(),
  deltaHash: HashSchema.nullable(),
  previewHash: HashSchema.nullable(),
  deltaStatus: z.enum(['missing', 'ready', 'blocked']),
  approvalRequestId: z.string().nullable(),
  provider: z.object({
    name: NonEmptyString,
    model: NonEmptyString,
    realCallsAuthorized: z.boolean(),
  }).nullable(),
  budget: z.object({
    policy: BudgetPolicySchema,
    totals: BudgetTotalsSchema,
  }),
  stages: z.record(z.string(), StageStateSchema),
  artifacts: z.array(ArtifactIndexEntrySchema),
  audit: z.object({
    checkpointSeq: z.number().int().nonnegative(),
    headHash: z.string().nullable(),
  }),
})
export type RunManifest = z.infer<typeof RunManifestSchema>

export const MANIFEST_FILE = 'manifest.json'

export interface InitRunOptions {
  runsRoot: string
  /** Directory name below runsRoot (defaults to runId) or absolute path inside runsRoot. */
  runDirName?: string
  runId?: string
  name?: string
  budgetPolicy?: BudgetPolicy
}

export function initRun(options: InitRunOptions): { runDir: string; manifest: RunManifest } {
  const runsRoot = path.resolve(options.runsRoot)
  ensureDir(runsRoot)
  const runId = options.runId ?? newRunId()
  const runDir = resolveInsideRoot(runsRoot, options.runDirName ?? runId, { label: 'run directory' })
  if (fs.existsSync(path.join(runDir, MANIFEST_FILE))) {
    throw new ConflictError('RUN_EXISTS', `run already exists: ${path.basename(runDir)}`)
  }
  ensureDir(runDir)
  const at = nowIso()
  const stages: Record<string, StageState> = {}
  for (const stage of STAGE_NAMES) stages[stage] = { status: 'pending', updatedAt: at }
  const manifest: RunManifest = {
    schemaVersion: SCHEMA_VERSION,
    artifactType: 'RunManifest',
    manifestVersion: 1,
    runId,
    name: options.name ?? path.basename(runDir),
    createdAt: at,
    updatedAt: at,
    status: 'initialized',
    targetPlanIdentity: null,
    planPath: null,
    planHash: null,
    contextHash: null,
    contextStatus: 'missing',
    candidateSetHash: null,
    candidateSetStatus: 'missing',
    reviewSetHash: null,
    reviewStatus: 'missing',
    reviewVersion: 0,
    selectionHash: null,
    selectionVersion: 0,
    feedbackCount: 0,
    feedbackHash: null,
    deltaHash: null,
    previewHash: null,
    deltaStatus: 'missing',
    approvalRequestId: null,
    provider: null,
    budget: { policy: options.budgetPolicy ?? defaultBudgetPolicy(), totals: emptyBudgetTotals() },
    stages,
    artifacts: [],
    audit: { checkpointSeq: 0, headHash: null },
  }
  saveManifest(runDir, manifest, { touch: false })
  return { runDir, manifest }
}

export function openRun(runDir: string, options: { runsRoot?: string } = {}): { runDir: string; manifest: RunManifest } {
  let dir: string
  if (options.runsRoot) {
    const root = path.resolve(options.runsRoot)
    ensureDir(root)
    try {
      dir = resolveInsideRoot(root, runDir, { label: 'run directory', createRoot: false })
    } catch (error) {
      throw new ValidationError(`invalid run directory: ${(error as Error).message}`, undefined, 'RUN_DIR_INVALID')
    }
  } else {
    dir = path.resolve(runDir)
  }
  const file = path.join(dir, MANIFEST_FILE)
  if (!fs.existsSync(file)) throw new NotFoundError(`run not found: ${path.basename(dir)} (no manifest.json)`)
  let raw: unknown
  try {
    raw = readJsonFile<unknown>(file)
  } catch {
    throw new StorageError('MANIFEST_CORRUPT', `manifest.json in ${path.basename(dir)} is corrupt`)
  }
  const parsed = RunManifestSchema.safeParse(raw)
  if (!parsed.success) {
    throw new StorageError('MANIFEST_INVALID', `manifest.json in ${path.basename(dir)} does not match the contract`, parsed.error.issues.slice(0, 5))
  }
  return { runDir: dir, manifest: parsed.data }
}

export function saveManifest(runDir: string, manifest: RunManifest, options: { touch?: boolean } = {}): RunManifest {
  const next: RunManifest = {
    ...manifest,
    manifestVersion: manifest.manifestVersion + (options.touch === false ? 0 : 1),
    updatedAt: nowIso(),
  }
  // Re-validate to ensure callers cannot persist a malformed manifest.
  const parsed = RunManifestSchema.parse(next)
  atomicWriteJson(path.join(runDir, MANIFEST_FILE), parsed)
  return parsed
}

export function setStage(manifest: RunManifest, stage: StageName, status: StageState['status'], detail?: string): void {
  manifest.stages[stage] = { status, updatedAt: nowIso(), ...(detail === undefined ? {} : { detail }) }
}

export interface WriteArtifactOptions {
  key: string
  file: string
  artifactType: string
  artifact: unknown
  artifactHash: string
  version?: number
  /** Keep the previous latest content under history/<key>.v<prevVersion>.json. */
  keepHistory?: boolean
}

/**
 * Persist one JSON artifact atomically and index it in the manifest. Artifact
 * content is scanned for credentials before it touches disk.
 */
export function writeArtifact(runDir: string, manifest: RunManifest, options: WriteArtifactOptions): RunManifest {
  const target = resolveInsideRoot(runDir, options.file, { label: 'artifact path', createRoot: false })
  const serialized = `${JSON.stringify(options.artifact, null, 2)}\n`
  assertTextWithinLimit(serialized, `artifact ${options.file}`, resolveResourceLimits().maxArtifactBytes, 'ARTIFACT_TOO_LARGE')
  assertNoSecrets(serialized, `artifact ${options.file}`)
  const previous = manifest.artifacts.find((a) => a.key === options.key)
  if (options.keepHistory && previous && fs.existsSync(path.join(runDir, previous.file))) {
    const historyFile = path.join(runDir, 'history', `${options.key}.v${previous.version ?? 1}.json`)
    ensureDir(path.dirname(historyFile))
    atomicWriteFile(historyFile, fs.readFileSync(path.join(runDir, previous.file)))
  }
  atomicWriteFile(target, serialized)
  const at = nowIso()
  const entry: ArtifactIndexEntry = {
    key: options.key,
    file: options.file,
    artifactType: options.artifactType,
    artifactHash: options.artifactHash,
    ...(options.version === undefined ? {} : { version: options.version }),
    updatedAt: at,
  }
  const index = manifest.artifacts.findIndex((a) => a.key === options.key)
  if (index >= 0) manifest.artifacts[index] = entry
  else manifest.artifacts.push(entry)
  return manifest
}

export function writeTextArtifact(runDir: string, manifest: RunManifest, key: string, file: string, content: string, artifactType: string): RunManifest {
  const target = resolveInsideRoot(runDir, file, { label: 'artifact path', createRoot: false })
  assertTextWithinLimit(content, `artifact ${file}`, resolveResourceLimits().maxTextArtifactBytes, 'ARTIFACT_TOO_LARGE')
  assertNoSecrets(content, `artifact ${file}`)
  atomicWriteFile(target, content)
  const entry: ArtifactIndexEntry = {
    key,
    file,
    artifactType,
    artifactHash: hashArtifact({ content }),
    updatedAt: nowIso(),
  }
  const index = manifest.artifacts.findIndex((a) => a.key === key)
  if (index >= 0) manifest.artifacts[index] = entry
  else manifest.artifacts.push(entry)
  return manifest
}

export function readRunArtifact<T>(runDir: string, file: string): T {
  const target = resolveInsideRoot(runDir, file, { label: 'artifact path', createRoot: false })
  let size = 0
  try { size = fs.statSync(target).size } catch { /* let readJsonFile surface the missing-file error */ }
  if (size > resolveResourceLimits().maxArtifactBytes) {
    throw new ValidationError(`artifact ${file} exceeds the configured artifact size limit (${size} > ${resolveResourceLimits().maxArtifactBytes} bytes)`, { file, bytes: size, limit: resolveResourceLimits().maxArtifactBytes }, 'ARTIFACT_TOO_LARGE')
  }
  return readJsonFile<T>(target)
}

const LOCK_NAME = '.lock'
const STALE_LOCK_MS = 15 * 60 * 1000
const HEARTBEAT_MS = 30 * 1000
const HOST = hostname()

interface RunLockOwner {
  pid: number
  hostname: string
  token: string
  acquiredAt: string
  heartbeatAt: string
}

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/**
 * Exclusive per-run mutation lock with heartbeat renewal. A lock is only
 * reclaimed after STALE_LOCK_MS without a heartbeat, and never while its
 * recorded process is still alive on this host. The periodic renewal is
 * unref'd so it does not keep a Node process alive.
 */
export function acquireRunLock(runDir: string, options: { staleMs?: number; heartbeatMs?: number } = {}): () => void {
  const lockFile = path.join(runDir, LOCK_NAME)
  ensureDir(runDir)
  const staleMs = Math.max(50, options.staleMs ?? STALE_LOCK_MS)
  const heartbeatMs = Math.max(10, Math.min(options.heartbeatMs ?? HEARTBEAT_MS, Math.floor(staleMs / 2)))
  const token = randomUUID()
  const acquiredAt = nowIso()
  const owner: RunLockOwner = { pid: process.pid, hostname: HOST, token, acquiredAt, heartbeatAt: acquiredAt }
  const acquire = (): boolean => {
    try {
      const fd = fs.openSync(lockFile, 'wx', 0o600)
      fs.writeFileSync(fd, JSON.stringify(owner))
      fs.closeSync(fd)
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
      throw error
    }
  }
  if (!acquire()) {
    let stale = false
    try {
      const stat = fs.statSync(lockFile)
      if (Date.now() - stat.mtimeMs > staleMs) {
        stale = true
        try {
          const existing = JSON.parse(fs.readFileSync(lockFile, 'utf8')) as Partial<RunLockOwner>
          const sameHost = !existing.hostname || existing.hostname.toLowerCase() === HOST.toLowerCase()
          if (sameHost && typeof existing.pid === 'number' && isProcessAlive(existing.pid)) stale = false
        } catch {
          /* corrupt metadata: fall back to age-based staleness */
        }
      }
    } catch {
      /* lock disappeared meanwhile */
    }
    if (stale) {
      try {
        fs.unlinkSync(lockFile)
      } catch {
        /* ignore */
      }
      if (!acquire()) throw new ConflictError('RUN_LOCKED', 'another process is already mutating this run')
    } else {
      throw new ConflictError('RUN_LOCKED', 'another process is already mutating this run')
    }
  }
  let released = false
  const timer = setInterval(() => {
    if (released) return
    try {
      const current = JSON.parse(fs.readFileSync(lockFile, 'utf8')) as Partial<RunLockOwner>
      if (current.token !== token) {
        clearInterval(timer)
        return
      }
      owner.heartbeatAt = nowIso()
      fs.writeFileSync(lockFile, JSON.stringify(owner), { mode: 0o600 })
    } catch {
      /* lock file removed or unreadable; release() still handles cleanup */
    }
  }, heartbeatMs)
  timer.unref?.()
  return () => {
    if (released) return
    released = true
    clearInterval(timer)
    try {
      if (fs.existsSync(lockFile)) {
        const current = JSON.parse(fs.readFileSync(lockFile, 'utf8')) as Partial<RunLockOwner>
        if (current.pid === process.pid && current.token === token) fs.unlinkSync(lockFile)
      }
    } catch {
      /* ignore */
    }
  }
}

export async function withRunLock<T>(runDir: string, fn: () => T | Promise<T>): Promise<T> {
  const release = acquireRunLock(runDir)
  try {
    return await fn()
  } finally {
    release()
  }
}

export function updateStagesForBudget(manifest: RunManifest, totals: BudgetTotals, provider?: { name: string; model: string; realCallsAuthorized: boolean }): void {
  manifest.budget.totals = totals
  if (provider) manifest.provider = provider
  manifest.updatedAt = nowIso()
}
