import { sha256Hex } from '../domain/shared/canonical.js'
import { estimateTokens } from '../orchestration/budget.js'
import { makeUsage, type LLMCallOptions, type LLMClient, type LLMRequest, type LLMResponse, type ModelCapabilities } from './types.js'

/**
 * Deterministic offline provider used for demos, tests and smoke evaluation.
 * It is a scripted mock: outputs are NOT evidence of real-model effect, and
 * every artifact produced from it records provider "mock".
 */

export interface PromptFact { factId: string; text: string }
export interface PromptConstraint { constraintId: string; text: string }
export interface PromptContextData {
  project: { name: string; brief: string; nonGoals: string[] }
  planExcerpt: string
  facts: PromptFact[]
  hardConstraints: PromptConstraint[]
  softConstraints: PromptConstraint[]
  assumptions: Array<{ assumptionId: string; text: string; status: string }>
  unknowns: Array<{ unknownId: string; text: string }>
  sources: Array<{ sourceId: string; kind: string; label: string }>
}

interface IdeaSeed {
  title: string
  mechanism: string
  rationale: string
  experiment: string
  evidence: string[]
  pass: string[]
  stop: string[]
  benefits: string[]
  tradeoffs: string[]
  risks: string[]
}

const CONTRARIAN_IDEAS: IdeaSeed[] = [
  {
    title: '反转“先建全再上线”：先跑通最小手工闭环',
    mechanism: '把“先建设完整系统再上线”反转为“先用人工流程跑通一个真实案例，只自动化其中最痛的单一环节”；在验证价值前不投入通用能力建设。',
    rationale: '若核心价值成立，一个真实案例的手工闭环就足以暴露关键假设是否成立，并避免在错误方向上堆叠工程投入。',
    experiment: '挑选一个真实、低风险的小案例，用人工步骤端到端走完一次，并记录耗时最长与最易出错的环节。',
    evidence: ['一个真实案例的端到端记录（含耗时、错误点与人工介入点）', '最痛单一环节的量化基线'],
    pass: ['案例结果达到任务预设的可接受标准', '至少一个环节的痛点被稳定复现且值得自动化'],
    stop: ['人工闭环无法达到最低可接受标准', '真实案例无法在受控范围内取得授权'],
    benefits: ['以最低成本检验核心价值', '避免过早建设通用能力'],
    tradeoffs: ['人工流程短期不可扩展，需明确不对外承诺服务等级'],
    risks: ['只挑容易案例造成乐观偏差；应事先固定案例选择标准'],
  },
  {
    title: '挑战软约束：把一次性交付改为可回退的双轨试点',
    mechanism: '不直接替换现有做法，而是并行运行旧路径和受限范围的新路径，用同一个对照指标决定是否扩大；新路径可在任何时点无损回退。',
    rationale: '如果软约束（如一次性切换的偏好）并非不可协商，双轨试点可以在可控代价下获得真实对照证据。',
    experiment: '选择一小部分对象进入新路径，保持其余对象走旧路径，并预先登记对照指标与试点时长。',
    evidence: ['双轨对照指标记录', '回退操作演练记录'],
    pass: ['新路径在预设核心指标上不劣于旧路径，且有至少一项明显改善', '回退演练在目标窗口内成功完成'],
    stop: ['新路径出现旧路径没有的不可接受风险', '双轨运行成本超过事先批准的试点上限'],
    benefits: ['用真实对照替代争论', '失败时损失可控且可回退'],
    tradeoffs: ['短期内两套流程并行，增加协调成本', '需要明确批准放宽一次性切换的软约束'],
    risks: ['双轨差异不止一个变量时归因困难；需固定对照条件'],
  },
  {
    title: '去掉中间层：用本地单文件状态替代同步协调服务',
    mechanism: '重新审视“必须集中协调”的默认假设，先用单文件本地状态加显式版本记录承载最小流程，减少网络、运维和一致性组件。',
    rationale: '若团队规模与并发量尚未触及单文件边界，去掉中间层可以直接减少故障面与交付周期。',
    experiment: '用脚本在本地单文件状态上实现最小流程，模拟预期的峰值并发并测量冲突与恢复耗时。',
    evidence: ['单文件方案的并发冲突与恢复测试记录', '与当前方案在目标规模下的复杂度对比'],
    pass: ['目标规模下数据保持一致且恢复步骤可复现', '运维与实现复杂度明显下降'],
    stop: ['目标规模下冲突频率导致不可接受的返工', '存在必须多写入者实时协作的硬性场景'],
    benefits: ['显著减少组件与运维面', '更快交付并可离线运行'],
    tradeoffs: ['放弃集中式的实时协调能力', '未来规模扩大时可能需要迁移'],
    risks: ['低估并发写入与损坏恢复；应先做故障注入验证'],
  },
  {
    title: '重定义问题：只做一个最不确定假设的验证器',
    mechanism: '把“交付一个完整产品”改写为“用最小工具验证最不确定、失败代价最大的那个假设”，其余能力在假设被证实前不建设。',
    rationale: '项目最大的浪费来自在错误假设上完整建设；把范围压到一个可证伪假设上，可以最快得到继续或停止的依据。',
    experiment: '列出全部关键假设，按“不确定度 × 失败代价”排序，只针对第一名设计一个一周内可完成的最小测试。',
    evidence: ['关键假设排序及打分依据', '最小测试的原始观察记录'],
    pass: ['测试结果以预设判据明确支持或否定首要假设'],
    stop: ['首要假设被否定且没有可替代机制', '测试需要超出授权范围的资源'],
    benefits: ['最短时间获得继续/停止决策依据', '直接降低最大不确定性'],
    tradeoffs: ['暂不交付完整功能，需要利益相关者接受阶段性产出'],
    risks: ['排序本身可能漏掉关键假设；需引入独立评审质疑排序'],
  },
]

