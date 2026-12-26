/**
 * Prompts for the Creative Mode protocol. They are intentionally kept outside
 * the classic PlanDivergence prompt registry so existing run/prompt hashes stay
 * stable. Each artifact records the prompt id/hash it came from.
 */
export interface CreativePromptTemplate {
    id: string;
    version: string;
    description: string;
    system: string;
    userTemplate: string;
    hash: string;
}
export declare const CREATIVE_SEED_PROMPT: CreativePromptTemplate;
export declare const CREATIVE_HYBRID_PROMPT: CreativePromptTemplate;
export declare const CREATIVE_CRITIQUE_PROMPT: CreativePromptTemplate;
export declare const CREATIVE_FINALIZE_PROMPT: CreativePromptTemplate;
export declare const CREATIVE_DIRECT_PROMPT: CreativePromptTemplate;
export declare const CREATIVE_PROMPTS: Record<'seed' | 'hybrid' | 'critique' | 'finalize', CreativePromptTemplate>;
