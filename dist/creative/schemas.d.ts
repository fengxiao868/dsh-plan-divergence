import { z } from 'zod';
export declare const CreativeLensSchema: z.ZodEnum<{
    reverse: "reverse";
    far: "far";
    reframe: "reframe";
    absurd: "absurd";
    private: "private";
}>;
export type CreativeLens = z.infer<typeof CreativeLensSchema>;
export declare const CreativeSeedSchema: z.ZodObject<{
    id: z.ZodString;
    lens: z.ZodEnum<{
        reverse: "reverse";
        far: "far";
        reframe: "reframe";
        absurd: "absurd";
        private: "private";
    }>;
    title: z.ZodString;
    seed: z.ZodString;
    escapes: z.ZodString;
    source: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type CreativeSeed = z.infer<typeof CreativeSeedSchema>;
export declare const CreativeSeedEnvelopeSchema: z.ZodObject<{
    defaultAnswer: z.ZodObject<{
        summary: z.ZodString;
        loadBearingAssumptions: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    seeds: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        lens: z.ZodEnum<{
            reverse: "reverse";
            far: "far";
            reframe: "reframe";
            absurd: "absurd";
            private: "private";
        }>;
        title: z.ZodString;
        seed: z.ZodString;
        escapes: z.ZodString;
        source: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CreativeSeedEnvelope = z.infer<typeof CreativeSeedEnvelopeSchema>;
export declare const CreativeHybridSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    oneLine: z.ZodString;
    mechanism: z.ZodString;
    parentIds: z.ZodArray<z.ZodString>;
    newCore: z.ZodString;
    escapesTarget: z.ZodString;
    keyActor: z.ZodString;
    actorSelfInterest: z.ZodString;
    oneWeekTest: z.ZodString;
    failureCriteria: z.ZodString;
    risk: z.ZodString;
}, z.core.$strip>;
export type CreativeHybrid = z.infer<typeof CreativeHybridSchema>;
export declare const CreativeHybridEnvelopeSchema: z.ZodObject<{
    hybrids: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        oneLine: z.ZodString;
        mechanism: z.ZodString;
        parentIds: z.ZodArray<z.ZodString>;
        newCore: z.ZodString;
        escapesTarget: z.ZodString;
        keyActor: z.ZodString;
        actorSelfInterest: z.ZodString;
        oneWeekTest: z.ZodString;
        failureCriteria: z.ZodString;
        risk: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CreativeHybridEnvelope = z.infer<typeof CreativeHybridEnvelopeSchema>;
export declare const CreativeCritiqueSchema: z.ZodObject<{
    hybridId: z.ZodString;
    firstFriction: z.ZodString;
    coldActor: z.ZodString;
    dependency: z.ZodString;
    narrowingRisk: z.ZodString;
    singleFix: z.ZodString;
    verdict: z.ZodEnum<{
        repair: "repair";
        keep: "keep";
        drop: "drop";
    }>;
}, z.core.$strip>;
export type CreativeCritique = z.infer<typeof CreativeCritiqueSchema>;
export declare const CreativeCritiqueEnvelopeSchema: z.ZodObject<{
    reviews: z.ZodArray<z.ZodObject<{
        hybridId: z.ZodString;
        firstFriction: z.ZodString;
        coldActor: z.ZodString;
        dependency: z.ZodString;
        narrowingRisk: z.ZodString;
        singleFix: z.ZodString;
        verdict: z.ZodEnum<{
            repair: "repair";
            keep: "keep";
            drop: "drop";
        }>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CreativeCritiqueEnvelope = z.infer<typeof CreativeCritiqueEnvelopeSchema>;
export declare const CreativeFinalistSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    oneLine: z.ZodString;
    mechanism: z.ZodString;
    novelty: z.ZodString;
    keyActorSelfInterest: z.ZodString;
    feedbackLoop: z.ZodString;
    oneWeekTest: z.ZodString;
    failureCriteria: z.ZodString;
    maxRisk: z.ZodString;
    sourceHybridId: z.ZodString;
    critiqueApplied: z.ZodString;
}, z.core.$strip>;
export type CreativeFinalist = z.infer<typeof CreativeFinalistSchema>;
export declare const CreativeFinalistEnvelopeSchema: z.ZodObject<{
    finalists: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        oneLine: z.ZodString;
        mechanism: z.ZodString;
        novelty: z.ZodString;
        keyActorSelfInterest: z.ZodString;
        feedbackLoop: z.ZodString;
        oneWeekTest: z.ZodString;
        failureCriteria: z.ZodString;
        maxRisk: z.ZodString;
        sourceHybridId: z.ZodString;
        critiqueApplied: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CreativeFinalistEnvelope = z.infer<typeof CreativeFinalistEnvelopeSchema>;
export declare const CreativeDirectIdeaSchema: z.ZodObject<{
    title: z.ZodString;
    mechanism: z.ZodString;
    novelty: z.ZodString;
    id: z.ZodString;
    oneLine: z.ZodString;
    oneWeekTest: z.ZodString;
    failureCriteria: z.ZodString;
    keyActorSelfInterest: z.ZodString;
    feedbackLoop: z.ZodString;
    maxRisk: z.ZodString;
}, z.core.$strip>;
export type CreativeDirectIdea = z.infer<typeof CreativeDirectIdeaSchema>;
export declare const CreativeDirectEnvelopeSchema: z.ZodObject<{
    ideas: z.ZodArray<z.ZodObject<{
        title: z.ZodString;
        mechanism: z.ZodString;
        novelty: z.ZodString;
        id: z.ZodString;
        oneLine: z.ZodString;
        oneWeekTest: z.ZodString;
        failureCriteria: z.ZodString;
        keyActorSelfInterest: z.ZodString;
        feedbackLoop: z.ZodString;
        maxRisk: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CreativeDirectEnvelope = z.infer<typeof CreativeDirectEnvelopeSchema>;
/** Cross-stage structural checks (not about model prose quality). */
export declare function checkCreativeEnvelope(kind: 'seed' | 'hybrid' | 'critique' | 'finalize' | 'direct', value: unknown): string[];