const ANALOGY_IDEAS: IdeaSeed[] = [
  {
    title: '类比急诊分诊：按可逆性与影响面分级上线',
    mechanism: '借用急诊分诊机制，把改动按“影响面 × 可逆性”分为红黄绿三级：高影响且不可逆的改动必须经过更严格的独立复核与小范围预演，低风险改动可快速通道。',
    rationale: '分诊把有限注意力集中到高风险案例上；软件变更的风险同样不均匀，统一流程既慢又挡不住真正危险的高风险改动。',
    experiment: '用最近的真实改动样本回填分级规则，由两名未参与设计的人独立分级，比较一致性与复核耗时。',
    evidence: ['分级一致性数据（样本数、分歧点）', '高风险改动的复核耗时对照'],
    pass: ['分级在真实样本上具有可接受的一致性', '高风险样本全部进入复核且总耗时下降'],
    stop: ['分级规则分歧过大导致流程不可执行', '出现高风险改动被误判为低风险且未被兜底发现'],
    benefits: ['把复核资源集中到高风险改动', '低风险改动交付更快'],
    tradeoffs: ['新增分级步骤与规则维护成本'],
    risks: ['级别被绕过或误判；需要独立抽查与定期校准'],
  },
  {
    title: '类比航空检查单：关键路径固定核对表与双人确认',
    mechanism: '借用航空业检查单，把高代价、易遗漏的关键操作写成短小、可逐项打勾的核对表，并在不可逆步骤前要求第二人确认。',
    rationale: '检查单不替代专业能力，而是把已知易错点从记忆负担转成流程约束；航空业用它在复杂系统中显著减少遗漏。',
    experiment: '为一个最关键且易错的流程编写十五项以内的检查单，在两个真实任务中试用并记录漏项与额外耗时。',
    evidence: ['试用记录的漏项变化', '额外耗时与使用者反馈'],
    pass: ['关键遗漏项发生率下降且额外耗时在可接受范围'],
    stop: ['检查单长期被跳过或形式化填写', '执行耗时超出可承受上限'],
    benefits: ['降低关键步骤遗漏率', '新人更容易按同一标准执行'],
    tradeoffs: ['增加执行时间与文档维护'],
    risks: ['检查单过时或变成形式；需版本管理和定期复核'],
  },
  {
    title: '类比版本控制分支：隔离环境中的可丢弃试验',
    mechanism: '借用版本控制的分支与合并机制，每个高不确定方案在隔离的轻量环境里试验，主路径保持稳定；只有达到预设证据门槛的试验才允许合并。',
    rationale: '分支让探索不必污染主干；把“先证明再合并”做成机制，可以同时鼓励尝试并保护现有计划。',
    experiment: '为一个候选方向建立隔离试验环境与合并门槛清单，完整走一次“立项—试验—达到或未达门槛—合并或丢弃”的流程。',
    evidence: ['隔离试验的完整记录', '合并门槛检查结果'],
    pass: ['隔离环境下的试验未影响主路径', '门槛判定由事先规定的证据决定'],
    stop: ['试验需要访问主环境敏感资源才能进行', '维护隔离环境的成本超过试验收益'],
    benefits: ['探索与稳定主路径解耦', '失败试验的清理成本低'],
    tradeoffs: ['需要额外维护隔离环境与同步成本'],
    risks: ['长期分支漂移导致合并困难；应设定试验有效期'],
  },
  {
    title: '类比精益看板：限制在制品，先打通一条端到端路径',
    mechanism: '借用精益看板的在制品上限与拉动原则，同时推进的事项设硬上限，并优先打通一条从输入到价值的最小端到端路径。',
    rationale: '看板表明，限制在制品能缩短周期时间并暴露瓶颈；同时推进过多事项会让每个事项都长期处于半成品状态。',
    experiment: '统计当前并行事项，设定一个更低的在制品上限，选择一个事项端到端完成并记录周期时间与阻塞点。',
    evidence: ['周期时间前后对比', '阻塞点清单'],
    pass: ['在制品上限被遵守且周期时间缩短', '至少一个事项端到端交付'],
    stop: ['外部紧急事项持续打断导致上限无法遵守', '瓶颈在权限或预算而无法通过限制在制品解决'],
    benefits: ['缩短交付周期', '更早发现真实瓶颈'],
    tradeoffs: ['需要拒绝或延后新并行事项，可能引起相关方不满'],
    risks: ['把在制品上限当成新的形式指标；需关注真实阻塞'],
  },
]

