#!/usr/bin/env node
import path from 'node:path'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Command } from 'commander'
import { ExitCode, PlanDivergenceError, ValidationError, toErrorPayload } from '../domain/shared/errors.js'
import { inspectApplyBundle, requestAndApplyPlanDelta, type ApprovalAuthority } from './index.js'

function print(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)
}

const packageVersion = (JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version?: string }).version ?? '0.0.0'
const program = new Command()
program.name('plan-divergence-apply').description('独立可信应用边界：审阅已校验的 PlanDelta 与 Diff，并在注入的可信人工批准权威下应用。普通生成 CLI 与 DSH 插件工具不暴露本能力。').version(packageVersion)

program.command('inspect')
  .description('Verify hashes of a pending run bundle and print the approval summary and Diff (read-only)')
  .requiredOption('--run <dir>', 'run directory')
  .option('--root <dir>', 'allowed root for the run and target plan', process.cwd())
  .action((raw: { run: string; root: string }) => {
    const inspected = inspectApplyBundle(path.resolve(raw.run), path.resolve(raw.root))
    print({
      ok: inspected.ok,
      problems: inspected.problems,
      request: inspected.request ? { approvalRequestId: inspected.request.approvalRequestId, state: inspected.request.state, targetPlanIdentity: inspected.request.targetPlanIdentity, planPath: inspected.request.planPath, planHash: inspected.request.planHash, contextHash: inspected.request.contextHash, selectionHash: inspected.request.selectionHash, deltaHash: inspected.request.deltaHash, previewHash: inspected.request.previewHash, warnings: inspected.request.warnings, requestedApprovals: inspected.request.requestedApprovals } : null,
      delta: inspected.delta ? { deltaId: inspected.delta.deltaId, status: inspected.delta.status, sections: inspected.delta.sections.map((s) => s.heading), verificationTasks: inspected.delta.verificationTasks.map((t) => ({ taskId: t.taskId, kind: t.kind, status: t.status })) } : null,
      diff: inspected.diffText,
      note: 'inspect 是只读校验，不会请求批准或写入计划。',
    })
    if (!inspected.ok) process.exitCode = ExitCode.BLOCKED
  })

program.command('apply')
  .description('Apply a verified delta ONLY through an explicitly supplied, trusted ApprovalAuthority module')
  .requiredOption('--run <dir>', 'run directory')
  .requiredOption('--authority-module <file>', 'path to a reviewed ES module exporting createApprovalAuthority(options)')
  .option('--root <dir>', 'allowed root for the run and target plan', process.cwd())
  .option('--trusted-root <dir>', 'directory for trusted approvals/backups/recovery (outside the run dir)')
  .action(async (raw: { run: string; authorityModule: string; root: string; trustedRoot?: string }) => {
    const root = path.resolve(raw.root)
    let mod: Record<string, unknown>
    try {
      mod = await import(pathToFileURL(path.resolve(raw.authorityModule)).href) as Record<string, unknown>
    } catch (error) {
      throw new ValidationError(`failed to load authority module: ${(error as Error).message}`, undefined, 'AUTHORITY_MODULE_LOAD_FAILED')
    }
    const factory = mod.createApprovalAuthority
    if (typeof factory !== 'function') throw new ValidationError('authority module must export createApprovalAuthority(options)', undefined, 'AUTHORITY_MODULE_INVALID')
    const trustedRoot = raw.trustedRoot ? path.resolve(raw.trustedRoot) : path.join(root, '.plan-divergence', 'trusted')
    const authority = await (factory as (options: { trustedRoot: string; root: string }) => ApprovalAuthority | Promise<ApprovalAuthority>)({ trustedRoot, root })
    if (!authority || typeof authority.requestApproval !== 'function' || typeof authority.saveApproval !== 'function' || typeof authority.getApproval !== 'function' || typeof authority.markConsumed !== 'function') {
      throw new ValidationError('createApprovalAuthority returned an invalid authority object', undefined, 'AUTHORITY_MODULE_INVALID')
    }
    const result = await requestAndApplyPlanDelta({ runDir: path.resolve(raw.run), allowedRoot: root, authority, trustedRoot })
    print({ ok: result.applied, result, note: result.applied ? '计划已应用并校验结果哈希；批准已一次性消费，备份与恢复记录位于 trusted 目录。' : '计划未应用；原因见 result.reason。' })
    if (!result.applied) process.exitCode = ExitCode.AUTHORIZATION
  })

program.parseAsync(process.argv).catch((error: unknown) => {
  process.stderr.write(`${JSON.stringify(toErrorPayload(error))}\n`)
  process.exitCode = error instanceof PlanDivergenceError ? error.exitCode : ExitCode.GENERAL
})
