#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import { defaultBudgetPolicy } from '../domain/contracts/budget.js';
import { ExitCode, PlanDivergenceError, ValidationError, toErrorPayload } from '../domain/shared/errors.js';
import { atomicWriteJson, resolveInsideRoot } from '../security/paths.js';
import { confirmRunContext, createRunContext, exportRunDiagnostics, exploreRun, getRunStatus, mergeRun, recordFeedbackRun, reviewRun, } from '../orchestration/pipeline.js';
import { runEvalCli } from '../evals/cli.js';
import { runCreative } from '../creative/service.js';
import { runGameDesign } from '../creative/game.js';
const PACKAGE_VERSION = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version ?? '0.0.0';
export const CLI_VERSION = PACKAGE_VERSION;
function runsRootOf(options) {
    return path.resolve(options.runsRoot ?? process.env.PLAN_DIVERGENCE_RUNS_ROOT ?? process.cwd());
}
function collect(value, previous) {
    return [...previous, value];
}
function parseIntOption(value, name) {
    const n = Number(value);
    if (!Number.isFinite(n) || !Number.isInteger(n))
        throw new ValidationError(`--${name} must be an integer`, { value }, 'CLI_ARGUMENT_INVALID');
    return n;
}
function numberOption(value, name) {
    const n = Number(value);
    if (!Number.isFinite(n))
        throw new ValidationError(`--${name} must be a number`, { value }, 'CLI_ARGUMENT_INVALID');
    return n;
}
function asProvider(value) {
    if (value === 'mock' || value === 'configured' || value === 'openai-compatible' || value === 'anthropic')
        return value;
    throw new ValidationError(`--provider must be mock | configured | openai-compatible | anthropic (got ${value})`, { value }, 'CLI_PROVIDER_INVALID');
}
function print(value) {
    process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}
