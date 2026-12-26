import { type BriefInput } from '../contracts/context.js';
/**
 * Deterministic parser for the structured brief markdown format documented in
 * README. No model is involved: converting a brief into proposed facts and
 * constraints must not depend on an LLM, and every parsed item stays
 * "proposed" until a human confirms it.
 */
export declare function parseBriefMarkdown(markdown: string, fallbackName?: string): BriefInput;
/** Render a brief input back to the canonical markdown format (useful for examples and tests). */
export declare function renderBriefMarkdown(brief: BriefInput): string;
