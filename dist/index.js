/**
 * PlanDivergence SDK — stable, typed host-independent surface.
 * Embedders use these exports to drive context, divergence, review, selection,
 * human-gated delta generation and feedback. The trusted application boundary
 * lives under the separate `plan-divergence/trusted-apply` export and is never
 * imported by this module or by the DSH plugin.
 */
export * from './domain/contracts/index.js';
export * from './domain/shared/errors.js';
export { canonicalize, hashArtifact, hashText, sha256Hex } from './domain/shared/canonical.js';
export { newId, nowIso, derivedId } from './domain/shared/ids.js';
export { textSimilarity, normalizeText, tokenSet, jaccard, tokenCosine } from './domain/shared/text-similarity.js';
export { parseBriefMarkdown, renderBriefMarkdown } from './domain/context/brief-parser.js';
export { createContextDraft, confirmContext, verifyContextSnapshot, assertContextUsable, assertPlanMatchesSnapshot, buildPromptContext, computeContextHash, resealContext, } from './domain/context/service.js';
export { runDivergence } from './domain/divergence/service.js';
export { normalizeCandidates, verifyCandidateSet, NORMALIZATION_POLICY, REQUIRED_MINIMUM_CANDIDATES, TARGET_MAXIMUM_CANDIDATES } from './domain/normalize/service.js';
export { RUBRIC, RUBRIC_VERSION, DIMENSION_WEIGHTS, computeWeightedScore, enforceReviewPolicy } from './domain/evaluate/rubric.js';
export { runReview, verifyReviewSet, seededShuffle, seededRandom, feedbackHashOf, reviewerCandidateView } from './domain/evaluate/service.js';
export { selectPortfolio, verifySelection, buildSelectionCore, computeSelectionHash } from './domain/select/service.js';
export { unifiedDiff } from './domain/merge/diff.js';
export { renderCandidateSection, renderAppendix, composeProposedPlan, PLAN_BLOCK_BEGIN, PLAN_BLOCK_END } from './domain/merge/renderer.js';
export { mergePlan, composeDeltaArtifact, verifyDeltaArtifact, buildApprovalRequest, verifyApprovalRequest, approvalRequestMatchesDelta } from './domain/merge/service.js';
export { createFeedbackRecord, verifyFeedbackRecord, appendFeedbackRecord, loadFeedbackRecords, buildFeedbackBatch, affectedFeedback } from './domain/feedback/service.js';
export { estimateTokens, BudgetManager } from './orchestration/budget.js';
export { buildClient, parseModelJson, parsePricing } from './gateway/factory.js';
export { MockLLMClient } from './gateway/mock.js';
export { OpenAICompatibleClient } from './gateway/adapters/openai-compatible.js';
export { AnthropicClient } from './gateway/adapters/anthropic.js';
export { AuditLog, verifyAuditLog, readAuditLog, writeAuditCheckpoint, readAuditCheckpoint, computeAuditEntryHash } from './storage/audit-log.js';
export { initRun, openRun, saveManifest, readRunArtifact, writeArtifact, writeTextArtifact, acquireRunLock, withRunLock, setStage, RunManifestSchema, } from './storage/run-store.js';
export { assertNoSecrets, scanForSecrets, redactText, redactDeep, resolveEnvCredential } from './security/secrets.js';
export { assertNoLinksBelow, resolveInsideRoot, isPathInside, atomicWriteFile, atomicWriteJson, ensureDir } from './security/paths.js';
export { DEFAULT_RESOURCE_LIMITS, RESOURCE_LIMIT_ENV, resolveResourceLimits } from './security/limits.js';
export { ALL_PROMPTS, getPrompt, DIVERGE_PROMPTS, REVIEW_PROMPT, PROMPT_VERSION } from './prompts/index.js';
export { createRunContext, confirmRunContext, exploreRun, reviewRun, mergeRun, recordFeedbackRun, getRunStatus, exportRunDiagnostics, } from './orchestration/pipeline.js';
export { runCreative, runCreativeReviewForExistingRun, } from './creative/service.js';
export { runGameDesign, runGameDesignReviewForExistingRun, } from './creative/game.js';
export { runGameDesignReview, } from './creative/game-review.js';
export { CREATIVE_PROMPTS, CREATIVE_SEED_PROMPT, CREATIVE_HYBRID_PROMPT, CREATIVE_CRITIQUE_PROMPT, CREATIVE_FINALIZE_PROMPT, CREATIVE_DIRECT_PROMPT } from './creative/prompts.js';
export { CreativeLensSchema, CreativeSeedSchema, CreativeSeedEnvelopeSchema, CreativeHybridSchema, CreativeHybridEnvelopeSchema, CreativeCritiqueSchema, CreativeCritiqueEnvelopeSchema, CreativeFinalistSchema, CreativeFinalistEnvelopeSchema, CreativeDirectIdeaSchema, CreativeDirectEnvelopeSchema, checkCreativeEnvelope, } from './creative/schemas.js';
//# sourceMappingURL=index.js.map