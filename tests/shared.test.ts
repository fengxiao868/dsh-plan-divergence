import { describe, expect, it } from 'vitest'
import { canonicalize, hashArtifact, hashText, sha256Hex, timingSafeEqualHex, CANONICAL_ALGORITHM } from '../src/domain/shared/canonical.js'
import { normalizeText, tokenSet, jaccard, tokenCosine, textSimilarity } from '../src/domain/shared/text-similarity.js'
import { newId, newRunId, derivedId, newApprovalId, newNonce, nowIso } from '../src/domain/shared/ids.js'
import { AuthorizationError, BudgetExceededError, ConflictError, ExitCode, IncompleteError, NotFoundError, PlanDivergenceError, ProviderError, StorageError, ValidationError, toErrorPayload } from '../src/domain/shared/errors.js'

describe('canonical serialization and hashing', () => {
  it('sorts object keys, drops undefined, normalizes -0 and Date', () => {
    expect(canonicalize({ b: 1, a: { d: [3, undefined, 2], c: -0 } })).toBe('{"a":{"c":0,"d":[3,null,2]},"b":1}')
    expect(canonicalize({ when: new Date('2026-01-02T03:04:05.000Z'), skip: undefined, fn: () => 1 })).toBe('{"when":"2026-01-02T03:04:05.000Z"}')
    expect(CANONICAL_ALGORITHM).toBe('pd-canon/v1')
  })
  it('rejects non-finite numbers, bigint and cycles', () => {
    expect(() => canonicalize({ n: Number.NaN })).toThrow(TypeError)
    expect(() => canonicalize({ n: Number.POSITIVE_INFINITY })).toThrow(TypeError)
    expect(() => canonicalize({ n: 1n })).toThrow(TypeError)
    const cyclic: Record<string, unknown> = {}
    cyclic.self = cyclic
    expect(() => canonicalize(cyclic)).toThrow(TypeError)
    const arr: unknown[] = []
    arr.push(arr)
    expect(() => canonicalize(arr)).toThrow(TypeError)
    expect(canonicalize(Symbol('x') as unknown)).toBeUndefined()
  })
  it('hashArtifact ignores integrity and creation metadata but binds semantic fields', () => {
    const base = { artifactType: 'X', value: 1, artifactHash: 'a'.repeat(64), createdAt: '2026-01-01T00:00:00.000Z', nested: { z: 1, a: 2 } }
    const h1 = hashArtifact(base)
    const h2 = hashArtifact({ ...base, artifactHash: 'b'.repeat(64), createdAt: '2030-01-01T00:00:00.000Z' })
    expect(h1).toBe(h2)
    expect(hashArtifact({ ...base, value: 2 })).not.toBe(h1)
    expect(hashArtifact({ artifactType: 'X', value: 1, extra: 'x' })).not.toBe(h1)
    expect(hashArtifact(base, ['nested'])).not.toBe(h1)
    expect(hashText('hello')).toBe(sha256Hex('hello'))
    expect(timingSafeEqualHex('abcd', 'abcd')).toBe(true)
    expect(timingSafeEqualHex('abcd', 'abce')).toBe(false)
    expect(timingSafeEqualHex('ab', 'abc')).toBe(false)
  })
})

describe('text similarity', () => {
  it('normalizes punctuation, whitespace and full-width forms', () => {
    expect(normalizeText('  Hello，  World!!  ')).toBe('hello world')
    expect(normalizeText('ＡＢＣ　测试')).toBe('abc 测试')
  })
  it('extracts Latin words minus stopwords and CJK bigrams', () => {
    expect([...tokenSet('the quick fox and 规划 引擎')].sort()).toEqual(['fox', 'quick', '引擎', '规划'].sort())
    expect(tokenSet('a').size).toBe(0)
    expect([...tokenSet('ab')]).toEqual(['ab'])
    expect(tokenSet('!!!').size).toBe(0)
  })
  it('computes bounded similarity measures', () => {
    expect(jaccard(new Set(), new Set(['a']))).toBe(0)
    expect(jaccard(new Set(['a', 'b']), new Set(['b', 'c']))).toBeCloseTo(1 / 3)
    expect(tokenCosine('', 'x')).toBe(0)
    expect(tokenCosine('先验证再建设', '先验证再建设')).toBe(1)
    expect(textSimilarity('alpha beta', 'alpha beta')).toBe(1)
    expect(textSimilarity('', 'x')).toBe(0)
    expect(textSimilarity('先跑通一个真实案例', '先跑通一个真实案例再自动化')).toBeGreaterThan(0.3)
    expect(textSimilarity('完全不同的主题', 'another unrelated thing')).toBeLessThan(0.2)
  })
})

describe('identifiers and timestamps', () => {
  it('creates prefixed unique ids', () => {
    expect(newId('ctx')).toMatch(/^ctx_[0-9a-f]{32}$/)
    expect(newRunId()).toMatch(/^run_\d{14}_[0-9a-f]{8}$/)
    expect(derivedId('x', { a: 1 })).toBe(derivedId('x', { a: 1 }))
    expect(newApprovalId()).toMatch(/^apr_[0-9a-f]{32}$/)
    expect(newNonce()).toMatch(/^[0-9a-f]{48}$/)
    const timestamp = nowIso()
    expect(new Date(timestamp).toISOString()).toBe(timestamp)
  })
})

describe('error taxonomy', () => {
  it('maps errors to stable codes, exit codes and payloads', () => {
    const errors: PlanDivergenceError[] = [
      new ValidationError('bad', { field: 'x' }), new NotFoundError('missing'), new ConflictError('C', 'conflict'), new AuthorizationError('A', 'no'),
      new BudgetExceededError('B', 'budget'), new ProviderError('P', 'provider'), new IncompleteError('inc'), new StorageError('S', 'storage'),
    ]
    expect(errors.map((e) => e.exitCode)).toEqual([ExitCode.VALIDATION, ExitCode.VALIDATION, ExitCode.BLOCKED, ExitCode.AUTHORIZATION, ExitCode.BUDGET, ExitCode.PROVIDER, ExitCode.INCOMPLETE, ExitCode.GENERAL])
    const payload = toErrorPayload(errors[0])
    expect(payload.ok).toBe(false)
    if (!payload.ok) expect(payload.error).toMatchObject({ code: 'VALIDATION_FAILED', exitCode: 3, details: { field: 'x' } })
    const generic = toErrorPayload('plain failure')
    if (!generic.ok) expect(generic.error.code).toBe('INTERNAL_ERROR')
    const generic2 = toErrorPayload(new Error('boom'))
    if (!generic2.ok) expect(generic2.error.message).toBe('boom')
  })
})
