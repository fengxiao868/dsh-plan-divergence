import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { parseBriefMarkdown } from '../domain/context/brief-parser.js';
import { ValidationError } from '../domain/shared/errors.js';
/** Package root works from both src/** (vitest) and dist/** (built CLI). */
export function packageRoot() {
    return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
}
export const EvalTaskSchema = z.object({
    taskId: z.string().regex(/^(FT|PT)-\d{2}$/),
    category: z.enum(['功能规划', '架构重构', '数据迁移', '风险与运维规划']),
    title: z.string().min(1),
    keyRisks: z.array(z.string().min(1)).min(1),
    successCriteria: z.array(z.string().min(1)).min(1),
    briefMarkdown: z.string().min(1),
    planMarkdown: z.string(),
    synthetic: z.boolean(),
    fixtureVersion: z.string(),
});
export function loadTasks(tasksDir) {
    const dir = path.resolve(tasksDir);
    const indexFile = path.join(dir, 'index.json');
    if (!fs.existsSync(indexFile))
        throw new ValidationError(`eval task index not found: ${indexFile}`, undefined, 'EVAL_TASKS_MISSING');
    let ids;
    try {
        ids = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
    }
    catch {
        throw new ValidationError(`eval task index is not valid JSON: ${indexFile}`, undefined, 'EVAL_TASKS_INVALID');
    }
    if (!Array.isArray(ids) || ids.some((i) => typeof i !== 'string'))
        throw new ValidationError('eval task index must be an array of task IDs', undefined, 'EVAL_TASKS_INVALID');
    const tasks = [];
    for (const id of ids) {
        const file = path.join(dir, `${id}.json`);
        if (!fs.existsSync(file))
            throw new ValidationError(`eval task file missing: ${id}`, { file }, 'EVAL_TASK_MISSING');
        const parsed = EvalTaskSchema.safeParse(JSON.parse(fs.readFileSync(file, 'utf8')));
        if (!parsed.success)
            throw new ValidationError(`eval task ${id} failed schema validation`, parsed.error.issues.slice(0, 5), 'EVAL_TASK_INVALID');
        // Fail early if the structured brief does not parse; tasks must be ready before a run.
        parseBriefMarkdown(parsed.data.briefMarkdown, parsed.data.title);
        tasks.push(parsed.data);
    }
    const unique = new Set(tasks.map((t) => t.taskId));
    if (unique.size !== tasks.length)
        throw new ValidationError('duplicate taskId in eval task set', undefined, 'EVAL_TASK_DUPLICATE');
    return tasks;
}
export const PROTOCOL_PATH_DEFAULT = 'evals/protocol/formal-protocol.v1.json';
export const RUBRIC_PATH_DEFAULT = 'evals/rubrics/human-usefulness.v1.json';
export const PILOT_TASKS_DEFAULT = 'evals/pilot-tasks';
export const FORMAL_TASKS_DEFAULT = 'evals/formal-tasks';
export function resolvePackagePath(relOrAbs) {
    return path.isAbsolute(relOrAbs) ? relOrAbs : path.resolve(packageRoot(), relOrAbs);
}
//# sourceMappingURL=tasks.js.map