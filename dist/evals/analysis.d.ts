export declare const EVAL_ARMS: readonly ["A", "B", "C"];
export type EvalArm = (typeof EVAL_ARMS)[number];
export interface EvalDisplaySlot {
    slotIndex: 1 | 2 | 3;
    title: string;
    mechanism: string;
    rationale: string;
    assumptions: string[];
    experiment: string;
    evidence: string[];
    passCriteria: string[];
    stopSignal: string[];
    benefits: string[];
    tradeoffs: string[];
    risks: string[];
}
export interface EvalDisplay {
    planMarkdown: string;
    slots: EvalDisplaySlot[];
}
export interface EvalRunUsage {
    totalTokens: number | null;
    inputTokens: number | null;
    outputTokens: number | null;
    costUsd: number | null;
    requests: number;
    retries: number;
    allUsageKnown: boolean;
    costStatus: string;
}
export interface EvalRunRecord {
    taskId: string;
    category: string;
    arm: EvalArm;
    rep: number;
    runId: string;
    status: 'ok' | 'failed' | 'incomplete';
    provider: string;
    model: string;
    output: EvalDisplay;
    usage: EvalRunUsage;
    error?: string;
    startedAt?: string;
    finishedAt?: string;
}
export interface EvalSlotRating {
    taskId: string;
    arm: EvalArm;
    rep: number;
    slotIndex: 1 | 2 | 3;
    usefulness: number | null;
    validDirection: boolean;
    unlabeledFactClaims: number | null;
}
export interface TaskArmStats {
    taskId: string;
    arm: EvalArm;
    reps: number;
    medianEffectiveDirections: number;
    medianTop3UsefulRate: number;
    usefulRecommendations: number;
    totalTokens: number | null;
    totalCostUsd: number | null;
    totalRequests: number;
    coverageComplete: boolean;
    unlabeledFactClaims: number | null;
    runSuccesses: number;
    runCount: number;
}
export declare function median(values: readonly number[]): number;
export declare function quantile(sorted: readonly number[], q: number): number;
export declare function ratingKey(taskId: string, arm: EvalArm, rep: number, slotIndex: number): string;
export declare function computeTaskArmStats(runs: readonly EvalRunRecord[], ratings: readonly EvalSlotRating[], reps: number): TaskArmStats[];
export interface BootstrapOptions {
    resamples?: number;
    seed?: number | string;
    gainMinPoints?: number;
    costRatioUpperForGain?: number;
    costRatioMaxForSavings?: number;
    nonInferiorityMinPoints?: number;
    minValidShare?: number;
    minComparableTasks?: number;
    quantiles?: [number, number];
}
export interface BootstrapTaskInput {
    taskId: string;
    bRate: number;
    cRate: number;
    bCostUsd: number | null;
    bUseful: number;
    cCostUsd: number | null;
    cUseful: number;
    comparable: boolean;
}
export interface GateBResult {
    status: 'pass' | 'fail' | 'insufficient_evidence';
    comparableTasks: number;
    requiredComparableTasks: number;
    pointUsefulnessDiff: number | null;
    pointCostRatio: number | null;
    interval: {
        diffLow: number;
        diffHigh: number;
        ratioLow: number;
        ratioHigh: number;
    } | null;
    validSampleShare: number;
    criterion1: boolean;
    criterion2: boolean;
    detail: string;
}
/**
 * Paired cluster bootstrap by task (resampling whole tasks) for Gate B.
 * Two simultaneous 97.5% intervals (quantiles 0.0125 / 0.9875) cover the two
 * primary metrics; a criterion only counts as supported when its interval
 * bound is on the required side, never from a non-significant difference.
 */
