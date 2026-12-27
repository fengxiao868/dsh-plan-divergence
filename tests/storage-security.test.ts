import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { assertNoLinksBelow, atomicWriteFile, atomicWriteJson, ensureDir, isPathInside, pathExists, readJsonFile, readTextFile, resolveInsideRoot } from '../src/security/paths.js'
import { assertNoSecrets, redactDeep, redactText, resolveEnvCredential, scanForSecrets } from '../src/security/secrets.js'
import { AuditLog, AUDIT_GENESIS_HASH, computeAuditEntryHash, readAuditCheckpoint, readAuditLog, verifyAuditLog, writeAuditCheckpoint } from '../src/storage/audit-log.js'
import { acquireRunLock, initRun, openRun, saveManifest, setStage, updateStagesForBudget, withRunLock, writeArtifact, writeTextArtifact, readRunArtifact, MANIFEST_FILE } from '../src/storage/run-store.js'
import { ConflictError, StorageError, ValidationError, NotFoundError } from '../src/domain/shared/errors.js'
import { tempDir } from './helpers.js'

describe('path confinement and atomic file helpers', () => {
  it('resolves paths confined to the root and rejects traversal, absolute escape and malformed paths', () => {
    const root = tempDir('paths-')
    expect(isPathInside(root, path.join(root, 'a', 'b'))).toBe(true)
    expect(isPathInside(root, 'D:\\elsewhere\\x')).toBe(false)
    expect(isPathInside(root, 'D:/elsewhere/x')).toBe(false)
    expect(isPathInside(root, '\\\\server\\share\\x')).toBe(false)
    expect(isPathInside(root, path.join(root, '..notes.txt'))).toBe(true)
    expect(isPathInside(root, path.resolve(root, '..', 'x'))).toBe(false)
    expect(resolveInsideRoot(root, 'a/b.txt')).toBe(path.join(fs.realpathSync.native(root), 'a', 'b.txt'))
    expect(resolveInsideRoot(root, path.join(root, 'inside.txt'))).toBe(path.join(fs.realpathSync.native(root), 'inside.txt'))
    expect(() => resolveInsideRoot(root, '../escape.txt')).toThrow(/escapes its allowed root/)
    expect(() => resolveInsideRoot(root, '..\\escape.txt')).toThrow(/escapes its allowed root/)
    expect(() => resolveInsideRoot(root, 'D:\\outside\\x.txt')).toThrow(/escapes its allowed root/)
    expect(() => resolveInsideRoot(root, 'D:/outside/x.txt')).toThrow(/escapes its allowed root/)
    expect(() => resolveInsideRoot(root, 'nested\\..\\..\\escape.txt')).toThrow(/escapes its allowed root/)
    expect(() => resolveInsideRoot(root, '')).toThrow(/non-empty path/)
    expect(() => resolveInsideRoot(root, 'bad\0name')).toThrow(/non-empty path/)
    expect(() => resolveInsideRoot(root, 'x', { label: 'custom' })).not.toThrow()
    expect(() => assertNoLinksBelow(root, path.join(root, 'sub', 'f.txt'))).not.toThrow()
    expect(() => assertNoLinksBelow(root, path.resolve(root, '..', 'f.txt'))).toThrow(/escapes/)
  })

  it('rejects symbolic links and junctions below the root', () => {
    const root = tempDir('links-')
    const outside = tempDir('outside-')
    fs.writeFileSync(path.join(outside, 'secret.txt'), 'secret', 'utf8')
    const link = path.join(root, 'linked-dir')
    let made = false
    try {
      fs.symlinkSync(outside, link, process.platform === 'win32' ? 'junction' : 'dir')
      made = true
    } catch {
      made = false
    }
    if (made) {
      expect(() => assertNoLinksBelow(root, path.join(link, 'x.txt'))).toThrow(/symbolic link|reparse/)
      expect(() => resolveInsideRoot(root, 'linked-dir/x.txt')).toThrow(/symbolic link|reparse/)
    }
    // A plain nested file path still works.
    ensureDir(path.join(root, 'nested'))
    expect(resolveInsideRoot(root, 'nested/file.txt')).toContain('nested')
  })

  it('writes atomically, reads JSON/text, and reports corrupt or missing files', () => {
    const dir = tempDir('files-')
    const file = path.join(dir, 'deep', 'data.json')
    atomicWriteJson(file, { a: 1 })
    expect(readJsonFile<{ a: number }>(file)).toEqual({ a: 1 })
    atomicWriteFile(file, 'plain text')
    expect(readTextFile(file)).toBe('plain text')
    expect(pathExists(file)).toBe(true)
    expect(pathExists(path.join(dir, 'missing'))).toBe(false)
    expect(() => readJsonFile(path.join(dir, 'none.json'))).toThrow(StorageError)
    expect(() => readTextFile(path.join(dir, 'none.txt'))).toThrow(/missing/)
    fs.writeFileSync(path.join(dir, 'bad.json'), '{oops', 'utf8')
    expect(() => readJsonFile(path.join(dir, 'bad.json'))).toThrow(/not valid JSON/)
    // Writing over a directory makes rename fail; temp file must be cleaned and a StorageError thrown.
    const asDir = path.join(dir, 'iam-a-directory')
    fs.mkdirSync(asDir)
    expect(() => atomicWriteFile(asDir, 'x')).toThrow(/failed to write/)
    const leftovers = fs.readdirSync(dir).filter((n) => n.includes('.tmp-'))
    expect(leftovers).toEqual([])
    expect(() => readTextFile(asDir)).toThrow(/failed to read/)
  })
})

