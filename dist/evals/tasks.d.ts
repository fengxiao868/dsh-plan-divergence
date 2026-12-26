import { z } from 'zod';
/** Package root works from both src/** (vitest) and dist/** (built CLI). */
export declare function packageRoot(): string;
export declare const EvalTaskSchema: z.ZodObject<{
    taskId: z.ZodString;
    category: z.ZodEnum<{
        功能规划: "功能规划";
        架构重构: "架构重构";
        数据迁移: "数据迁移";
        风险与运维规划: "风险与运维规划";
    }>;
    title: z.ZodString;
    keyRisks: z.ZodArray<z.ZodString>;
    successCriteria: z.ZodArray<z.ZodString>;
    briefMarkdown: z.ZodString;
    planMarkdown: z.ZodString;
    synthetic: z.ZodBoolean;
    fixtureVersion: z.ZodString;
}, z.core.$strip>;
export type EvalTask = z.infer<typeof EvalTaskSchema>;
export declare function loadTasks(tasksDir: string): EvalTask[];
export declare const PROTOCOL_PATH_DEFAULT = "evals/protocol/formal-protocol.v1.json";
export declare const RUBRIC_PATH_DEFAULT = "evals/rubrics/human-usefulness.v1.json";
export declare const PILOT_TASKS_DEFAULT = "evals/pilot-tasks";
export declare const FORMAL_TASKS_DEFAULT = "evals/formal-tasks";
export declare function resolvePackagePath(relOrAbs: string): string;