export declare function bootstrapGateB(tasks: readonly BootstrapTaskInput[], options?: BootstrapOptions): GateBResult;
export interface GateResult {
    status: 'pass' | 'fail' | 'insufficient_evidence' | 'not_evaluated' | 'pending_independent_review';
    detail: string;
    metrics?: Record<string, unknown>;
}
export interface TaskComparison {
    taskId: string;
    category: string;
    gateACondition: boolean | null;
    budgetComparable: boolean | null;
    modelComparable: boolean | null;
    tokenRelativeDiffBvsC: number | null;
    C_unlabeledFactClaims: number | null;
    A?: TaskArmStats;
    B?: TaskArmStats;
    C?: TaskArmStats;
}
export interface EvaluationReport {
    reportVersion: '1.0.0';
    generatedAt: string;
    protocolId: string | null;
    protocolRole: 'poc' | 'formal' | 'other';
    evidenceType: 'mock_only' | 'real' | 'mixed' | 'none';
    ratingsProvided: boolean;
    ratingCoverageComplete: boolean;
    reps: number;
    runCount: number;
    runsByArm: Record<EvalArm, number>;
    failedRuns: number;
    tasks: TaskComparison[];
    gates: {
        A: GateResult;
        B: GateResult;
        C: GateResult;
        D: GateResult;
        E: GateResult;
    };
    bootstrapB?: GateBResult;
    interRaterAgreement?: InterRaterAgreement;
    overall: {
        recommendation: string;
        statement: string;
    };
    limitations: string[];
}
export interface AnalyzeOptions {
    protocolId?: string | null;
    protocolRole?: 'poc' | 'formal' | 'other';
    reps?: number;
    resamples?: number;
    seed?: number;
    gainMinPoints?: number;
    costRatioUpperForGain?: number;
    costRatioMaxForSavings?: number;
    nonInferiorityMinPoints?: number;
    minComparableTasks?: number;
    minValidShare?: number;
    comparabilityMaxRelativeTokenDiff?: number;
    /** Raw ratings from independent reviewers (not adjudicated); used only for agreement metrics. */
    reviewerRatings?: ReviewerRatings[];
    /** Attestations supplied by independent humans; absent means not attested. */
    attestations?: {
        gateD?: boolean;
        gateE?: boolean;
        independentSignoff?: boolean;
    };
}
export interface ReviewerRatings {
    reviewerId: string;
    ratings: readonly EvalSlotRating[];
}
export interface InterRaterAgreement {
    reviewerIds: string[];
    totalKeys: number;
    comparedKeys: number;
    missingKeys: number;
    usefulnessThresholdDisagreements: number;
    validDirectionDisagreements: number;
    unlabeledFactClaimsDisagreements: number;
    disagreementKeys: number;
    disagreementRate: number;
    usefulnessAgreementRate: number;
    usefulnessKappa: number | null;
    validDirectionAgreementRate: number;
    validDirectionKappa: number | null;
    adjudicationRequiredKeys: string[];
}
/**
 * Agreement metrics for two (or more) independent blind reviewers. Only keys
 * rated by every reviewer are compared; missing ratings are reported
 * separately and never silently treated as agreement. Adjudication is
 * required when the usefulness ≥4 threshold, valid-direction judgement or
 * unlabeled-fact-claim count differs.
 */
export declare function computeInterRaterAgreement(reviewers: readonly ReviewerRatings[]): InterRaterAgreement | null;
/** Main analysis: A/B/C gates from run records + blind ratings. Missing ratings never count as pass. */
export declare function analyzeEvaluation(runs: readonly EvalRunRecord[], ratings: readonly EvalSlotRating[], options?: AnalyzeOptions): EvaluationReport;
/** Build reproducible blind packets: arm labels and provenance are stripped; mapping stays in a private file. */
export declare function buildBlindPackets(runs: readonly EvalRunRecord[], seed?: number): {
    packets: Array<{
        itemId: string;
        taskId: string;
        slots: EvalDisplaySlot[];
    }>;
    mapping: Record<string, {
        taskId: string;
        arm: EvalArm;
        rep: number;
        runId: string;
    }>;
};
export declare function renderReportMarkdown(report: EvaluationReport): string;