describe('secret scanning, redaction and credential resolution', () => {
  const secretSamples = [
    '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
    'key: sk-proj-abcdefghijklmnopqrstuvwxyz123456',
    'sk-ant-abcdefghijklmnopqrstuvwx',
    'ghp_abcdefghijklmnopqrstuvwxyz1234567890',
    'AKIAABCDEFGHIJKLMNOP',
    'AIzaabcdefghijklmnopqrstuvwxyz12345678901',
    'xoxb-1234567890-abcdefghij',
    'Authorization: Bearer abcdefghijklmnopqrstuvwxyz123456',
    'API_KEY=supersecretvalue123',
  ]
  it('finds common credential shapes and reports only kinds and line numbers', () => {
    for (const sample of secretSamples) {
      const findings = scanForSecrets(`line one\n${sample}`)
      expect(findings.length, sample).toBeGreaterThan(0)
      expect(findings[0]!.line).toBe(2)
    }
    expect(scanForSecrets('nothing sensitive here')).toEqual([])
    expect(() => assertNoSecrets('hello\nAPI_KEY=supersecretvalue123', 'brief')).toThrow(/credentials/)
    try {
      assertNoSecrets('token sk-ant-abcdefghijklmnopqrstuvwx', 'prompt')
    } catch (error) {
      expect((error as ValidationError).code).toBe('SECRET_DETECTED')
      expect((error as Error).message).not.toContain('sk-ant-abcdefghijklmnopqrstuvwx')
    }
  })

  it('redacts strings, sensitive keys, nested arrays and excessive depth', () => {
    for (const sample of secretSamples) {
      const redacted = redactText(`prefix ${sample} suffix`)
      expect(redacted).toContain('[REDACTED')
      expect(redacted).not.toContain(sample)
    }
    expect(redactText('Bearer abcdefghijklmnopqrstuvwxyz')).toBe('[REDACTED:bearer-token]')
    expect(redactText('API_KEY=supersecretvalue123')).toBe('API_KEY=[REDACTED:credential-assignment]')
    expect(redactText('no secrets')).toBe('no secrets')
    const deep = redactDeep({ authorization: 'Bearer xyz', apiKey: 'abc', nested: { password: 'p', secret: 's', token: 't', fine: 'Bearer abcdefghijklmnopqrstuvwxyz', arr: [{ cookie: 'c' }] } })
    expect(deep).toMatchObject({ authorization: '[REDACTED]', apiKey: '[REDACTED]', nested: { password: '[REDACTED]', secret: '[REDACTED]', token: '[REDACTED]', arr: [{ cookie: '[REDACTED]' }] } })
    expect((deep as { nested: { fine: string } }).nested.fine).toContain('[REDACTED')
    let nested: unknown = 'leaf'
    for (let i = 0; i < 16; i += 1) nested = { child: nested }
    expect(JSON.stringify(redactDeep(nested))).toContain('TRUNCATED_DEPTH')
    expect(redactDeep(null)).toBeNull()
    expect(redactDeep(42)).toBe(42)
  })

  it('resolves credentials from the first non-empty environment variable without logging values', () => {
    expect(resolveEnvCredential({ E1: '   ', E2: ' secret-value ' }, ['E1', 'E2'])).toEqual({ value: 'secret-value', source: 'E2' })
    expect(resolveEnvCredential({}, ['E1'])).toEqual({ value: null, source: null })
    expect(resolveEnvCredential({ E1: 'x' }, ['E2', 'E1'])).toEqual({ value: 'x', source: 'E1' })
  })
})