const PREMORTEM_IDEAS: IdeaSeed[] = [
  {
    title: '预演需求漂移：先冻结验收样例与变更闸门',
    mechanism: '假设项目失败源于需求不断漂移。先冻结少量可执行的验收样例作为共同事实，并规定任何范围变更都必须修改样例、评估影响并由指定人批准。',
    rationale: '如果验收样例先被冻结，范围争论就有可检验的锚点；变更不再是口头追加，而是显式修改验收标准。',
    experiment: '与关键相关方一起写出三个最重要验收样例，实际执行一次变更请求，观察闸门是否拦住了未评估的影响。',
    evidence: ['三个验收样例及确认记录', '一次变更请求的影响评估与决策记录'],
    pass: ['关键相关方对验收样例无异议', '未经评估的变更无法混入实现范围'],
    stop: ['无法就任何验收样例达成一致', '变更闸门被授权人多次绕开'],
    benefits: ['减少返工与范围蔓延', '为完成定义提供共同依据'],
    tradeoffs: ['前期对齐耗时，灵活性下降'],
    risks: ['冻结样例可能遗漏关键场景；需定期复审'],
  },
  {
    title: '预演集成失败：先搭最薄端到端骨架',
    mechanism: '假设失败源于各模块单独可用但集成时崩溃。第一步不是深入任何模块，而是搭一条覆盖所有关键接口的最薄端到端骨架，并让它在真实边界上运行。',
    rationale: '集成风险最早暴露成本最低；端到端骨架强迫关键接口和真实依赖提前见面。',
    experiment: '用最小实现走通一条端到端路径（允许人工替代尚未实现的环节），记录所有接口契约缺口。',
    evidence: ['端到端骨架运行记录', '接口契约缺口清单'],
    pass: ['一条端到端路径在真实边界上可重复跑通', '关键接口缺口被列出并有处理方案'],
    stop: ['端到端所需外部依赖无法在受控环境获得', '骨架需要实现几乎全部业务逻辑才能运行'],
    benefits: ['尽早暴露集成与接口风险', '为并行开发提供真实契约'],
    tradeoffs: ['初期需要临时实现或人工桩，部分返工'],
    risks: ['骨架变成一次性原型被直接搬上生产；需明确记录其质量边界'],
  },
  {
    title: '预演数据损坏：先建备份、校验与回滚演练',
    mechanism: '假设失败源于数据或状态损坏后无法恢复。先确定关键数据的唯一事实源，建立校验、定期备份与一键回滚，并用故障注入验证恢复确实可行。',
    rationale: '恢复能力必须在真正需要之前被验证；没有演练过的备份不能算备份。',
    experiment: '在隔离环境注入一次数据损坏，按流程从备份恢复并比对校验值，记录恢复耗时与失败步骤。',
    evidence: ['故障注入与恢复记录', '恢复耗时与校验结果'],
    pass: ['恢复后的数据校验一致且恢复耗时在可接受范围'],
    stop: ['备份中缺少关键数据或恢复需要不可得的管理员权限'],
    benefits: ['降低灾难性数据丢失风险', '明确恢复责任与步骤'],
    tradeoffs: ['备份存储与演练耗时', '可能降低写入性能'],
    risks: ['恢复流程文档化但长期未演练；需定期复测'],
  },
  {
    title: '预演预算失控：设置在制品上限与提前停止信号',
    mechanism: '假设项目失败源于范围不断扩张耗尽时间与预算。事先规定最大并行事项数、每个实验的最大投入以及必须停止的量化信号，达到信号即停止并复盘。',
    rationale: '如果停止信号在投入前写清楚，就不会在沉没成本压力下继续追加；预算上限把失败变成可承受的小损失。',
    experiment: '为一个候选工作包写下预算上限、停止信号与复盘触发条件，并由未参与该工作的人按周核对一次。',
    evidence: ['带预算上限的工作包约定', '一次独立的预算与停止信号核对记录'],
    pass: ['所有进行中事项都有明确上限与停止信号', '达到信号的事项被独立核对并真正停止'],
    stop: ['无法获取可信的消耗数据来核对上限', '发出停止信号后仍被持续追加投入'],
    benefits: ['防止预算被单一方向拖垮', '保留资源给更有希望的候选'],
    tradeoffs: ['可能过早停止需要长期投入才有结果的探索'],
    risks: ['只看短期消耗低估长期价值；需在停止信号中区分验证性实验与探索性投入'],
  },
]

const IDEAS: Record<string, IdeaSeed[]> = {
  contrarian: CONTRARIAN_IDEAS,
  analogy: ANALOGY_IDEAS,
  premortem: PREMORTEM_IDEAS,
}

interface MetadataLike {
  kind?: string
  strategyId?: string
  context?: PromptContextData
  candidates?: Array<Record<string, unknown>>
  feedback?: Array<Record<string, unknown>>
  taskId?: string
  runIndex?: number
  priorResults?: unknown[]
  [key: string]: unknown
}

function asMetadata(request: LLMRequest): MetadataLike {
  return (request.metadata ?? {}) as MetadataLike
}

function parseUserData(request: LLMRequest): unknown {
  const idx = request.user.lastIndexOf('{')
  if (idx >= 0) {
    try {
      return JSON.parse(request.user.slice(idx))
    } catch {
      // fall through to marker-oriented parsing
    }
  }
  const start = request.user.indexOf('{')
  const end = request.user.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(request.user.slice(start, end + 1))
    } catch {
      /* not a JSON payload; fall through to alternate parsing */
    }
  }
  return null
}

