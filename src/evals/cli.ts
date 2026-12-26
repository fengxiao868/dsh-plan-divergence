import fs from 'node:fs'
import path from 'node:path'
import type { Command } from 'commander'
import { ValidationError } from '../domain/shared/errors.js'
import { atomicWriteJson, atomicWriteFile } from '../security/paths.js'
import { analyzeEvaluationDirectory, runEvaluation } from './runner.js'

function writeOut(text: string): void {
  process.stdout.write(text)
}

function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)
}

/** Registers `eval` and `eval-analyze` on the shared CLI program. */
export function runEvalCli(program: Command): void {
  program
    .command('eval')
    .description('Run the A/B/C evaluation harness (offline mock smoke, authorized real-model PoC trial with approved PoC protocol, or formal experiment with approved formal protocol)')
    .requiredOption('--mode <mode>', 'smoke | poc | experiment', 'smoke')
    .option('--provider <name>', 'mock | configured | openai-compatible | anthropic', 'mock')
    .option('--out <dir>', 'output directory for runs, packets and analysis', 'evals/.runs/smoke')
    .option('--tasks <dir>', 'task set directory (defaults to pilot tasks for smoke and formal tasks for experiment)')
    .option('--protocol <file>', 'protocol JSON file (defaults to evals/protocol/formal-protocol.v1.json, or poc-protocol.v1.json for --mode poc)')
    .option('--reps <n>', 'repetitions (smoke defaults to 1; formal is fixed by protocol)')
    .option('--base-seed <n>', 'base seed for deterministic ordering and sampling', '20261224')
    .option('--model <name>', 'model id for real providers')
    .option('--base-url <url>', 'base URL override for real providers')
    .option('--authorize-real', 'explicit human authorization for remote paid model calls', false)
    .option('--no-resume', 'ignore existing eval-output.json records and rerun everything')
    .option('--max-total-cost-usd <n>', 'stop starting new runs once known cost reaches this guard')
    .action(async (raw) => {
      const cmd = raw as { mode: string; provider: string; out: string; tasks?: string; protocol?: string; reps?: string; baseSeed: string; model?: string; baseUrl?: string; authorizeReal?: boolean; resume?: boolean; maxTotalCostUsd?: string }
      if (cmd.mode !== 'smoke' && cmd.mode !== 'poc' && cmd.mode !== 'experiment') throw new ValidationError('--mode must be smoke, poc or experiment', undefined, 'EVAL_MODE_INVALID')
      const provider = cmd.provider
      if (!['mock', 'configured', 'openai-compatible', 'anthropic'].includes(provider)) throw new ValidationError(`unsupported provider: ${provider}`, undefined, 'CLI_PROVIDER_INVALID')
      const outDir = path.resolve(cmd.out)
      const result = await runEvaluation({
        mode: cmd.mode,
        provider: provider as 'mock' | 'configured' | 'openai-compatible' | 'anthropic',
        outDir,
        ...(cmd.tasks ? { tasksDir: cmd.tasks } : {}),
        ...(cmd.protocol ? { protocolPath: cmd.protocol } : {}),
        ...(cmd.reps !== undefined ? { reps: Number(cmd.reps) } : {}),
        baseSeed: Number(cmd.baseSeed) || 20261224,
        ...(cmd.authorizeReal ? { authorizeReal: true } : {}),
        ...(cmd.model ? { model: cmd.model } : {}),
        ...(cmd.baseUrl ? { baseUrl: cmd.baseUrl } : {}),
        resume: cmd.resume !== false,
        ...(cmd.maxTotalCostUsd !== undefined ? { maxTotalCostUsd: Number(cmd.maxTotalCostUsd) } : {}),
      })
      printJson({
        ok: result.status === 'completed',
        status: result.status, mode: result.mode, evidenceType: result.evidenceType, provider: result.provider, model: result.model,
        taskCount: result.taskCount, reps: result.reps, runCount: result.runs.length, okRuns: result.runs.filter((r) => r.status === 'ok').length,
        failedOrIncomplete: result.runs.filter((r) => r.status !== 'ok').length,
        outDir: result.outDir, runsFile: result.runsFile, summaryFile: result.summaryFile, reportFile: result.reportFile,
        recommendation: result.report.overall.recommendation, statement: result.report.overall.statement,
        ...(result.stoppedReason ? { stoppedReason: result.stoppedReason } : {}),
        next: result.mode === 'smoke' ? 'Mock 冒烟结果不是效果证据；可用 eval-analyze 查看统计脚本输出（门禁不适用）。' : result.mode === 'poc' ? 'PoC 试点结果仅用于 G1P 候选证据；将 blind.packets.json 交给两名独立盲评员，原始评分与裁决结果整理后用 eval-analyze 分析（不替代正式 G4）。' : '将 blind.packets.json 交给两名独立盲评员；原始评分与裁决结果整理为评分文件后再运行 eval-analyze。',
      })
      if (result.status !== 'completed') process.exitCode = 7
    })

  program
    .command('eval-analyze')
    .description('Analyze an evaluation results directory with adjudicated blind ratings; writes JSON + Markdown report')
    .requiredOption('--results <dir>', 'evaluation output directory containing runs.json')
    .option('--ratings <file>', 'adjudicated blind ratings JSON (repeatable)', (value: string, previous: string[]) => [...previous, value], [])
    .option('--reviewer-ratings <id=file>', 'raw ratings from one independent reviewer for inter-rater agreement (repeatable; does not replace adjudicated --ratings)', (value: string, previous: string[]) => [...previous, value], [])
    .option('--out-dir <dir>', 'directory for the report (defaults to <results>/analysis)')
    .option('--resamples <n>', 'bootstrap resamples override')
    .option('--seed <n>', 'bootstrap seed override')
    .action((raw) => {
      const cmd = raw as { results: string; ratings: string[]; reviewerRatings?: string[]; outDir?: string; resamples?: string; seed?: string }
      const reviewerRatingsFiles: Array<{ reviewerId: string; file: string }> = []
      for (const item of cmd.reviewerRatings ?? []) {
        const idx = item.indexOf('=')
        if (idx <= 0 || idx === item.length - 1) throw new ValidationError('--reviewer-ratings must be <reviewerId>=<file>', { value: item }, 'CLI_ARGUMENT_INVALID')
        reviewerRatingsFiles.push({ reviewerId: item.slice(0, idx), file: item.slice(idx + 1) })
      }
      const { report, markdown } = analyzeEvaluationDirectory(cmd.results, {
        ratingsFiles: cmd.ratings,
        ...(reviewerRatingsFiles.length > 0 ? { reviewerRatingsFiles } : {}),
        ...(cmd.resamples !== undefined ? { resamples: Number(cmd.resamples) } : {}),
        ...(cmd.seed !== undefined ? { seed: Number(cmd.seed) } : {}),
      })
      const outDir = path.resolve(cmd.outDir ?? path.join(cmd.results, 'analysis'))
      fs.mkdirSync(outDir, { recursive: true })
      const jsonFile = path.join(outDir, 'report.json')
      const mdFile = path.join(outDir, 'report.md')
      atomicWriteJson(jsonFile, report)
      atomicWriteFile(mdFile, markdown)
      printJson({ ok: true, outDir, reportJson: jsonFile, reportMarkdown: mdFile, evidenceType: report.evidenceType, recommendation: report.overall.recommendation, gates: { A: report.gates.A.status, B: report.gates.B.status, C: report.gates.C.status, D: report.gates.D.status, E: report.gates.E.status } })
      writeOut(`\n${markdown}`)
    })
}