describe('audit log hash chain and checkpoints', () => {
  it('appends chained entries, resumes across instances, and verifies with checkpoint anchors', () => {
    const dir = tempDir('audit-')
    const file = path.join(dir, 'events.jsonl')
    expect(readAuditLog(file)).toEqual([])
    expect(verifyAuditLog(file)).toMatchObject({ ok: true, entries: 0, headHash: null })
    const log = new AuditLog(file, 'run_1')
    expect(log.head).toEqual({ seq: 0, hash: AUDIT_GENESIS_HASH })
    const e1 = log.append('one', { value: 1, apiKey: 'should-redact', note: 'Bearer abcdefghijklmnopqrstuvwxyz' })
    expect(e1.seq).toBe(1)
    expect(e1.prevHash).toBe(AUDIT_GENESIS_HASH)
    expect(JSON.stringify(e1.data)).not.toContain('should-redact')
    expect(JSON.stringify(e1.data)).not.toContain('abcdefghijklmnopqrstuvwxyz')
    const e2 = log.append('two', { value: 2 })
    expect(e2.prevHash).toBe(e1.entryHash)
    expect(computeAuditEntryHash({ seq: e2.seq, at: e2.at, runId: e2.runId, type: e2.type, data: e2.data, prevHash: e2.prevHash })).toBe(e2.entryHash)
    const resumed = new AuditLog(file, 'run_1')
    const e3 = resumed.append('three', { value: 3 })
    expect(e3.seq).toBe(3)
    const checkpoint = writeAuditCheckpoint(path.join(dir, 'audit.checkpoint.json'), resumed)
    expect(checkpoint).toMatchObject({ seq: 3, headHash: e3.entryHash })
    expect(readAuditCheckpoint(path.join(dir, 'audit.checkpoint.json'))).toMatchObject(checkpoint)
    expect(readAuditCheckpoint(path.join(dir, 'missing.json'))).toBeNull()
    fs.writeFileSync(path.join(dir, 'bad-checkpoint.json'), 'not json', 'utf8')
    expect(readAuditCheckpoint(path.join(dir, 'bad-checkpoint.json'))).toBeNull()
    fs.writeFileSync(path.join(dir, 'wrong-checkpoint.json'), JSON.stringify({ seq: 'x' }), 'utf8')
    expect(readAuditCheckpoint(path.join(dir, 'wrong-checkpoint.json'))).toBeNull()
    expect(verifyAuditLog(file, checkpoint)).toMatchObject({ ok: true, entries: 3, headHash: e3.entryHash })
  })

  it('detects modified entries, broken chains, sequence problems, corrupt lines and truncation', () => {
    const dir = tempDir('audit-tamper-')
    const make = (): string => {
      const f = path.join(dir, `log-${Math.random().toString(16).slice(2)}.jsonl`)
      const log = new AuditLog(f, 'r')
      log.append('a', { n: 1 }); log.append('b', { n: 2 }); log.append('c', { n: 3 })
      return f
    }
    const f1 = make()
    const lines = fs.readFileSync(f1, 'utf8').trim().split('\n')
    const first = JSON.parse(lines[0]!) as Record<string, unknown>
    first.data = { n: 999 }
    fs.writeFileSync(f1, [JSON.stringify(first), ...lines.slice(1)].join('\n') + '\n')
    expect(verifyAuditLog(f1).problems.join(' ')).toContain('entry content modified at seq 1')
    const f2 = make()
    const l2 = JSON.parse(fs.readFileSync(f2, 'utf8').trim().split('\n')[1]!) as Record<string, unknown>
    l2.prevHash = '0'.repeat(64)
    const p2 = fs.readFileSync(f2, 'utf8').trim().split('\n'); p2[1] = JSON.stringify(l2); fs.writeFileSync(f2, p2.join('\n') + '\n')
    expect(verifyAuditLog(f2).problems.join(' ')).toContain('broken hash chain')
    const f3 = make()
    const l3 = fs.readFileSync(f3, 'utf8').trim().split('\n')
    fs.writeFileSync(f3, [l3[0], l3[2]].join('\n') + '\n')
    expect(verifyAuditLog(f3).problems.join(' ')).toMatch(/sequence gap|broken hash chain/)
    const f4 = make()
    fs.appendFileSync(f4, '{corrupt\n')
    expect(verifyAuditLog(f4).problems.join(' ')).toContain('corrupt JSON line')
    const f5 = make()
    const cp = { seq: 3, headHash: (JSON.parse(fs.readFileSync(f5, 'utf8').trim().split('\n')[2]!) as { entryHash: string }).entryHash }
    const l5 = fs.readFileSync(f5, 'utf8').trim().split('\n')
    fs.writeFileSync(f5, l5.slice(0, 2).join('\n') + '\n')
    expect(verifyAuditLog(f5, cp).problems.join(' ')).toContain('shorter than its trusted checkpoint')
    const f6 = make()
    const l6 = fs.readFileSync(f6, 'utf8').trim().split('\n')
    const cp6 = { seq: 3, headHash: (JSON.parse(l6[2]!) as { entryHash: string }).entryHash }
    const modified = { ...JSON.parse(l6[2]!) as Record<string, unknown>, type: 'tampered' }
    const { entryHash: _old, ...base6 } = modified as { entryHash: string } & Record<string, unknown>
    modified.entryHash = computeAuditEntryHash(base6 as never)
    l6[2] = JSON.stringify(modified)
    fs.writeFileSync(f6, l6.join('\n') + '\n')
    expect(verifyAuditLog(f6, cp6).problems.join(' ')).toContain('diverges from its trusted checkpoint')
  })
})