function contextualCandidates(strategyId: string, ctx: PromptContextData): unknown[] {
  const ideas = IDEAS[strategyId] ?? CONTRARIAN_IDEAS
  const facts = ctx.facts ?? []
  const fact = facts[0]
  const hard = ctx.hardConstraints?.[0]
  const soft = ctx.softConstraints?.[0]
  const ctxAssumption = ctx.assumptions?.[0]
  return ideas.map((idea, index) => {
    const factId = fact?.factId ?? ''
    const constraintIds = [hard?.constraintId, soft?.constraintId].filter((v): v is string => Boolean(v))
    const assumptionId = `CA${index + 1}`
    const assumptions = [
      { assumptionId, text: '在受控范围内用小样本验证该机制时，结果能够代表后续扩大投入的关键条件', validationAction: idea.experiment },
      ...(ctxAssumption ? [{ assumptionId: ctxAssumption.assumptionId, text: ctxAssumption.text, validationAction: '按项目已有验证动作记录结果' }] : []),
    ]
    const claims = [
      {
        kind: 'fact',
        text: fact ? `已确认前提：${fact.text}` : '缺少可引用的事实',
        factRefs: factId ? [factId] : [],
        assumptionRefs: [],
        evidenceRefs: factId ? [factId] : [],
      },
      {
        kind: 'inference',
        text: `${idea.rationale} 这仍是推断，需由最小实验检验。`,
        factRefs: [],
        assumptionRefs: [],
        evidenceRefs: factId ? [factId] : [],
        conditions: ['仅在最小实验结果支持后扩大投入'],
      },
      { kind: 'assumption', text: assumptions[0]!.text, factRefs: [], assumptionRefs: [assumptionId], evidenceRefs: [] },
      { kind: 'action', text: `第一步：${idea.experiment}`, factRefs: [], assumptionRefs: [], evidenceRefs: [] },
      { kind: 'validation', text: `以“${idea.pass[0]}”为通过判据，并记录原始证据。`, factRefs: [], assumptionRefs: [], evidenceRefs: [] },
      { kind: 'risk', text: idea.risks[0]!, factRefs: [], assumptionRefs: [], evidenceRefs: [] },
    ]
    return {
      title: idea.title,
      mechanism: idea.mechanism,
      rationale: idea.rationale,
      claims,
      factRefs: factId ? [factId] : [],
      constraintRefs: constraintIds,
      assumptions,
      firstExperiment: idea.experiment,
      expectedEvidence: idea.evidence,
      passCriteria: idea.pass,
      stopSignal: idea.stop,
      expectedBenefit: idea.benefits,
      tradeoffs: idea.tradeoffs,
      riskNotes: idea.risks,
    }
  })
}

const STRATEGY_PREFIX: Record<string, string> = {
  contrarian: '反常识',
  analogy: '跨领域类比',
  premortem: '失败预演',
}

function mockDiverge(meta: MetadataLike, ctx: PromptContextData | null): unknown {
  const strategyId = meta.strategyId ?? meta.kind?.split(':')[1] ?? 'contrarian'
  const context = meta.context ?? ctx
  if (!context) return { candidates: [] }
  const raw = contextualCandidates(strategyId, context)
  return { candidates: raw }
}

