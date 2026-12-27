import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRunContext, confirmRunContext, exploreRun, reviewRun, mergeRun } from '../src/orchestration/pipeline.js'
import { hashArtifact } from '../src/domain/shared/canonical.js'
import type { ApprovalDecision, ApprovalRecord } from '../src/domain/contracts/trust.js'
import type { ApprovalAuthority } from '../src/trusted-apply/index.js'
import type { LLMClient, LLMResponse } from '../src/gateway/types.js'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function exampleBrief(): string {
  return fs.readFileSync(path.join(ROOT, 'examples', 'note-app', 'brief.md'), 'utf8')
}

export function examplePlan(): string {
  return fs.readFileSync(path.join(ROOT, 'examples', 'note-app', 'plan.md'), 'utf8')
}

const tempRoot = path.join(ROOT, 'draft', 'test-tmp')

export function tempDir(prefix = 't-'): string {
  fs.mkdirSync(tempRoot, { recursive: true })
  return fs.mkdtempSync(path.join(tempRoot, prefix))
}

export function createExampleRun(runDirName = 'demo', extra?: { budgetPolicy?: Parameters<typeof createRunContext>[0]['budgetPolicy'] }): { runsRoot: string; runDir: string; runId: string; contextHash: string } {
  const runsRoot = tempDir('run-')
  const created = createRunContext({
    runsRoot, runDirName, briefMarkdown: exampleBrief(), planText: examplePlan(), briefLabel: 'brief.md',
    ...(extra?.budgetPolicy ? { budgetPolicy: extra.budgetPolicy } : {}),
  })
  const confirmed = confirmRunContext(created.runDir, { confirmedBy: '测试确认人' })
  return { runsRoot, runDir: created.runDir, runId: confirmed.manifest.runId, contextHash: confirmed.context.contextHash }
}

export async function createExploredRun(runDirName = 'demo'): Promise<{ runsRoot: string; runDir: string; runId: string; contextHash: string }> {
  const base = createExampleRun(runDirName)
  await exploreRun(base.runDir, { provider: 'mock', runsRoot: base.runsRoot })
  return base
}

export async function createReviewedRun(runDirName = 'demo'): Promise<{ runsRoot: string; runDir: string; runId: string; contextHash: string }> {
  const base = await createExploredRun(runDirName)
  await reviewRun(base.runDir, { provider: 'mock', runsRoot: base.runsRoot })
  return base
}

export async function createMergedRun(select?: string[], runDirName = 'demo'): Promise<{ runsRoot: string; runDir: string; runId: string; contextHash: string; targetPlanPath: string }> {
  const runsRoot = tempDir('run-')
  const created = createRunContext({ runsRoot, runDirName, briefMarkdown: exampleBrief(), planText: examplePlan(), briefLabel: 'brief.md' })
  const targetPlanPath = path.join(runsRoot, 'note-plan.md')
  fs.writeFileSync(targetPlanPath, examplePlan(), 'utf8')
  // Recreate the run with a concrete file target so the trusted-apply path can target it.
  fs.rmSync(created.runDir, { recursive: true, force: true })
  const withFile = createRunContext({
    runsRoot, runDirName, briefMarkdown: exampleBrief(), planText: examplePlan(), briefLabel: 'brief.md', planFile: targetPlanPath,
  })
  confirmRunContext(withFile.runDir, { confirmedBy: '测试确认人' })
  await exploreRun(withFile.runDir, { provider: 'mock', runsRoot })
  const reviewed = await reviewRun(withFile.runDir, { provider: 'mock', runsRoot })
  const chosen = select && select.length > 0 ? select : (reviewed.selection?.selectedCandidateIds ?? []).slice(0, 2)
  mergeRun(withFile.runDir, { select: chosen, runsRoot }, { throwOnBlocked: false })
  return { runsRoot, runDir: withFile.runDir, runId: withFile.manifest.runId, contextHash: withFile.context.contextHash, targetPlanPath }
}

export function failingClient(overrides: Partial<LLMResponse> = {}): LLMClient {
  return {
    provider: 'fake',
    capabilities: { supportsTemperature: true, supportsSeed: true, supportsJsonObject: true, supportsJsonSchema: false, maxOutputTokens: 4096, pricing: { inputUsdPerMillion: 0, outputUsdPerMillion: 0 } },
    async generate(): Promise<LLMResponse> {
      return {
        status: 'ok', rawText: '{}', providerRequestId: 'fake-1', usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15, source: 'provider' },
        model: 'fake-model', latencyMs: 1, finishReason: 'stop', ...overrides,
      }
    },
  }
}

export interface MemoryAuthorityOptions {
  decision?: ApprovalDecision
  decisionFactory?: () => ApprovalDecision | Promise<ApprovalDecision>
  failConsume?: boolean
  consumeReturnsActive?: boolean
  omitApprovalOnGet?: boolean
  tamperRecord?: boolean
}

export function memoryAuthority(options: MemoryAuthorityOptions = {}): ApprovalAuthority & { records: Map<string, ApprovalRecord>; calls: number } {
  const records = new Map<string, ApprovalRecord>()
  const state = { calls: 0 }
  const decision = options.decision ?? { approved: true, approvedActor: '张负责人', authorizationEvidence: 'host-human-approval:demo-123', assurance: 'trusted-host-human', decidedAt: new Date().toISOString(), statement: '已逐项检查建议计划与 Diff，批准应用。' }
  return {
    name: 'in-memory-test-authority',
    records,
    get calls() { return state.calls },
    async requestApproval() {
      state.calls += 1
      return options.decisionFactory ? options.decisionFactory() : decision
    },
    async saveApproval(record) {
      records.set(record.approvalId, record)
    },
    async getApproval(approvalId) {
      if (options.omitApprovalOnGet) return null
      return records.get(approvalId) ?? null
    },
    async markConsumed(approvalId, update) {
      if (options.failConsume) throw new Error('simulated approval store failure')
      const current = records.get(approvalId)
      if (!current) throw new Error('missing approval')
      if (options.consumeReturnsActive) return current
      const { artifactHash: _old, ...rest } = current
      const next = { ...rest, status: 'consumed' as const, consumedAt: update.consumedAt, resultPlanHash: update.resultPlanHash, backupFile: update.backupFile }
      const sealed: ApprovalRecord = { ...next, artifactHash: hashArtifact(next as unknown as Record<string, unknown>) }
      records.set(approvalId, sealed)
      return sealed
    },
  }
}
