import { type FeedbackBatch, type FeedbackInput, type FeedbackRecord } from '../contracts/feedback.js';
import type { CandidateSet } from '../contracts/candidate.js';
import type { ContextSnapshot } from '../contracts/context.js';
export interface CreateFeedbackInput extends FeedbackInput {
    runId: string;
    contextHash: string;
    recordedAt?: string;
    channel?: 'cli' | 'host-human' | 'manual';
    candidateSet?: CandidateSet;
    context?: ContextSnapshot;
}
/** Create a sealed feedback record. Feedback is human-recorded evidence and never promotes to fact. */
export declare function createFeedbackRecord(raw: CreateFeedbackInput): FeedbackRecord;
export declare function verifyFeedbackRecord(record: FeedbackRecord): boolean;
export declare function feedbackFile(runDir: string): string;
export declare function appendFeedbackRecord(runDir: string, record: FeedbackRecord): void;
export declare function loadFeedbackRecords(runDir: string): FeedbackRecord[];
export declare function buildFeedbackBatch(records: readonly FeedbackRecord[], runId: string, contextHash: string): FeedbackBatch;
/** Records that should trigger re-review: those with a concrete status or a pending verification action. */
export declare function affectedFeedback(records: readonly FeedbackRecord[]): FeedbackRecord[];
export declare function appendOnlyJsonlLine(file: string, value: unknown): void;