function mockReview(meta: MetadataLike, ctx: PromptContextData | null): unknown {
  const candidates = (meta.candidates ?? []) as Array<{
    candidateId?: string
    title?: string
    strategyId?: string
    factRefs?: string[]
    constraintRefs?: string[]
    assumptions?: Array<{ assumptionId?: string; text?: string }>
    firstExperiment?: string
    expectedEvidence?: string[]
    passCriteria?: string[]
    stopSignal?: string[]
    claims?: Array<{ kind?: string; text?: string }>
  }>
  const feedback = (meta.feedback ?? []) as Array<{ candidateId?: string; assumptionId?: string | null; status?: string; feedbackId?: string }>
  const unknown = ctx?.unknowns?.[0]
  return {
    reviews: candidates.map((c, i) => {
      const fb = feedback.filter((f) => f.candidateId === c.candidateId)
      // Mock review evidence must come from this candidate's own references
      // (or feedback explicitly attached to it), never from the context's
      // first fact just to satisfy the non-empty evidence requirement.
      const refs = [...new Set([...(c.factRefs ?? []), ...(c.constraintRefs ?? []), ...fb.map((f) => f.feedbackId).filter((id): id is string => typeof id === 'string' && id.length > 0)])]
      const refuted = fb.some((f) => f.status === 'refuted')
      const supported = fb.some((f) => f.status === 'supported')
      const reject = refuted || (i % 7 === 6 && !supported)
      const adopt = !reject && (supported || i % 3 === 0)
      const verdict = refuted || reject ? 'reject' : adopt ? 'adopt' : 'experiment'
      const lowQuality = reject && !refuted
      const strategy = c.strategyId ?? 'analogy'
      const goal = lowQuality ? 2 : adopt ? 4 : 3
      const novelty = lowQuality ? 1 : strategy === 'contrarian' ? 4 : 3
      const feasibility = refuted ? 1 : supported ? 4 : lowQuality ? 2 : 3
      const verifiability = lowQuality ? 1 : ((c.passCriteria?.length ?? 0) >= 2 && (c.stopSignal?.length ?? 0) >= 1 ? 4 : 2)
      const risk = lowQuality ? 2 : refuted ? 1 : 3
      const unsupported = []
      const blocking = []
      if (lowQuality) {
        blocking.push({ code: 'LOW_DIFFERENTIATION', description: '核心机制与默认做法差异不足，且验证路径无法产生可区分证据', severity: 'blocking' })
        unsupported.push({ claim: c.claims?.find((k) => k.kind === 'inference')?.text ?? c.title ?? '候选收益推断', reason: '上下文事实不足以支持该推断，只可作为假设检验' })
      }
      if (refuted) {
        blocking.push({ code: 'FEEDBACK_REFUTED', description: '人工验证反馈已否定关键假设（refuted）；不得继续采用，需重新设计或停止', severity: 'blocking' })
      }
      if (i % 4 === 1 && !adopt && !reject) {
        unsupported.push({ claim: c.claims?.find((k) => k.kind === 'inference')?.text ?? c.title ?? '候选收益推断', reason: '所引事实只能说明前提，不能证明预期收益；需改写为假设并通过实验验证' })
      }
      const rationale = refuted
        ? `人工验证反馈（${fb.map((f) => f.feedbackId ?? 'fb').join('、')}）否定了关键假设，按规则转 reject。`
        : supported
          ? `人工记录的支持性验证反馈（${fb.map((f) => f.feedbackId ?? 'fb').join('、')}）提升了可行性判断；仍为建议而非执行授权，证据未自动成为项目事实。`
          : adopt
            ? `目标一致、无已知硬约束冲突与阻断问题，验证动作和放弃信号齐全，建议采用（仍非执行授权）。`
            : lowQuality
              ? '与默认做法的机制差异不足、验证判据薄弱，且存在无支持收益断言，建议拒绝。'
              : '有潜在价值，但关键前提尚未证实，适合低风险、可停止的最小实验。'
      return {
        candidateId: c.candidateId ?? `unknown_${i}`,
        scores: {
          goalAlignment: { score: goal, rationale: `候选《${c.title ?? ''}》与项目目标的对齐程度评估`, evidenceRefs: refs.filter((ref) => c.factRefs?.includes(ref) || fb.some((f) => f.feedbackId === ref)) },
          novelty: { score: novelty, rationale: lowQuality ? '机制接近默认思路，缺少实质区别' : `来自「${STRATEGY_PREFIX[strategy] ?? strategy}」策略，核心机制与同批候选存在可识别差异`, evidenceRefs: refs.slice(0, 1) },
          feasibility: { score: feasibility, rationale: supported ? '人工反馈提供支持性证据' : refuted ? '人工反馈否定了关键前提' : '关键前提可通过最小实验验证，现有证据尚不充分', evidenceRefs: refs.filter((ref) => c.factRefs?.includes(ref) || fb.some((f) => f.feedbackId === ref)) },
          verifiability: { score: verifiability, rationale: verifiability >= 4 ? '具备可观察证据、通过判据与放弃信号' : '验证路径存在但判据或退出条件薄弱', evidenceRefs: refs.slice(0, 1) },
          riskControl: { score: risk, rationale: lowQuality ? '风险控制方式不足以区分成功与失败' : '已识别主要风险并给出停止信号与可控实验', evidenceRefs: refs.filter((ref) => c.constraintRefs?.includes(ref)) },
        },
        verdict,
        rationale,
        evidenceRefs: refs,
        unsupportedClaims: unsupported,
        verificationItems: [
          {
            item: c.assumptions?.[0]?.text ?? '关键前提尚待验证',
            action: c.firstExperiment ?? '按候选的最小验证动作执行',
            passCriteria: (c.passCriteria ?? ['达到预设通过判据']).join('；'),
          },
        ],
        blockingIssues: blocking,
        hardConstraintViolations: [],
        uncertainties: [unknown ? `上下文未决问题：${unknown.text}` : '外部条件与长期收益尚未证实'],
      }
    }),
  }
}

function planAlternatives(ctx: PromptContextData | null, variant: number, count = 3): unknown[] {
  if (!ctx) return []
  const pool = [...CONTRARIAN_IDEAS, ...ANALOGY_IDEAS, ...PREMORTEM_IDEAS]
  const picked: IdeaSeed[] = []
  for (let i = 0; i < count; i += 1) picked.push(pool[(variant * count + i) % pool.length] as IdeaSeed)
  return picked.map((idea) => ({
    title: idea.title,
    mechanism: idea.mechanism,
    rationale: idea.rationale,
    assumptions: ['关键前提可由最小实验在受控范围内验证'],
    experiment: idea.experiment,
    evidence: idea.evidence,
    passCriteria: idea.pass,
    stopSignal: idea.stop,
    benefits: idea.benefits,
    tradeoffs: idea.tradeoffs,
    risks: idea.risks,
  }))
}