describe('run store, artifacts, manifest and exclusive locks', () => {
  it('initializes runs, validates manifests, saves with version increments and maintains artifacts', () => {
    const root = tempDir('runs-')
    const { runDir, manifest } = initRun({ runsRoot: root, runId: 'run_fixed', name: 'demo' })
    expect(runDir).toBe(path.join(fs.realpathSync.native(root), 'run_fixed'))
    expect(manifest).toMatchObject({ runId: 'run_fixed', name: 'demo', manifestVersion: 1, status: 'initialized', contextStatus: 'missing', candidateSetStatus: 'missing', reviewStatus: 'missing', deltaStatus: 'missing' })
    expect(Object.keys(manifest.stages)).toEqual(expect.arrayContaining(['context', 'confirm', 'explore', 'normalize', 'review', 'select', 'merge', 'feedback']))
    expect(() => initRun({ runsRoot: root, runId: 'run_fixed' })).toThrow(ConflictError)
    const opened = openRun('run_fixed', { runsRoot: root })
    expect(opened.manifest.runId).toBe('run_fixed')
    expect(() => openRun('missing_run', { runsRoot: root })).toThrow(NotFoundError)
    expect(() => openRun('..', { runsRoot: root })).toThrow(/invalid run directory|escapes/)
    // manifest save increments version and validates
    let m = saveManifest(runDir, opened.manifest)
    expect(m.manifestVersion).toBe(2)
    setStage(m, 'context', 'completed', 'ok')
    expect(m.stages.context?.status).toBe('completed')
    const artifact = { schemaVersion: '1.0.0', artifactType: 'TestArtifact', value: 1 }
    m = writeArtifact(runDir, m, { key: 'first', file: 'first.json', artifactType: 'TestArtifact', artifact, artifactHash: 'a'.repeat(64), version: 1 })
    expect(m.artifacts.find((a) => a.key === 'first')).toMatchObject({ file: 'first.json', artifactHash: 'a'.repeat(64), version: 1 })
    expect(readRunArtifact<typeof artifact>(runDir, 'first.json')).toEqual(artifact)
    // keepHistory copies previous latest to history/<key>.v<prev>.json
    m = writeArtifact(runDir, m, { key: 'first', file: 'first.json', artifactType: 'TestArtifact', artifact: { ...artifact, value: 2 }, artifactHash: 'b'.repeat(64), version: 2, keepHistory: true })
    expect(readRunArtifact<typeof artifact>(runDir, 'history/first.v1.json')).toEqual(artifact)
    expect(readRunArtifact<typeof artifact>(runDir, 'first.json')).toMatchObject({ value: 2 })
    // artifacts containing secrets are refused before touching disk
    expect(() => writeArtifact(runDir, m, { key: 'secret', file: 'secret.json', artifactType: 'X', artifact: { token: 'sk-abcdefghijklmnopqrstuvwxyz123456' }, artifactHash: 'c'.repeat(64) })).toThrow(/credentials/)
    expect(fs.existsSync(path.join(runDir, 'secret.json'))).toBe(false)
    m = writeTextArtifact(runDir, m, 'notes', 'notes.md', 'hello\n', 'TextNote')
    expect(readTextFile(path.join(runDir, 'notes.md'))).toBe('hello\n')
    expect(m.artifacts.find((a) => a.key === 'notes')?.artifactType).toBe('TextNote')
    m = writeTextArtifact(runDir, m, 'notes', 'notes.md', 'updated\n', 'TextNote')
    expect(m.artifacts.filter((a) => a.key === 'notes').length).toBe(1)
    expect(() => writeTextArtifact(runDir, m, 'bad', '../escape.txt', 'x', 'X')).toThrow(/escapes/)
    updateStagesForBudget(m, { requests: 1, retries: 0, inputTokens: 2, outputTokens: 3, totalTokens: 5, allUsageKnown: true, estimatedCostUsd: null, costStatus: 'not_configured' }, { name: 'mock', model: 'm', realCallsAuthorized: false })
    expect(m.budget.totals.totalTokens).toBe(5)
    expect(m.provider?.name).toBe('mock')
    expect(() => saveManifest(runDir, { ...m, status: 'not-a-status' as never })).toThrow()
    // corrupt and invalid manifests
    fs.writeFileSync(path.join(runDir, MANIFEST_FILE), '{broken', 'utf8')
    expect(() => openRun(runDir)).toThrow(/corrupt/)
    fs.writeFileSync(path.join(runDir, MANIFEST_FILE), JSON.stringify({ nope: true }), 'utf8')
    expect(() => openRun(runDir)).toThrow(/does not match the contract/)
  })

  it('implements exclusive locks, stale-lock reclamation and async withRunLock', async () => {
    const root = tempDir('locks-')
    const { runDir } = initRun({ runsRoot: root, runId: 'r1' })
    const release = acquireRunLock(runDir)
    expect(() => acquireRunLock(runDir)).toThrow(ConflictError)
    release()
    release() // idempotent
    const r2 = acquireRunLock(runDir)
    r2()
    // stale lock is reclaimed
    const lockFile = path.join(runDir, '.lock')
    fs.writeFileSync(lockFile, JSON.stringify({ pid: 999999, at: new Date(0).toISOString() }), 'utf8')
    const old = new Date(Date.now() - 20 * 60 * 1000)
    fs.utimesSync(lockFile, old, old)
    const r3 = acquireRunLock(runDir)
    r3()
    // a lock owned by another pid is not removed by release
    fs.writeFileSync(lockFile, JSON.stringify({ pid: 999999, at: new Date().toISOString() }), 'utf8')
    const r4 = (() => { try { return acquireRunLock(runDir) } catch { return null } })()
    expect(r4).toBeNull()
    fs.unlinkSync(lockFile)
    const value = await withRunLock(runDir, async () => { await Promise.resolve(); return 42 })
    expect(value).toBe(42)
    expect(fs.existsSync(lockFile)).toBe(false)
  })

  it('renews a held lock heartbeat and releases only its own lock token', async () => {
    const root = tempDir('lock-heartbeat-')
    const { runDir } = initRun({ runsRoot: root, runId: 'r-heartbeat' })
    const lockFile = path.join(runDir, '.lock')
    const release = acquireRunLock(runDir, { staleMs: 120, heartbeatMs: 25 })
    const initial = JSON.parse(fs.readFileSync(lockFile, 'utf8')) as { pid: number; token: string; acquiredAt: string; heartbeatAt: string }
    expect(initial.pid).toBe(process.pid)
    expect(typeof initial.token).toBe('string')
    await new Promise((resolve) => setTimeout(resolve, 170))
    const renewed = JSON.parse(fs.readFileSync(lockFile, 'utf8')) as { token: string; heartbeatAt: string }
    expect(renewed.token).toBe(initial.token)
    expect(renewed.heartbeatAt >= initial.heartbeatAt).toBe(true)
    expect(renewed.heartbeatAt === initial.heartbeatAt && Date.now() - fs.statSync(lockFile).mtimeMs > 120).toBe(false)
    // A new lock written by another owner (different token) must survive our release().
    fs.writeFileSync(lockFile, JSON.stringify({ pid: process.pid, hostname: 'other-host', token: 'other', acquiredAt: new Date().toISOString(), heartbeatAt: new Date().toISOString() }), 'utf8')
    release()
    expect(fs.existsSync(lockFile)).toBe(true)
    fs.unlinkSync(lockFile)
  })

  it('reclaims a stale lock even if its recorded PID now belongs to a live process (PID reuse)', () => {
    const root = tempDir('lock-pid-reuse-')
    const { runDir } = initRun({ runsRoot: root, runId: 'r-pid-reuse' })
    const lockFile = path.join(runDir, '.lock')
    const old = new Date(Date.now() - 20 * 60 * 1000)
    fs.writeFileSync(lockFile, JSON.stringify({ pid: process.pid, hostname: 'reused-host', token: 'old-dead-owner', acquiredAt: old.toISOString(), heartbeatAt: old.toISOString() }), 'utf8')
    fs.utimesSync(lockFile, old, old)
    const release = acquireRunLock(runDir)
    const owner = JSON.parse(fs.readFileSync(lockFile, 'utf8')) as { token: string }
    expect(owner.token).not.toBe('old-dead-owner')
    release()
    expect(fs.existsSync(lockFile)).toBe(false)
  })

  it('rejects NaN/Infinity/out-of-range lock timings before creating a lock or timer', () => {
    const root = tempDir('lock-invalid-options-')
    const { runDir } = initRun({ runsRoot: root, runId: 'r-invalid-options' })
    const lockFile = path.join(runDir, '.lock')
    const badOptions: Array<Record<string, unknown>> = [
      { staleMs: Number.NaN }, { heartbeatMs: Number.NaN },
      { staleMs: Number.POSITIVE_INFINITY }, { heartbeatMs: Number.NEGATIVE_INFINITY },
      { staleMs: 0 }, { heartbeatMs: 0 }, { staleMs: -1 }, { heartbeatMs: -1 },
      { staleMs: '100' }, { heartbeatMs: null }, { staleMs: 8 * 24 * 60 * 60 * 1000 },
    ]
    for (const bad of badOptions) {
      expect(() => acquireRunLock(runDir, bad as never)).toThrow(/finite number of milliseconds/)
      expect(fs.existsSync(lockFile)).toBe(false)
    }
    const missingDir = path.join(root, 'not-created')
    expect(() => acquireRunLock(missingDir, { staleMs: Number.NaN })).toThrow(/finite number of milliseconds/)
    expect(fs.existsSync(missingDir)).toBe(false)
  })
})
