/**
 * Error taxonomy and process exit codes.
 * Every failure surfaced to a caller carries a stable machine code, so the CLI,
 * the SDK and DSH tools can distinguish "blocked" from "invalid" from "budget".
 */

export const ExitCode = {
  OK: 0,
  GENERAL: 1,
  USAGE: 2,
  VALIDATION: 3,
  BLOCKED: 4,
  BUDGET: 5,
  AUTHORIZATION: 6,
  INCOMPLETE: 7,
  PROVIDER: 8,
} as const

export type ExitCodeValue = (typeof ExitCode)[keyof typeof ExitCode]

export class PlanDivergenceError extends Error {
  readonly code: string
  readonly exitCode: ExitCodeValue
  readonly details?: unknown

  constructor(code: string, message: string, exitCode: ExitCodeValue = ExitCode.GENERAL, details?: unknown) {
    super(message)
    this.name = new.target.name
    this.code = code
    this.exitCode = exitCode
    this.details = details
  }

  toJSON(): { code: string; message: string; exitCode: number; details?: unknown } {
    return { code: this.code, message: this.message, exitCode: this.exitCode, ...(this.details === undefined ? {} : { details: this.details }) }
  }
}

export class ValidationError extends PlanDivergenceError {
  constructor(message: string, details?: unknown, code = 'VALIDATION_FAILED') {
    super(code, message, ExitCode.VALIDATION, details)
  }
}

export class NotFoundError extends PlanDivergenceError {
  constructor(message: string, details?: unknown) {
    super('NOT_FOUND', message, ExitCode.VALIDATION, details)
  }
}

export class ConflictError extends PlanDivergenceError {
  constructor(code: string, message: string, details?: unknown) {
    super(code, message, ExitCode.BLOCKED, details)
  }
}

export class AuthorizationError extends PlanDivergenceError {
  constructor(code: string, message: string, details?: unknown) {
    super(code, message, ExitCode.AUTHORIZATION, details)
  }
}

export class BudgetExceededError extends PlanDivergenceError {
  constructor(code: string, message: string, details?: unknown) {
    super(code, message, ExitCode.BUDGET, details)
  }
}

export class ProviderError extends PlanDivergenceError {
  constructor(code: string, message: string, details?: unknown) {
    super(code, message, ExitCode.PROVIDER, details)
  }
}

export class IncompleteError extends PlanDivergenceError {
  constructor(message: string, details?: unknown) {
    super('INCOMPLETE', message, ExitCode.INCOMPLETE, details)
  }
}

export class StorageError extends PlanDivergenceError {
  constructor(code: string, message: string, details?: unknown) {
    super(code, message, ExitCode.GENERAL, details)
  }
}

export function toErrorPayload(error: unknown): { ok: false; status: 'error'; error: { code: string; message: string; exitCode: number; details?: unknown } } {
  if (error instanceof PlanDivergenceError) {
    return { ok: false, status: 'error', error: error.toJSON() }
  }
  const message = error instanceof Error ? error.message : String(error)
  return { ok: false, status: 'error', error: { code: 'INTERNAL_ERROR', message, exitCode: ExitCode.GENERAL } }
}
