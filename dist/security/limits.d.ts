/**
 * Configurable resource limits for local inputs, artifacts, feedback records
 * and diagnostics exports (NFR-09). Limits are byte sizes (UTF-8) and can be
 * overridden per call (programmatic/SDK) or through the listed environment
 * variables for CLI/plugin deployments. Invalid values fail closed.
 */
export interface ResourceLimits {
    maxBriefBytes: number;
    maxPlanBytes: number;
    maxArtifactBytes: number;
    maxTextArtifactBytes: number;
    maxFeedbackRecordBytes: number;
    maxExportBytes: number;
}
export declare const DEFAULT_RESOURCE_LIMITS: Readonly<ResourceLimits>;
export declare const RESOURCE_LIMIT_ENV: Readonly<Record<keyof ResourceLimits, string>>;
/** Resolve limits from defaults, then environment (if present), then explicit overrides. */
export declare function resolveResourceLimits(overrides?: Partial<ResourceLimits>, env?: NodeJS.ProcessEnv): ResourceLimits;
export declare function byteLengthOf(text: string): number;
export declare function assertTextWithinLimit(text: string, label: string, limit: number, code?: string): void;
export declare function assertJsonWithinLimit(value: unknown, label: string, limit: number, code?: string): void;
