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
export { createContextDraft, confirmContext, verifyContextSnapshot, assertContextUsable, assertPlanMatchesSnapshot, buildPromptContext, computeContextHash, resealContext, type CreateContextInput, type ContextVerification, } from './domain/context/service.js';
export { runDivergence, type DivergeOptions, type DivergeResult, type StrategyOutcome } from './domain/divergence/service.js';
export { normalizeCandidates, verifyCandidateSet, NORMALIZATION_POLICY, REQUIRED_MINIMUM_CANDIDATES, TARGET_MAXIMUM_CANDIDATES, type NormalizeOptions } from './domain/normalize/service.js';
export { RUBRIC, RUBRIC_VERSION, DIMENSION_WEIGHTS, computeWeightedScore, enforceReviewPolicy } from './domain/evaluate/rubric.js';
export { runReview, verifyReviewSet, seededShuffle, seededRandom, feedbackHashOf, reviewerCandidateView, type RunReviewOptions } from './domain/evaluate/service.js';
export { selectPortfolio, verifySelection, buildSelectionCore, computeSelectionHash, type SelectOptions } from './domain/select/service.js';
export { unifiedDiff } from './domain/merge/diff.js';
export { renderCandidateSection, renderAppendix, composeProposedPlan, PLAN_BLOCK_BEGIN, PLAN_BLOCK_END } from './domain/merge/renderer.js';
export { mergePlan, composeDeltaArtifact, verifyDeltaArtifact, buildApprovalRequest, verifyApprovalRequest, approvalRequestMatchesDelta, type MergeOptions } from './domain/merge/service.js';
export { createFeedbackRecord, verifyFeedbackRecord, appendFeedbackRecord, loadFeedbackRecords, buildFeedbackBatch, affectedFeedback, type CreateFeedbackInput } from './domain/feedback/service.js';
export { estimateTokens, BudgetManager, type BudgetEstimate, type CallModelResult } from './orchestration/budget.js';
export { buildClient, parseModelJson, parsePricing, type ClientBuildOptions, type BuiltClient, type ProviderSelector } from './gateway/factory.js';
export { MockLLMClient } from './gateway/mock.js';
export { OpenAICompatibleClient, type OpenAICompatibleConfig } from './gateway/adapters/openai-compatible.js';
export { AnthropicClient, type AnthropicConfig } from './gateway/adapters/anthropic.js';
export { AuditLog, verifyAuditLog, readAuditLog, writeAuditCheckpoint, readAuditCheckpoint, computeAuditEntryHash } from './storage/audit-log.js';
export { initRun, openRun, saveManifest, readRunArtifact, writeArtifact, writeTextArtifact, acquireRunLock, withRunLock, setStage, RunManifestSchema, type RunManifest, type StageName, } from './storage/run-store.js';
export { assertNoSecrets, scanForSecrets, redactText, redactDeep, resolveEnvCredential } from './security/secrets.js';
export { assertNoLinksBelow, resolveInsideRoot, isPathInside, atomicWriteFile, atomicWriteJson, ensureDir } from './security/paths.js';
export { DEFAULT_RESOURCE_LIMITS, RESOURCE_LIMIT_ENV, resolveResourceLimits, type ResourceLimits } from './security/limits.js';
export { ALL_PROMPTS, getPrompt, DIVERGE_PROMPTS, REVIEW_PROMPT, PROMPT_VERSION, type PromptTemplate } from './prompts/index.js';
export { createRunContext, confirmRunContext, exploreRun, reviewRun, mergeRun, recordFeedbackRun, getRunStatus, exportRunDiagnostics, type CreateRunOptions, type ConfirmRunInput, type ExploreOptions, type ReviewOptions, type RunStatusView, } from './orchestration/pipeline.js';
export { runCreative, runCreativeReviewForExistingRun, type CreativeOptions, type CreativeRunResult, type CreativeArtifacts, type CreativeStageName, type CreativeMode, type CreativeReviewExistingOptions, type CreativeReviewExistingResult, type CreativePromptRecord, type CreativeStageRecord, } from './creative/service.js';
export { runGameDesign, runGameDesignReviewForExistingRun, type GameDesignOptions, type GameDesignRunResult, type GameDesignArtifacts, type GameDesignReviewExistingOptions, type GameDesignReviewExistingResult, } from './creative/game.js';
export { runGameDesignReview, type GameDesignReviewResult, type GameReviewOptions, type GameReviewInputFinalist, type GameReviewReviewer, type GameReviewScore, type GameReviewerResult, type GameReviewAggregate, type GameReviewWillingness, type GameReviewAnonCandidate, type GameReviewCriterion, type GameReviewRubric, type GameReviewRubricPreset, type GameReviewDomain, } from './creative/game-review.js';
export { CREATIVE_PROMPTS, CREATIVE_SEED_PROMPT, CREATIVE_HYBRID_PROMPT, CREATIVE_CRITIQUE_PROMPT, CREATIVE_FINALIZE_PROMPT, CREATIVE_DIRECT_PROMPT, type CreativePromptTemplate } from './creative/prompts.js';
export { CreativeLensSchema, CreativeSeedSchema, CreativeSeedEnvelopeSchema, CreativeHybridSchema, CreativeHybridEnvelopeSchema, CreativeCritiqueSchema, CreativeCritiqueEnvelopeSchema, CreativeFinalistSchema, CreativeFinalistEnvelopeSchema, CreativeDirectIdeaSchema, CreativeDirectEnvelopeSchema, checkCreativeEnvelope, type CreativeLens, type CreativeSeed, type CreativeSeedEnvelope, type CreativeHybrid, type CreativeHybridEnvelope, type CreativeCritique, type CreativeCritiqueEnvelope, type CreativeFinalist, type CreativeFinalistEnvelope, type CreativeDirectIdea, type CreativeDirectEnvelope, } from './creative/schemas.js';
