import { z } from 'zod'

export const CreativeLensSchema = z.enum(['reverse', 'far', 'reframe', 'absurd', 'private'])
export type CreativeLens = z.infer<typeof CreativeLensSchema>

export const CreativeSeedSchema = z.object({
  id: z.string().min(1),
  lens: CreativeLensSchema,
  title: z.string().min(1),
  seed: z.string().min(1),
  escapes: z.string().min(1),
  source: z.string().min(1).optional(),
})
export type CreativeSeed = z.infer<typeof CreativeSeedSchema>

export const CreativeSeedEnvelopeSchema = z.object({
  defaultAnswer: z.object({
    summary: z.string().min(1),
    loadBearingAssumptions: z.array(z.string().min(1)).min(2),
  }),
  seeds: z.array(CreativeSeedSchema).min(5),
})
export type CreativeSeedEnvelope = z.infer<typeof CreativeSeedEnvelopeSchema>

export const CreativeHybridSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  oneLine: z.string().min(1),
  mechanism: z.string().min(1),
  parentIds: z.array(z.string().min(1)).length(2),
  newCore: z.string().min(1),
  escapesTarget: z.string().min(1),
  keyActor: z.string().min(1),
  actorSelfInterest: z.string().min(1),
  oneWeekTest: z.string().min(1),
  failureCriteria: z.string().min(1),
  risk: z.string().min(1),
})
export type CreativeHybrid = z.infer<typeof CreativeHybridSchema>

export const CreativeHybridEnvelopeSchema = z.object({
  hybrids: z.array(CreativeHybridSchema).min(3).max(6),
})
export type CreativeHybridEnvelope = z.infer<typeof CreativeHybridEnvelopeSchema>

export const CreativeCritiqueSchema = z.object({
  hybridId: z.string().min(1),
  firstFriction: z.string().min(1),
  coldActor: z.string().min(1),
  dependency: z.string().min(1),
  narrowingRisk: z.string().min(1),
  singleFix: z.string().min(1),
  verdict: z.enum(['keep', 'repair', 'drop']),
})
export type CreativeCritique = z.infer<typeof CreativeCritiqueSchema>

export const CreativeCritiqueEnvelopeSchema = z.object({
  reviews: z.array(CreativeCritiqueSchema).min(3),
})
export type CreativeCritiqueEnvelope = z.infer<typeof CreativeCritiqueEnvelopeSchema>

export const CreativeFinalistSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  oneLine: z.string().min(1),
  mechanism: z.string().min(1),
  novelty: z.string().min(1),
  keyActorSelfInterest: z.string().min(1),
  feedbackLoop: z.string().min(1),
  oneWeekTest: z.string().min(1),
  failureCriteria: z.string().min(1),
  maxRisk: z.string().min(1),
  sourceHybridId: z.string().min(1),
  critiqueApplied: z.string().min(1),
})
export type CreativeFinalist = z.infer<typeof CreativeFinalistSchema>

export const CreativeFinalistEnvelopeSchema = z.object({
  finalists: z.array(CreativeFinalistSchema).min(2).max(4),
})
export type CreativeFinalistEnvelope = z.infer<typeof CreativeFinalistEnvelopeSchema>

export const CreativeDirectIdeaSchema = CreativeFinalistSchema.omit({ sourceHybridId: true, critiqueApplied: true })
export type CreativeDirectIdea = z.infer<typeof CreativeDirectIdeaSchema>

export const CreativeDirectEnvelopeSchema = z.object({
  ideas: z.array(CreativeDirectIdeaSchema).min(2).max(4),
})
export type CreativeDirectEnvelope = z.infer<typeof CreativeDirectEnvelopeSchema>

/** Cross-stage structural checks (not about model prose quality). */
export function checkCreativeEnvelope(kind: 'seed' | 'hybrid' | 'critique' | 'finalize' | 'direct', value: unknown): string[] {
  const problems: string[] = []
  if (kind === 'seed') {
    const parsed = CreativeSeedEnvelopeSchema.safeParse(value)
    if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
    const ids = parsed.data.seeds.map((s) => s.id)
    if (new Set(ids).size !== ids.length) problems.push('种子 id 必须唯一')
    const lenses = new Set(parsed.data.seeds.map((s) => s.lens))
    if (lenses.size < 3) problems.push('种子至少覆盖 3 个不同视角')
    if (!parsed.data.seeds.some((s) => s.lens === 'private')) problems.push('至少需要一颗 private（私有原料/真实回执）视角种子')
    return problems
  }
  if (kind === 'hybrid') {
    const parsed = CreativeHybridEnvelopeSchema.safeParse(value)
    if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
    const ids = parsed.data.hybrids.map((h) => h.id)
    if (new Set(ids).size !== ids.length) problems.push('杂交方向 id 必须唯一')
    const pairs = new Set<string>()
    for (const h of parsed.data.hybrids) {
      if (h.parentIds[0] === h.parentIds[1]) problems.push(`${h.id}: parentIds 必须是两颗不同种子`)
      const key = [...h.parentIds].sort().join('|')
      if (pairs.has(key)) problems.push(`${h.id}: 与另一方向使用了同一对亲本`)
      pairs.add(key)
    }
    return problems
  }
  if (kind === 'critique') {
    const parsed = CreativeCritiqueEnvelopeSchema.safeParse(value)
    if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
    const ids = parsed.data.reviews.map((r) => r.hybridId)
    if (new Set(ids).size !== ids.length) problems.push('每个杂交方向只能有一条审稿')
    return problems
  }
  if (kind === 'direct') {
    const parsed = CreativeDirectEnvelopeSchema.safeParse(value)
    if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
    const ids = parsed.data.ideas.map((idea) => idea.id)
    if (new Set(ids).size !== ids.length) problems.push('直出创意 id 必须唯一')
    return problems
  }
  const parsed = CreativeFinalistEnvelopeSchema.safeParse(value)
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
  const ids = parsed.data.finalists.map((f) => f.id)
  if (new Set(ids).size !== ids.length) problems.push('成品 id 必须唯一')
  return problems
}
