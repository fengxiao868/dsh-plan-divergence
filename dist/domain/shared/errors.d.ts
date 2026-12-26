/**
 * Error taxonomy and process exit codes.
 * Every failure surfaced to a caller carries a stable machine code, so the CLI,
 * the SDK and DSH tools can distinguish "blocked" from "invalid" from "budget".
 */
export declare const ExitCode: {
    readonly OK: 0;
    readonly GENERAL: 1;
    readonly USAGE: 2;
    readonly VALIDATION: 3;
    readonly BLOCKED: 4;
    readonly BUDGET: 5;
    readonly AUTHORIZATION: 6;
    readonly INCOMPLETE: 7;
    readonly PROVIDER: 8;
};
export type ExitCodeValue = (typeof ExitCode)[keyof typeof ExitCode];
export declare class PlanDivergenceError extends Error {
    readonly code: string;
    readonly exitCode: ExitCodeValue;
    readonly details?: unknown;
    constructor(code: string, message: string, exitCode?: ExitCodeValue, details?: unknown);
    toJSON(): {
        code: string;
        message: string;
        exitCode: number;
        details?: unknown;
    };
}
export declare class ValidationError extends PlanDivergenceError {
    constructor(message: string, details?: unknown, code?: string);
}
export declare class NotFoundError extends PlanDivergenceError {
    constructor(message: string, details?: unknown);
}
export declare class ConflictError extends PlanDivergenceError {
    constructor(code: string, message: string, details?: unknown);
}
export declare class AuthorizationError extends PlanDivergenceError {
    constructor(code: string, message: string, details?: unknown);
}
export declare class BudgetExceededError extends PlanDivergenceError {
    constructor(code: string, message: string, details?: unknown);
}
export declare class ProviderError extends PlanDivergenceError {
    constructor(code: string, message: string, details?: unknown);
}
export declare class IncompleteError extends PlanDivergenceError {
    constructor(message: string, details?: unknown);
}
export declare class StorageError extends PlanDivergenceError {
    constructor(code: string, message: string, details?: unknown);
}
export declare function toErrorPayload(error: unknown): {
    ok: false;
    status: 'error';
    error: {
        code: string;
        message: string;
        exitCode: number;
        details?: unknown;
    };
};