function planMarkdown(ctx: PromptContextData | null, heading: string, alternatives: Array<{ title?: string }>): string {
  const name = ctx?.project?.name ?? '项目'
  const factLines = (ctx?.facts ?? []).map((f) => `- ${f.text}`).join('\n') || '- （无已确认事实）'
  const hardLines = (ctx?.hardConstraints ?? []).map((c) => `- ${c.text}`).join('\n') || '- （无）'
  const altLines = alternatives.map((a, i) => `${i + 1}. ${a.title ?? '备选方向'}`).join('\n') || '- （无备选方向）'
  return `# ${name} 实施计划（${heading}）\n\n## 目标\n${ctx?.project?.brief ?? ''}\n\n## 已知条件\n${factLines}\n\n## 约束\n${hardLines}\n\n## 实施步骤\n1. 明确验收标准与责任人。\n2. 按优先级完成最小可交付路径，并记录验证证据。\n3. 每个阶段结束后复盘风险与范围变化。\n\n## 备选方向\n${altLines}\n`
}

/**
 * Deterministic scripted output for Creative Mode (mock provider only).
 * The content is intentionally generic and exists to exercise the four-stage
 * protocol, budget accounting and artifact shape without any remote model.
 */
function mockCreative(kind: string, meta: MetadataLike): unknown {
  const brief = String(meta.brief ?? '').replace(/\s+/g, ' ').trim()
  const topic = brief.length > 0 ? brief.slice(0, 48) : '这份简报'
  const lenses = ['reverse', 'far', 'reframe', 'absurd', 'private'] as const
  const lensLabel: Record<string, string> = { reverse: '反转', far: '远域移植', reframe: '重构', absurd: '荒谬内核', private: '私有原料' }
  if (kind === 'creative_game_review') {
    const reviewer = meta.reviewer === 'producer' ? 'producer' : 'designer'
    const raw = Array.isArray(meta.candidates) ? (meta.candidates as Array<Record<string, unknown>>) : []
    const candidates = raw.map((c, i) => ({
      id: String(c.id ?? c.candidateId ?? `G${String(i + 1).padStart(2, '0')}`),
      title: String(c.title ?? `示例方案${i + 1}`),
    }))
    const defaultCriteria = ['firstHook', 'emergentStories', 'replayDepth', 'originality', 'feasibility']
    const rubricCriteria = Array.isArray(meta.rubricCriteria)
      ? (meta.rubricCriteria as Array<Record<string, unknown>>).map((c, i) => ({ id: String(c.id ?? `c${i + 1}`), label: String(c.label ?? `标准${i + 1}`) }))
      : []
    const criteria = rubricCriteria.length > 0 ? rubricCriteria : defaultCriteria.map((id) => ({ id, label: id }))
    const general = meta.reviewDomain === 'general'
    const baseSet = general ? [8, 7, 8, 7, 8] : [8, 8, 7, 7, 8]
    const deltaSet = reviewer === 'designer' ? [0, 0, 0, 0, 0] : [-1, 1, -1, 1, 0]
    const dims = criteria.map((_, j) => baseSet[j % baseSet.length]!)
    const deltas = criteria.map((_, j) => deltaSet[j % deltaSet.length]!)
    const totalMax = criteria.length * 10
    const scores = candidates.map((c, i) => {
      const values = dims.map((base, j) => Math.max(0, Math.min(10, base + deltas[j]! - (i % 2))))
      const dimensions: Record<string, number> = {}
      criteria.forEach((criterion, j) => { dimensions[criterion.id] = values[j]! })
      const total = values.reduce((acc, v) => acc + v, 0)
      const ratio = totalMax > 0 ? total / totalMax : 0
      return {
        candidateId: c.id,
        dimensions,
        total,
        willingness: ratio >= 0.72 ? '愿意' : ratio >= 0.58 ? '有条件愿意' : '不愿意',
        verdict: `示例审核（Mock，${reviewer === 'designer' ? (general ? '评审 A' : '设计师') : (general ? '评审 B' : '制作人')}视角）：只演示匿名评分结构与排序，不代表真实评审水平。`,
      }
    })
    const ranking = [...scores].sort((a, b) => b.total - a.total || a.candidateId.localeCompare(b.candidateId)).map((s) => s.candidateId)
    const ids = ranking.length > 0 ? ranking : ['G01']
    return {
      reviewer,
      scores,
      ranking: ids,
      topPick: ranking[0] ?? 'G01',
      mostSurprising: ranking[Math.min(ranking.length - 1, 1)] ?? ranking[0] ?? 'G01',
      mostOverhyped: ranking[ranking.length - 1] ?? 'G01',
    }
  }
  if (kind === 'creative_direct') {
    const ideas = [1, 2].map((n) => ({
      id: `D0${n}`,
      title: n === 1 ? '把默认门槛改成即时可见的回执' : '让下一位当事人自己接上',
      oneLine: `示例数据：针对「${topic}」直接给出强单次直出方案 ${n}，只改动一个承重假设。`,
      mechanism: `示例机制：围绕「${topic}」保留原有流程，把关键动作放进当事人本来就会做的一步，由他当场拿到对自己有用的真实信息或省下的时间；另一位真实的人或系统自动给出可观察回执，并自然触发下一次参与。Mock 输出仅示范 Direct Mode 结构，不代表真实创意水平。`,
      novelty: '示例数据：改的是反馈环、触发时机与行动者自利理由，而不是换活动名字。',
      keyActorSelfInterest: '当场省事或得到直接、可验证的真实信息。',
      feedbackLoop: '输入→旧动作中的选择→真实回执→下一轮是否继续。',
      oneWeekTest: '示例数据：选 3–5 位真实当事人试跑一周，记录独立采用、真实回执与额外时间。',
      failureCriteria: '零独立真实回执、额外步骤/成本超限，或只能靠特别批准才成立。',
      maxRisk: '示例数据：被误当成一般活动或检查工具；用可观察回执和明确退出条件控制。',
    }))
    return { ideas }
  }
  const seeds = Array.from({ length: 10 }, (_, i) => {
    const lens = lenses[i % lenses.length]
    return {
      id: `S${String(i + 1).padStart(2, '0')}`,
      lens,
      title: `示例种子${i + 1}：${lensLabel[lens]}`,
      seed: `示例数据：把「${topic}」里的默认做法翻转一次，只改变一个承重假设，并让真实的人在原有动作里当场得到可观察的结果。`,
      escapes: '假定必须新增资源、流程或先说服所有人，示例改为只检验一个最小反馈。',
      source: meta.material ? 'material' : 'brief',
    }
  })
  if (kind === 'creative_seed') {
    return {
      defaultAnswer: {
        summary: `示例数据：针对「${topic}」的常规答案是增加奖励、宣传和更多步骤。`,
        loadBearingAssumptions: ['需要先增加资源或激励才能改变行为', '关键行动者会因为被要求或出于善意而配合', '价值要等较长时间后才能验证'],
      },
      seeds,
    }
  }
  const incomingSeeds = Array.isArray(meta.seeds) ? (meta.seeds as Array<{ id?: string }>) : []
  const seedIds = incomingSeeds.length >= 6 ? incomingSeeds.map((s) => String(s.id ?? '')) : seeds.map((s) => s.id)
  const parentPairs = [
    [seedIds[0], seedIds[1]],
    [seedIds[2], seedIds[3]],
    [seedIds[4], seedIds[5]],
  ]
  const hybridTitles = ['把阻碍改成即时选择', '让结果先于承诺出现', '给旧动作装一个新回执']
  const hybrids = parentPairs.map((pair, i) => ({
    id: `H${String(i + 1).padStart(2, '0')}`,
    title: hybridTitles[i]!,
    oneLine: `示例数据：把两个不同视角合成一个只用旧动作就能验证的新机制（方案${i + 1}）。`,
    mechanism: `示例机制：围绕「${topic}」保留原有流程，只把其中一个承重假设换成可由当事人当场选择的动作；关键行动者为自己少做一步或立刻得到真实信息而采用，下一步由另一个真实的人或系统自动给出可观察结果。该内容为 Mock 示例数据，仅用于结构演示。`,
    parentIds: pair,
    newCore: '示例数据：把两种远距离机制接成一个单一反馈环，而不是并列叠加两个活动。',
    escapesTarget: '改掉“先增加资源/先说服人”的默认承重假设。',
    keyActor: '必须真实改变行为的当事人',
    actorSelfInterest: '当场省事或拿到自己用得上的真实信息。',
    oneWeekTest: '示例数据：选 3 位当事人、用 5 天、零新增预算，记录真实采用与回执；无人采用或回执全来自熟人即失败。',
    failureCriteria: '一周内无独立真实回执，或增加成本/步骤超出简报约束。',
    risk: '示例数据：误解、门槛过窄或依赖特殊条件；用预先写清的回执规则和退出条件控制。',
  }))
  if (kind === 'creative_hybrid') return { hybrids }
  const incomingHybrids = Array.isArray(meta.hybrids) && meta.hybrids.length > 0
    ? (meta.hybrids as Array<{ id?: string; title?: string }>)
    : hybrids
  const reviews = incomingHybrids.map((h, i) => ({
    hybridId: String(h.id ?? `H${String(i + 1).padStart(2, '0')}`),
    firstFriction: `示例审稿：明天照做时，第一个当事人可能不知道这规则，或在完成前多出一次等待。`,
    coldActor: '关键行动者只有在立刻为自己省事或有真实好处时才会做；否则只是出于帮忙，不成立。',
    dependency: '示例提醒：核对是否需要店员特别解释、额外审批或理想条件；优先改成默认即可运行的路径。',
    narrowingRisk: '若只把它当检查清单，创意空间会变窄；应保留让人停一下的新机制。',
    singleFix: '只去掉一个需要额外解释的环节，把选择放到当事人本来就会做的动作里，并让回执自动返回给他自己。',
    verdict: i === 2 ? 'repair' : 'keep',
  }))
  if (kind === 'creative_critique') return { reviews }
  const finalists = incomingHybrids.slice(0, 2).map((h, i) => ({
    id: `F${String(i + 1).padStart(2, '0')}`,
    title: String(h.title ?? hybridTitles[i] ?? `示例成品${i + 1}`),
    oneLine: `示例数据：把常规做法的一个承重假设翻过来，用真实回执在一周内检验。`,
    mechanism: `示例机制：针对「${topic}」，不新增预算和步骤，把关键动作寄进当事人本来就在做的旧动作；由他自己选择并立刻拿到对自己有用的结果，另一个真实的人或系统随后给出可观察的回执。Mock 输出仅示范协议结构，不代表真实创意成品。`,
    novelty: '示例数据：改的是反馈环与行动者的自利理由，而不是把活动换个名字。',
    keyActorSelfInterest: '为自己省一步或得到直接、可验证的真实信息。',
    feedbackLoop: '输入→旧动作中的选择→真实回执→下一轮是否继续。',
    oneWeekTest: '示例数据：选 3–5 位真实当事人试跑一周，记录独立采用、真实回执与额外时间；无人采用或全是熟人即失败。',
    failureCriteria: '零独立真实回执、额外步骤/成本超限、或只能靠特别批准才成立。',
    maxRisk: '示例数据：被误当成一般活动或检查工具；用可观察回执和明确退出条件控制。',
    sourceHybridId: String(h.id ?? `H0${i + 1}`),
    critiqueApplied: '采纳“去掉额外解释、让回执自动回到行动者”的单点修补。',
  }))
  return { finalists }
}