function readInputFile(file, label, maxBytes = 2 * 1024 * 1024) {
    const resolved = path.resolve(file);
    let stat;
    try {
        stat = fs.statSync(resolved);
    }
    catch {
        throw new ValidationError(`${label} file not found: ${file}`, { file }, 'CLI_FILE_NOT_FOUND');
    }
    if (!stat.isFile())
        throw new ValidationError(`${label} is not a regular file: ${file}`, { file }, 'CLI_FILE_INVALID');
    if (stat.size > maxBytes)
        throw new ValidationError(`${label} exceeds the ${Math.round(maxBytes / 1024)} KiB limit`, { file, bytes: stat.size }, 'CLI_FILE_TOO_LARGE');
    return fs.readFileSync(resolved, 'utf8');
}
function modelOptionsFrom(cmd) {
    const provider = asProvider(cmd.provider ?? 'mock');
    const seed = cmd.seed !== undefined ? parseIntOption(cmd.seed, 'seed') : undefined;
    const temperature = cmd.temperature !== undefined ? numberOption(cmd.temperature, 'temperature') : undefined;
    if (temperature !== undefined && (temperature < 0 || temperature > 2))
        throw new ValidationError('--temperature must be between 0 and 2', { temperature }, 'CLI_ARGUMENT_INVALID');
    return {
        provider,
        allowReal: cmd.authorizeReal === true,
        ...(cmd.model ? { model: cmd.model } : {}),
        ...(cmd.baseUrl ? { baseUrl: cmd.baseUrl } : {}),
        ...(seed !== undefined ? { seed } : {}),
        ...(temperature !== undefined ? { temperature } : {}),
        ...(cmd.force ? { force: true } : {}),
    };
}
export function buildProgram() {
    const program = new Command();
    program.name('plan-divergence').description('PlanDivergence 规划发散引擎：事实冻结、约束分级、策略发散、独立评审、证据收敛、人工批准').version(CLI_VERSION).showHelpAfterError();
    program
        .command('context')
        .description('Build a draft ContextSnapshot from a structured brief and the current plan (never confirms it automatically)')
        .requiredOption('--brief <file>', 'structured brief markdown (see examples/note-app/brief.md)')
        .requiredOption('--plan <file>', 'current plan markdown; preserved byte-for-byte as plan.base.md')
        .requiredOption('--out <dir>', 'run directory inside --runs-root (e.g. runs/demo)')
        .option('--name <name>', 'display name for the run (defaults to the brief title)')
        .option('--runs-root <dir>', 'directory that contains run directories', process.cwd())
        .option('--confirm-by <actor>', 'human actor confirming the draft immediately (omit to review the draft first)')
        .option('--statement <text>', 'statement recorded with the immediate human confirmation')
        .option('--budget-requests <n>', 'max model requests for the run')
        .option('--budget-tokens <n>', 'max total tokens for the run')
        .option('--budget-cost-usd <n>', 'strict max estimated USD cost (requires price table)')
        .option('--budget-max-output <n>', 'max output tokens per request')
        .option('--budget-concurrency <n>', 'max concurrent model calls')
        .option('--timeout-ms <n>', 'per-request timeout')
        .option('--max-retries <n>', 'max retries per model call (counted in budget)')
        .action((raw) => {
        const cmd = raw;
        const runsRoot = path.resolve(cmd.runsRoot ?? process.cwd());
        if (!fs.existsSync(runsRoot))
            fs.mkdirSync(runsRoot, { recursive: true });
        const outAbs = path.isAbsolute(cmd.out) ? path.resolve(cmd.out) : path.resolve(runsRoot, cmd.out);
        const runDirAbs = resolveInsideRoot(runsRoot, outAbs, { label: 'run output directory' });
        const runDirName = path.relative(runsRoot, runDirAbs) || path.basename(runDirAbs);
        const briefMarkdown = readInputFile(cmd.brief, 'brief', 512 * 1024);
        const planText = readInputFile(cmd.plan, 'plan', 2 * 1024 * 1024);
        const policy = { ...defaultBudgetPolicy() };
        if (cmd.budgetRequests !== undefined)
            policy.maxRequests = parseIntOption(cmd.budgetRequests, 'budget-requests');
        if (cmd.budgetTokens !== undefined)
            policy.maxTotalTokens = parseIntOption(cmd.budgetTokens, 'budget-tokens');
        if (cmd.budgetCostUsd !== undefined)
            policy.maxEstimatedCostUsd = numberOption(cmd.budgetCostUsd, 'budget-cost-usd');
        if (cmd.budgetMaxOutput !== undefined)
            policy.maxOutputTokensPerRequest = parseIntOption(cmd.budgetMaxOutput, 'budget-max-output');
        if (cmd.budgetConcurrency !== undefined)
            policy.maxConcurrency = parseIntOption(cmd.budgetConcurrency, 'budget-concurrency');
        if (cmd.timeoutMs !== undefined)
            policy.requestTimeoutMs = parseIntOption(cmd.timeoutMs, 'timeout-ms');
        if (cmd.maxRetries !== undefined)
            policy.maxRetries = parseIntOption(cmd.maxRetries, 'max-retries');
        const created = createRunContext({
            runsRoot, runDirName,
            ...(cmd.name ? { name: cmd.name } : {}),
            briefMarkdown, planText, planFile: path.resolve(cmd.plan), briefLabel: path.basename(cmd.brief),
            budgetPolicy: policy,
        });
        if (cmd.confirmBy) {
            const confirmed = confirmRunContext(created.runDir, { confirmedBy: cmd.confirmBy, ...(cmd.statement ? { statement: cmd.statement } : {}) });
            print({ ok: true, status: 'frozen', runDir: confirmed.runDir, runId: confirmed.manifest.runId, contextHash: confirmed.context.contextHash, counts: { facts: confirmed.context.facts.length, hardConstraints: confirmed.context.hardConstraints.length, softConstraints: confirmed.context.softConstraints.length, assumptions: confirmed.context.assumptions.length, unknowns: confirmed.context.unknowns.length }, next: `plan-divergence explore --run ${cmd.out} --provider mock` });
            return;
        }
        print({ ok: true, status: 'draft', runDir: created.runDir, runId: created.manifest.runId, contextHash: created.context.contextHash, counts: { facts: created.context.facts.length, hardConstraints: created.context.hardConstraints.length, softConstraints: created.context.softConstraints.length, assumptions: created.context.assumptions.length, unknowns: created.context.unknowns.length }, next: [`由人检查并确认：plan-divergence confirm-context --run ${cmd.out} --by <确认人>`, '确认前 explore 会失败关闭（CONTEXT_NOT_CONFIRMED）'] });
    });
    program
        .command('confirm-context')
        .description('Human confirmation: freeze a draft context snapshot with a named confirmer')
        .requiredOption('--run <dir>', 'run directory')
        .requiredOption('--by <actor>', 'who confirms the facts and constraints')
        .option('--runs-root <dir>', 'runs root', process.cwd())
        .option('--no-approve-all', 'only confirm explicitly listed item IDs')
        .option('--reject-fact <id>', 'reject (remove from frozen baseline) a proposed factId', collect, [])
        .option('--reject-constraint <id>', 'reject a proposed constraintId', collect, [])
        .option('--confirm-fact <id>', 'confirm a specific factId (with --no-approve-all)', collect, [])
        .option('--confirm-hard <id>', 'confirm a specific hard constraintId (with --no-approve-all)', collect, [])
        .option('--confirm-soft <id>', 'confirm a specific soft constraintId (with --no-approve-all)', collect, [])
        .option('--statement <text>', 'confirmation statement')
        .action((raw) => {
        const cmd = raw;
        const opts = { confirmedBy: cmd.by, approveAll: cmd.approveAll !== false };
        if (cmd.rejectFact.length > 0)
            opts.rejectFactIds = cmd.rejectFact;
        if (cmd.rejectConstraint.length > 0)
            opts.rejectConstraintIds = cmd.rejectConstraint;
        if (cmd.confirmFact.length > 0)
            opts.confirmFactIds = cmd.confirmFact;
        if (cmd.confirmHard.length > 0)
            opts.confirmHardConstraintIds = cmd.confirmHard;
        if (cmd.confirmSoft.length > 0)
            opts.confirmSoftConstraintIds = cmd.confirmSoft;
        if (cmd.statement)
            opts.statement = cmd.statement;
        const result = confirmRunContext(cmd.run, opts, { runsRoot: runsRootOf(cmd) });
        print({ ok: true, status: 'frozen', runDir: result.runDir, runId: result.manifest.runId, contextHash: result.context.contextHash, confirmedBy: result.context.confirmation?.confirmedBy, counts: { facts: result.context.facts.length, hardConstraints: result.context.hardConstraints.length, softConstraints: result.context.softConstraints.length }, next: `plan-divergence explore --run ${path.relative(process.cwd(), result.runDir) || '.'} --provider mock` });
    });
    const addModelOptions = (cmd) => cmd
        .option('--provider <name>', 'mock | configured | openai-compatible | anthropic', 'mock')
        .option('--model <name>', 'model id (real providers require this or an env var)')
        .option('--base-url <url>', 'override provider base URL')
        .option('--authorize-real', 'explicit human authorization for remote model calls (may incur cost)', false)
        .option('--seed <n>', 'base random seed (recorded in artifacts)')
        .option('--temperature <n>', 'sampling temperature when the model supports it')
        .option('--runs-root <dir>', 'runs root', process.cwd());
    addModelOptions(program
        .command('explore')
        .description('Run the three independent divergence strategies over the frozen context, then normalize')
        .requiredOption('--run <dir>', 'run directory')
        .option('--force', 're-explore even if a complete candidate set exists (invalidates downstream reviews)', false)
        .option('--repair-attempts <n>', 'max supplement attempts per strategy', '1'))
        .action(async (raw) => {
        const cmd = raw;
        const modelOpts = modelOptionsFrom({ provider: cmd.provider, model: cmd.model, baseUrl: cmd.baseUrl, authorizeReal: cmd.authorizeReal, seed: cmd.seed, temperature: cmd.temperature, force: cmd.force });
        const result = await exploreRun(cmd.run, { ...modelOpts, runsRoot: runsRootOf(cmd), repairAttempts: cmd.repairAttempts === undefined ? 1 : parseIntOption(cmd.repairAttempts, 'repair-attempts') });
        const ok = result.candidateSet.status === 'complete';
        print({ ok, status: result.candidateSet.status, runDir: result.runDir, runId: result.manifest.runId, counts: result.candidateSet.counts, groups: result.candidateSet.groups.map((g) => ({ groupId: g.groupId, candidateIds: g.candidateIds })), candidates: result.candidateSet.candidates.map((c) => ({ candidateId: c.candidateId, strategyId: c.strategyId, title: c.title, group: c.normalizationGroup })), strategies: result.candidateSet.strategyRuns.map((s) => ({ strategyId: s.strategyId, status: s.status, rawCandidateCount: s.rawCandidateCount, validCount: s.validCount, ...(s.error ? { error: s.error } : {}) })), incompleteReason: result.candidateSet.incompleteReason, budget: result.manifest.budget.totals, next: ok ? `plan-divergence review --run ${cmd.run} --provider ${cmd.provider ?? 'mock'}` : '候选不足，阶段标记为 incomplete；检查失败策略或新建运行' });
        if (!ok)
            process.exitCode = ExitCode.INCOMPLETE;
    });
    addModelOptions(program
        .command('review')
        .description('Independent review with the frozen rubric and deterministic portfolio selection')
        .requiredOption('--run <dir>', 'run directory')
        .option('--with-feedback', 're-review with human-recorded feedback (creates a new review/selection version)', false)
        .option('--full-review', 'with --with-feedback: re-review all candidates instead of only feedback-affected candidates', false)
        .option('--repair-attempts <n>', 'max validation-repair calls if review JSON is malformed (default 1, max 4)', '1')
        .option('--force', 're-review even without feedback'))
        .action(async (raw) => {
        const cmd = raw;
        const modelOpts = modelOptionsFrom({ provider: cmd.provider, model: cmd.model, baseUrl: cmd.baseUrl, authorizeReal: cmd.authorizeReal, seed: cmd.seed, temperature: cmd.temperature, force: cmd.force });
        const result = await reviewRun(cmd.run, { ...modelOpts, withFeedback: cmd.withFeedback === true, ...(cmd.fullReview ? { fullReview: true } : {}), ...(cmd.repairAttempts === undefined ? {} : { repairAttempts: parseIntOption(cmd.repairAttempts, 'repair-attempts') }), runsRoot: runsRootOf(cmd) });
        const ok = result.reviewSet.status === 'complete';
        print({ ok, status: result.manifest.status, runDir: result.runDir, reviewVersion: result.reviewSet.version, reviewStatus: result.reviewSet.status, reviewMode: result.reviewSet.reviewMode ?? 'full', reReviewedCandidateIds: result.reviewSet.reReviewedCandidateIds ?? result.reviewSet.reviewOrder, missingCandidateIds: result.reviewSet.missingCandidateIds, verdicts: result.reviewSet.reviews.map((r) => ({ candidateId: r.candidateId, verdict: r.verdict, weightedScore: r.weightedScore })), recommendations: result.selection?.recommendations.map((r) => ({ slot: r.slot, label: r.label, candidateId: r.candidateId, mechanismGroup: r.mechanismGroup, basis: r.selectionBasis })) ?? [], recommendationStatus: result.selection?.recommendationStatus ?? null, deferred: result.selection?.deferred ?? [], rejected: result.selection?.rejected ?? [], selectionHash: result.manifest.selectionHash, next: ok ? '由人选择候选后执行 merge --run <dir> --select <候选ID,...>' : '评审不完整：不可进入组合选择/合并' });
        if (!ok)
            process.exitCode = ExitCode.INCOMPLETE;
    });
    program
        .command('merge')
        .description('Generate a typed PlanDelta, proposed plan and unified diff for human-selected candidates. Never writes the target plan.')
        .requiredOption('--run <dir>', 'run directory')
        .requiredOption('--select <ids>', 'comma-separated candidate IDs chosen by the human, e.g. C01,C04')
        .option('--runs-root <dir>', 'runs root', process.cwd())
        .action((raw) => {
        const cmd = raw;
        const select = cmd.select.split(',').map((s) => s.trim()).filter(Boolean);
        const result = mergeRun(cmd.run, { select, runsRoot: runsRootOf(cmd) }, { throwOnBlocked: false });
        const ok = result.delta.status === 'ready';
        print({ ok, status: result.delta.status, runDir: result.runDir, deltaId: result.delta.deltaId, deltaHash: result.delta.deltaHash, previewHash: result.delta.previewHash, planHash: result.delta.planHash, contextHash: result.delta.contextHash, selectionHash: result.delta.selectionHash, selected: result.delta.humanSelectedCandidateIds, sections: result.delta.sections.map((s) => s.heading), verificationTasks: result.delta.verificationTasks.map((t) => ({ taskId: t.taskId, kind: t.kind, status: t.status })), conflicts: result.delta.conflicts, blockingIssues: result.delta.blockingIssues, files: ok ? { delta: 'plan.delta.json', proposedPlan: 'plan.proposed.md', diff: 'plan.diff', approvalRequest: 'approval-request.json' } : { delta: 'plan.delta.json' }, approvalRequestId: result.approvalRequest?.approvalRequestId ?? null, warnings: result.approvalRequest?.warnings ?? [], note: ok ? '仅生成建议计划与 Diff；未写入目标计划。下一步由人在独立环境审阅并手动合并或走可信批准边界。' : '增量被阻断，未生成审批请求；请处理 conflicts。' });
        if (!ok)
            process.exitCode = ExitCode.BLOCKED;
    });
    program
        .command('feedback')
        .description('Record a human-provided verification result (evidence never promotes to project fact automatically)')
        .requiredOption('--run <dir>', 'run directory')
        .requiredOption('--file <file>', 'JSON file with one feedback input object or an array of them')
        .option('--runs-root <dir>', 'runs root', process.cwd())
        .action((raw) => {
        const cmd = raw;
        const text = readInputFile(cmd.file, 'feedback', 512 * 1024);
        let parsed;
        try {
            parsed = JSON.parse(text);
        }
        catch {
            throw new ValidationError('feedback file is not valid JSON', { file: cmd.file }, 'FEEDBACK_FILE_INVALID');
        }
        const items = Array.isArray(parsed) ? parsed : [parsed];
        if (items.length === 0)
            throw new ValidationError('feedback file contains no records', undefined, 'FEEDBACK_FILE_EMPTY');
        const records = [];
        let last = null;
        for (const item of items) {
            last = recordFeedbackRun(cmd.run, { input: item, channel: 'cli', runsRoot: runsRootOf(cmd) });
            records.push(last.record);
        }
        print({ ok: true, status: 'recorded', runDir: last?.runDir, feedbackCount: last?.manifest.feedbackCount, feedbackHash: last?.manifest.feedbackHash, records: records.map((r) => ({ feedbackId: r.feedbackId, candidateId: r.candidateId, assumptionId: r.assumptionId, status: r.status, recordedBy: r.recordedBy, promotesToFact: r.promotesToFact })), next: 'plan-divergence review --run <dir> --with-feedback --provider <same provider>' });
    });
    program
        .command('status')
        .description('Inspect run stage status, artifact integrity, audit chain and next actions')
        .requiredOption('--run <dir>', 'run directory')
        .option('--runs-root <dir>', 'runs root', process.cwd())
        .action((raw) => {
        const cmd = raw;
        const view = getRunStatus(cmd.run, { runsRoot: runsRootOf(cmd) });
        print({ ok: view.integrity.ok && view.audit.ok, ...view });
        if (!view.integrity.ok || !view.audit.ok)
            process.exitCode = ExitCode.BLOCKED;
    });
    program
        .command('export')
        .description('Export redacted run diagnostics (manifest, artifacts, feedback, audit chain) as one JSON file')
        .requiredOption('--run <dir>', 'run directory')
        .requiredOption('--out <file>', 'output JSON file inside --runs-root')
        .option('--runs-root <dir>', 'runs root', process.cwd())
        .action((raw) => {
        const cmd = raw;
        const root = runsRootOf(cmd);
        const outFile = resolveInsideRoot(root, cmd.out, { label: 'export output' });
        const exported = exportRunDiagnostics(cmd.run, { runsRoot: root });
        atomicWriteJson(outFile, exported);
        print({ ok: true, exported: outFile, runId: exported.manifest?.runId ?? null });
    });
    addModelOptions(program
        .command('creative')
        .description('Creative / Direct / Game Design modes: four-stage protocol, strong single-shot, or dual-track game-design proposals. Never writes or modifies a plan.')
        .requiredOption('--brief <file>', 'creative brief markdown/text file; this is the only required creative input')
        .option('--mode <mode>', 'creative (default four-stage protocol), direct (single strong single-shot call), or game (dual-track game-design workflow: direct + creative)', 'creative')
        .option('--ai-review', 'optional AI审核 for creative/direct/game (2 independent blind AI reviewers score all proposals; 2 extra model calls; off by default)')
        .option('--review-criteria <text>', 'custom AI review criteria, one per line (max 8, each scored 0–10); omit for the default rubric')
        .option('--material <file>', 'optional private raw material (e.g. deleted sentences or unpolished notes); written only to the run directory')
        .option('--name <name>', 'display name for the creative run (defaults to the brief title)')
        .option('--out <dir>', 'creative output directory inside --runs-root (defaults to creative/<runId>)')
        .option('--budget-requests <n>', 'max model requests for this creative run')
        .option('--budget-tokens <n>', 'max total tokens for this creative run')
        .option('--budget-cost-usd <n>', 'strict max estimated USD cost (requires price table)')
        .option('--budget-max-output <n>', 'max output tokens per request')
        .option('--budget-concurrency <n>', 'max concurrent model calls')
        .option('--timeout-ms <n>', 'per-request timeout')
        .option('--max-retries <n>', 'max retries per model call (counted in budget)'))
        .action(async (raw) => {
        const cmd = raw;
        const runsRoot = runsRootOf(cmd);
        const briefMarkdown = readInputFile(cmd.brief, 'brief', 512 * 1024);
        const material = cmd.material ? readInputFile(cmd.material, 'material', 512 * 1024) : undefined;
        const policy = { ...defaultBudgetPolicy() };
        if (cmd.budgetRequests !== undefined)
            policy.maxRequests = parseIntOption(cmd.budgetRequests, 'budget-requests');
        if (cmd.budgetTokens !== undefined)
            policy.maxTotalTokens = parseIntOption(cmd.budgetTokens, 'budget-tokens');
        if (cmd.budgetCostUsd !== undefined)
            policy.maxEstimatedCostUsd = numberOption(cmd.budgetCostUsd, 'budget-cost-usd');
        if (cmd.budgetMaxOutput !== undefined)
            policy.maxOutputTokensPerRequest = parseIntOption(cmd.budgetMaxOutput, 'budget-max-output');
        if (cmd.budgetConcurrency !== undefined)
            policy.maxConcurrency = parseIntOption(cmd.budgetConcurrency, 'budget-concurrency');
        if (cmd.timeoutMs !== undefined)
            policy.requestTimeoutMs = parseIntOption(cmd.timeoutMs, 'timeout-ms');
        if (cmd.maxRetries !== undefined)
            policy.maxRetries = parseIntOption(cmd.maxRetries, 'max-retries');
        const modelOpts = modelOptionsFrom({ provider: cmd.provider, model: cmd.model, baseUrl: cmd.baseUrl, authorizeReal: cmd.authorizeReal, seed: cmd.seed, temperature: cmd.temperature });
        if (cmd.mode !== 'creative' && cmd.mode !== 'direct' && cmd.mode !== 'game')
            throw new Error(`unknown --mode: ${cmd.mode}`);
        if (cmd.mode === 'game') {
            const result = await runGameDesign({
                briefMarkdown,
                ...(material !== undefined ? { material } : {}),
                ...(cmd.name ? { name: cmd.name } : {}),
                ...(cmd.out ? { outDir: path.resolve(runsRoot, cmd.out) } : {}),
                runsRoot,
                provider: modelOpts.provider,
                ...(modelOpts.allowReal ? { allowReal: true } : {}),
                ...(modelOpts.model ? { model: modelOpts.model } : {}),
                ...(modelOpts.baseUrl ? { baseUrl: modelOpts.baseUrl } : {}),
                ...(modelOpts.seed !== undefined ? { seed: modelOpts.seed } : {}),
                ...(cmd.aiReview ? { aiReview: true } : {}),
                ...(cmd.reviewCriteria && cmd.reviewCriteria.trim() ? { reviewCriteria: cmd.reviewCriteria } : {}),
                budgetPolicy: policy,
            });
            print({
                ok: true,
                mode: 'game',
                status: result.status,
                runId: result.runId,
                runDir: result.runDir,
                name: result.name,
                provider: result.provider,
                model: result.model,
                realCalls: result.realCalls,
                materialProvided: result.materialProvided,
                counts: { directFinalists: result.direct.finalists.length, creativeFinalists: result.creative.finalists.length, totalRequests: result.totalRequests, reviewers: result.review?.reviewerCount ?? 0 },
                tracks: {
                    direct: { runId: result.direct.runId, finalists: result.direct.finalists, budget: result.direct.budget },
                    creative: { runId: result.creative.runId, finalists: result.creative.finalists, budget: result.creative.budget },
                },
                artifacts: result.artifacts,
                aiReview: result.review ? { enabled: true, domain: result.review.domain, rubric: result.review.rubric, totalMax: result.review.totalMax, topPick: result.review.topPick, topPickTitle: result.review.topPickTitle, ranking: result.review.ranking, aggregates: result.review.aggregates, reviewers: result.review.reviewers.map((r) => ({ reviewer: r.reviewer, prompt: r.prompt, topPick: r.topPick, mostSurprising: r.mostSurprising, mostOverhyped: r.mostOverhyped, scores: r.scores })) } : { enabled: false },
                ...(result.reviewError ? { reviewError: result.reviewError } : {}),
                note: !result.realCalls ? '当前为离线 Mock：内容仅演示协议与结构，不代表真实模型创意或评审水平；使用 --provider 与 --authorize-real 才会进行真实模型调用。' : '游戏玩法设计双轨模式（含可选 AI 审核）仅生成创意提案与参考性评审，不试玩、不验证、不写正式计划、不构成执行授权。',
            });
            return;
        }
        const result = await runCreative({
            briefMarkdown,
            mode: cmd.mode === 'direct' ? 'direct' : 'creative',
            ...(material !== undefined ? { material } : {}),
            ...(cmd.name ? { name: cmd.name } : {}),
            ...(cmd.out ? { outDir: path.resolve(runsRoot, cmd.out) } : {}),
            runsRoot,
            provider: modelOpts.provider,
            ...(modelOpts.allowReal ? { allowReal: true } : {}),
            ...(modelOpts.model ? { model: modelOpts.model } : {}),
            ...(modelOpts.baseUrl ? { baseUrl: modelOpts.baseUrl } : {}),
            ...(modelOpts.seed !== undefined ? { seed: modelOpts.seed } : {}),
            ...(cmd.aiReview ? { aiReview: true } : {}),
            ...(cmd.reviewCriteria && cmd.reviewCriteria.trim() ? { reviewCriteria: cmd.reviewCriteria } : {}),
            budgetPolicy: policy,
        });
        print({
            ok: true,
            mode: result.mode,
            status: result.status,
            runId: result.runId,
            runDir: result.runDir,
            name: result.name,
            provider: result.review?.provider ?? result.provider,
            model: result.review?.model ?? result.model,
            realCalls: Boolean(result.realCalls || result.review?.realCalls),
            materialProvided: result.materialProvided,
            counts: { seeds: result.seeds.length, hybrids: result.hybrids.length, critiques: result.critiques.length, finalists: result.finalists.length, totalRequests: result.budget.requests + (result.review?.budget.requests ?? 0), reviewers: result.review?.reviewerCount ?? 0 },
            finalists: result.finalists,
            artifacts: result.artifacts,
            budget: result.budget,
            ...(result.review ? { aiReview: { enabled: true, rubric: result.review.rubric, totalMax: result.review.totalMax, topPick: result.review.topPick, topPickTitle: result.review.topPickTitle, ranking: result.review.ranking, aggregates: result.review.aggregates, reviewers: result.review.reviewers } } : { aiReview: { enabled: false } }),
            ...(result.reviewError ? { reviewError: result.reviewError } : {}),
            note: !result.realCalls ? '当前为离线 Mock：内容仅演示协议与结构，不代表真实模型创意水平；使用 --provider 与 --authorize-real 才会进行真实模型调用。' : result.mode === 'direct' ? 'Direct Mode 仅生成创意提案与试点建议，不写正式计划、不构成执行授权。' : 'Creative Mode 仅生成创意提案与试点建议，不写正式计划、不构成执行授权。',
        });
    });
    program
        .command('version')
        .description('Print CLI version')
        .action(() => print({ name: 'plan-divergence', version: CLI_VERSION, schemaVersion: '1.0.0', rubricVersion: '1.0.0' }));
    // Evaluation commands live in src/evals/cli.ts and operate on the same run engine.
    runEvalCli(program);
    return program;
}
export async function main(argv = process.argv) {
    const program = buildProgram();
    try {
        await program.parseAsync(argv);
    }
    catch (error) {
        const payload = toErrorPayload(error);
        process.stderr.write(`${JSON.stringify(payload)}\n`);
        process.exitCode = error instanceof PlanDivergenceError ? error.exitCode : ExitCode.GENERAL;
    }
}
const invokedDirectly = process.argv[1] ? path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')) : false;
// On Windows import.meta.url pathname starts with a slash (/D:/...); also allow stale shims by always running when imported as bin.
const isMain = invokedDirectly || (process.argv[1] ?? '').replace(/\\/g, '/').endsWith('/dist/cli/index.js') || (process.argv[1] ?? '').replace(/\\/g, '/').endsWith('/dist/cli/index');
if (isMain) {
    void main();
}
//# sourceMappingURL=index.js.map