/**
 * Best-effort secret detection used before remote transmission, artifact
 * persistence and logging. This lowers risk; it does not prove the absence of
 * sensitive data and is documented as such.
 */
export interface SecretFinding {
    kind: string;
    line: number;
}
export declare function scanForSecrets(text: string): SecretFinding[];
/** Throw without echoing the matched secret. */
export declare function assertNoSecrets(text: string, label: string): void;
export declare function redactText(text: string): string;
export declare function redactDeep(value: unknown, depth?: number): unknown;
/**
 * Read a credential from the environment. Values are never logged, persisted
 * or included in errors; only the variable name is reported by diagnostics.
 */
export declare function resolveEnvCredential(env: NodeJS.ProcessEnv, names: readonly string[]): {
    value: string | null;
    source: string | null;
};