function mockEvalPlan(kind: string, meta: MetadataLike, ctx: PromptContextData | null): unknown {
  if (kind === 'eval_plan_b_synth') {
    const prior = (meta.priorResults ?? []) as Array<{ planMarkdown?: string; alternatives?: Array<Record<string, unknown>> }>
    const merged: Array<Record<string, unknown>> = []
    const seen = new Set<string>()
    for (const item of prior) {
      for (const alt of item.alternatives ?? []) {
        const title = String(alt.title ?? '')
        if (!title || seen.has(title)) continue
        seen.add(title)
        merged.push(alt)
        if (merged.length >= 6) break
      }
      if (merged.length >= 6) break
    }
    return { planMarkdown: planMarkdown(ctx, 'B 组综合（仅整合既有材料）', merged), alternatives: merged }
  }
  const variant = typeof meta.runIndex === 'number' ? meta.runIndex : 0
  const alternatives = planAlternatives(ctx, variant, kind === 'eval_plan_a' ? 3 : 3)
  const heading = kind === 'eval_plan_a' ? 'A 组普通单次规划' : `B 组第 ${variant + 1} 次独立普通规划`
  return { planMarkdown: planMarkdown(ctx, heading, alternatives as Array<{ title?: string }>), alternatives }
}

export class MockLLMClient implements LLMClient {
  readonly provider = 'mock'
  readonly capabilities: ModelCapabilities = {
    supportsTemperature: true,
    supportsSeed: true,
    supportsJsonObject: true,
    supportsJsonSchema: false,
    maxOutputTokens: 16384,
    pricing: { inputUsdPerMillion: 0, outputUsdPerMillion: 0 },
    notes: ['deterministic scripted mock; not evidence of real-model effectiveness'],
  }

  constructor(private readonly options: { failFirstN?: number } = {}) {
    // failFirstN exists for retry/budget tests: the first N calls return a retryable error.
  }

  private calls = 0

  async generate(request: LLMRequest, _options?: LLMCallOptions): Promise<LLMResponse> {
    const started = Date.now()
    this.calls += 1
    if (this.options.failFirstN && this.calls <= this.options.failFirstN) {
      return {
        status: 'error',
        rawText: null,
        providerRequestId: `mock-${this.calls}`,
        usage: makeUsage(null, null, null, 'unavailable'),
        model: request.model,
        latencyMs: Date.now() - started,
        error: { code: 'MOCK_TRANSIENT', message: 'scripted transient mock failure', retryable: true, httpStatus: 503 },
      }
    }
    const meta = asMetadata(request)
    const ctx = meta.context ?? (parseUserData(request) as PromptContextData | null)
    let payload: unknown
    if (meta.kind === 'review') payload = mockReview(meta, ctx)
    else if (meta.kind === 'diverge') payload = mockDiverge(meta, ctx)
    else if (typeof meta.kind === 'string' && meta.kind.startsWith('creative_')) payload = mockCreative(meta.kind, meta)
    else if (typeof meta.kind === 'string' && meta.kind.startsWith('eval_plan')) payload = mockEvalPlan(meta.kind, meta, ctx)
    else if (request.task.startsWith('diverge:')) payload = mockDiverge({ ...meta, strategyId: request.task.split(':')[1] }, ctx)
    else if (request.task === 'review') payload = mockReview({ ...meta, candidates: meta.candidates ?? [] }, ctx)
    else return {
      status: 'error', rawText: null, providerRequestId: `mock-${this.calls}`,
      usage: makeUsage(null, null, null, 'unavailable'), model: request.model, latencyMs: Date.now() - started,
      error: { code: 'MOCK_UNSUPPORTED_TASK', message: `mock provider has no scripted response for task ${request.task}`, retryable: false },
    }
    const rawText = JSON.stringify(payload)
    const input = estimateTokens(request.system) + estimateTokens(request.user)
    const output = estimateTokens(rawText)
    const fingerprint = sha256Hex(`${request.task}\n${rawText}`).slice(0, 16)
    return {
      status: 'ok',
      rawText,
      providerRequestId: `mock-${fingerprint}`,
      usage: { ...makeUsage(input, output, input + output, 'estimated') },
      model: request.model || 'mock-deterministic-v1',
      latencyMs: Date.now() - started,
      finishReason: 'stop',
    }
  }
}
