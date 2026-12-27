window.__ModuleLoader__.load({
  id: 'dsh-plan-divergence',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef } = React

    const NS = 'plan-divergence'
    const ROUTE = 'api/plan-divergence/game'

    const EXAMPLE_BRIEF_ZH = [
      '# 原创游戏玩法设计：2–4 人短局合作游戏（8 周灰盒垂直切片）',
      '',
      '一个两人小团队（1 名程序员 + 1 名设计/美术），想在 8 周内用占位美术做出可反复玩的 2–4 人原创短局合作游戏垂直切片，先验证核心玩法是否好玩，再决定是否扩充内容。目标平台 PC（键鼠/手柄），优先本地同屏，允许简单房间码联机，但不做账号、匹配、排行榜或大型在线服务。原型预算不超过人民币 2 万元。',
      '',
      '目标：第一次接触的玩家 60 秒内能理解基本操作，2 分钟内出现第一次笑、争论或“再来一局”的冲动；每局约 8–12 分钟，因玩家互动产生不同的“名场面”，而不是靠随机数值或固定脚本；核心规则一句话能说清，5 局内仍能发现新策略、新分工或新使坏方式，不靠堆关卡与道具；两名开发者 8 周内能做出至少 1 个完整场景、2–4 人完整核心循环、基础胜负与重开的灰盒切片。',
      '',
      '硬约束：原创玩法，不换皮《胡闹厨房》《Pico Park》《Among Us》《鹅鸭杀》《Lethal Company》《双人成行》等现有游戏；不做长剧情、开放世界、装备养成、抽卡、内购、广告或强制每日任务；不做依赖 3D 写实美术、动作捕捉、海量文本或大型在线匹配的内容；规则写清玩家动词、何时合作与冲突、输赢条件、单局如何结束与为何下一局不同；不编造真实销量或市场数据。',
      '',
      '交付：给出 2–3 个机制明显不同的完整玩法方案。每个方案写清一句话核心体验、玩家动词与核心循环、合作/冲突结构、为什么会产生“名场面”、为什么不容易被当成换皮、8 周灰盒范围（做什么/明确不做什么）、一周内如何验证核心乐趣（可观察的失败判据）以及最大风险。',
    ].join('\n')

    const EXAMPLE_BRIEF_EN = [
      '# Original game design: 2–4 player short-session co-op game (8-week greybox vertical slice)',
      '',
      'A two-person team (one programmer + one design/art) wants to build a replayable original 2–4 player short-session co-op vertical slice in 8 weeks using placeholder art, to test whether the core gameplay is fun before investing in content. Target platform: PC (keyboard/mouse or gamepad), local same-screen first, optional simple room-code online; no accounts, matchmaking, leaderboards or large online services. Prototype budget: up to CNY 20,000.',
      '',
      'Goals: first-time players understand the basics within 60 seconds and feel a first laugh, argument or “one more round” impulse within 2 minutes; each round lasts 8–12 minutes and produces different memorable moments through player interaction rather than random numbers or fixed scripts; the core rules fit in one sentence yet five rounds still reveal new strategies, divisions of labour or playful sabotage without piling on levels or items; the two developers can ship at least one complete scene, the full 2–4 player core loop, win/lose and restart in 8 weeks.',
      '',
      'Hard constraints: original gameplay — do not reskin Overcooked, Pico Park, Among Us, Goose Goose Duck, Lethal Company or It Takes Two; no long narrative, open world, gear progression, gacha, microtransactions, ads or forced dailies; no reliance on realistic 3D art, motion capture, large text volume or large-scale online matchmaking; state the players’ verbs, when they co-operate or compete, win/lose and round-end conditions, and why the next round differs; do not invent real sales or market data.',
      '',
      'Deliverable: 2–3 complete gameplay concepts with clearly different mechanics. For each, cover the one-line core experience, player verbs and core loop, co-operation/conflict structure, why memorable moments emerge, why it is not a reskin, the 8-week greybox scope (what to build / what not to build), a one-week test with observable failure criteria, and the biggest risk.',
    ].join('\n')

    const EXAMPLES = {
      game: { zh: EXAMPLE_BRIEF_ZH, en: EXAMPLE_BRIEF_EN },
      product: {
        zh: [
          '# 产品 / 服务创新：为独立小店做零安装的熟客复购工具',
          '',
          '背景：社区里有很多 1–3 人的独立小店（咖啡、烘焙、花店），老板不擅长用系统，现有会员/外卖平台抽成高、操作重，熟客关系仍靠微信和记忆维持。目标是设计一个让老板愿意每天用、熟客愿意回头的轻量产品/服务概念，而不是又一个通用 CRM。',
          '',
          '目标用户与约束：主要使用者是 35–55 岁的店主，手机操作、每天只愿花 5 分钟；顾客不做下载注册。两人小团队，4 周内用现成工具和少量代码做出可试点的原型，预算 ≤5000 元；不能依赖刷好评、骚扰式群发、虚假折扣或平台抽成模式；不编造市场规模与调研数据。',
          '',
          '交付：给出 2–3 个机制明显不同的完整概念。每个写清一句话价值主张、核心使用场景与流程、关键角色为什么愿意参与、反馈环如何自然持续、与常见会员/社群工具的本质区别、4 周可验证的最小范围、一周内如何验证真实使用与失败判据、最大风险。',
        ].join('\n'),
        en: [
          '# Product / service innovation: a zero-install repeat-customer tool for small independent shops',
          '',
          'Context: neighbourhood shops with 1–3 staff (cafés, bakeries, florists) are not comfortable with software; existing loyalty/delivery platforms take large fees and add friction, so regulars are still remembered through chat and memory. Design a lightweight product or service concept that shop owners will actually use every day and regulars will gladly return to — not another generic CRM.',
          '',
          'Users and constraints: the primary user is a 35–55-year-old owner on a phone who will give it at most 5 minutes a day; customers should not download an app or register. A two-person team must build a pilotable prototype in 4 weeks using off-the-shelf tools and light code, budget ≤ CNY 5,000; no fake reviews, spammy group blasts, fake discounts or platform-commission model; do not invent market-size or survey data.',
          '',
          'Deliverable: 2–3 complete concepts with clearly different mechanics. For each, cover the one-line value proposition, core scenario and flow, why each key actor willingly takes part, how the feedback loop sustains itself, what makes it fundamentally different from common loyalty/community tools, the smallest 4-week scope, a one-week test with observable adoption and failure criteria, and the biggest risk.',
        ].join('\n'),
      },
      marketing: {
        zh: [
          '# 品牌 / 营销活动：让本地年轻人重新发现独立书店',
          '',
          '背景：一家开了 8 年的社区独立书店，熟客在流失，年轻人觉得“逛书店”离自己很远。预算有限，不投信息流大广告，不做打卡送礼品这类一次性活动。目标是在 3 周内设计一场有记忆点、能自然被拍照/转述、并且把线上注意力带回线下门店的活动或内容机制。',
          '',
          '目标与约束：受众是 18–30 岁的本地年轻人（学生、刚工作的人）；希望活动结束后留下可复用的关系或内容资产，而不只是热闹一天；预算 ≤8000 元，一人执行；不制造虚假稀缺或焦虑，不刷数据，不编造真实案例和效果数字；不依赖低俗擦边、恶意拉踩或未经授权的素材。',
          '',
          '交付：给出 2–3 个机制明显不同的活动/营销概念。每个写清一句话主题、参与者在现场与线上具体做什么、为什么愿意自发参与并告诉朋友、传播与到店之间如何形成闭环、3 周如何从小做起、一周内可观察的最小验证与失败判据、最大风险。',
        ].join('\n'),
        en: [
          '# Brand / campaign design: helping young locals rediscover an independent bookshop',
          '',
          'Context: an 8-year-old neighbourhood bookshop is losing regulars, and young people feel bookshops are not for them. Budget is limited — no big paid media and no one-off “check in for a free gift” stunt. Design a memorable activity or content mechanic that people naturally photograph and retell, and that turns online attention into actual visits within 3 weeks.',
          '',
          'Goals and constraints: audience is local 18–30-year-olds (students and early-career workers); after the campaign there should be a reusable relationship or content asset, not just one loud day; budget ≤ CNY 8,000, run by one person; no fake scarcity or anxiety, no bought engagement, no invented cases or performance numbers, no vulgarity or unauthorized assets.',
          '',
          'Deliverable: 2–3 campaign concepts with clearly different mechanics. For each, cover the one-line theme, what participants actually do in-store and online, why they join and tell friends on their own, how sharing loops back to visits, how to start small within 3 weeks, a one-week minimal test with observable failure criteria, and the biggest risk.',
        ].join('\n'),
      },
      content: {
        zh: [
          '# 内容 / 故事创意：讲给刚入行的年轻人听的职场小故事系列',
          '',
          '背景：想做一个面向 22–28 岁职场新人的短视频/图文故事栏目，每集 3–5 分钟。不做说教式的成功学，不靠贩卖焦虑，也不做悬浮的霸总剧情。希望每集围绕一个具体的工作瞬间，让观众看完想转给同事或朋友，并愿意追下一集。',
          '',
          '目标与约束：受众是刚工作 1–3 年、在团队沟通与自我怀疑中摸索的人；形态可以是短剧、访谈式故事、动画或图文轮播，但必须适合一两人小团队 2 周内做出样片；每集不限题材但要能围绕同一个栏目内核持续产出至少 10 集；不编造真实人物经历或数据，不涉及真实公司/品牌，不写违法或歧视内容。',
          '',
          '交付：给出 2–3 个机制明显不同的内容/故事方案。每个写清一句话栏目命题、核心人物/冲突与单集结构、观众为什么共鸣并愿意转发、如何低成本持续更新、为什么不容易被同质内容淹没、2 周样片范围、一周内如何验证完播/转发意愿与失败判据、最大风险。',
        ].join('\n'),
        en: [
          '# Content / story concept: a short workplace-story series for people starting their careers',
          '',
          'Context: a new short-video or illustrated story series for 22–28-year-old workplace newcomers, 3–5 minutes per episode. No preachy success formulas, no anxiety selling and no detached glossy fantasy. Every episode should centre on one concrete work moment that makes viewers want to forward it to a colleague and come back for the next episode.',
          '',
          'Goals and constraints: audience is people 1–3 years into work, figuring out teamwork and self-doubt; format can be short drama, interview-style story, animation or illustrated carousel, but a 1–2 person team must produce a sample within 2 weeks; the core concept must sustain at least 10 episodes; do not invent real people’s experiences or data, do not use real companies/brands, no unlawful or discriminatory content.',
          '',
          'Deliverable: 2–3 content concepts with clearly different mechanics. For each, cover the one-line editorial premise, central character/conflict and episode structure, why viewers feel seen and share it, how to keep producing cheaply, why it does not get lost in look-alike content, the 2-week sample scope, a one-week test of completion/share intent with failure criteria, and the biggest risk.',
        ].join('\n'),
      },
      course: {
        zh: [
          '# 课程 / 学习体验：让零基础成年人真正开口说英语的 7 天入门营',
          '',
          '背景：很多成年人学过多年英语，但仍然不敢开口。想设计一个 7 天、每天 15 分钟的线上入门学习体验，目标是让参与者在真实场景里完成第一次完整对话，并愿意继续学下去，而不是背单词打卡或看录播课。',
          '',
          '目标与约束：学员是 25–40 岁的职场人，基础薄弱、时间碎片化、害怕出错；一两位老师即可运营，预算有限，不做昂贵一对一外教，不用夸大承诺（如“7 天流利”），不制造羞耻感或焦虑；不编造学习效果数据，不涉及真实机构。',
          '',
          '交付：给出 2–3 个机制明显不同的学习体验/产品概念。每个写清一句话学习承诺、每天的具体动作与反馈、学员为什么愿意坚持、教师如何低成本提供个性化反馈、与常见背单词/录播课的本质区别、7 天最小范围、一周内如何验证开口行为与失败判据、最大风险。',
        ].join('\n'),
        en: [
          '# Course / learning experience: a 7-day beginner speaking bootcamp for adults who freeze up in English',
          '',
          'Context: many adults studied English for years but still dare not speak. Design a 7-day, 15-minutes-a-day online beginner experience that gets participants through a first complete real-life conversation and makes them want to continue — not vocabulary check-ins or recorded lectures.',
          '',
          'Goals and constraints: learners are 25–40-year-old working adults with weak basics, fragmented time and fear of mistakes; one or two teachers must be able to run it on a small budget, no expensive 1-on-1 foreign tutors, no exaggerated promises (like “fluent in 7 days”), no shaming or anxiety; do not invent learning-outcome data or use real institutions.',
          '',
          'Deliverable: 2–3 learning concepts with clearly different mechanics. For each, cover the one-line learning promise, the daily action and feedback, why learners stick with it, how teachers give personalized feedback at low cost, how it differs fundamentally from vocabulary apps or recorded courses, the smallest 7-day scope, a one-week test of speaking behaviour with failure criteria, and the biggest risk.',
        ].join('\n'),
      },
      general: {
        zh: [
          '# 通用设计：把社区快递驿站的取件流程重新设计得更省心',
          '',
          '背景与问题：社区快递驿站每天傍晚高峰排队约 15 分钟，居民要在一堆包裹里自己找货架号，老人看不清手机取件码，站长也忙得没空解释。别人通常的解法是再加柜子或让用户多等，但场地和预算都不允许。',
          '',
          '目标与边界：让第一次来的居民 1 分钟内知道包裹在哪、哪里排队、怎么取；让站长在最忙时也几乎不用额外解释。可用预算 ≤3000 元，一人兼职维护，不能要求居民下载新 App 或注册账号，不能增加大型硬件，不编造使用数据。',
          '',
          '这个示例可以原样生成，也可以整段替换成你想设计的任何对象（流程、空间、社区项目、工作方法等）。',
          '',
          '交付：给出 2–3 个机制明显不同的完整方案。每个写清一句话核心主张、关键角色具体怎么做、为什么他们会愿意参与或使用、反馈环如何运转、为什么不是换皮、最小可验证范围、一周内的验证方式与可观察失败判据、最大风险。',
        ].join('\n'),
        en: [
          '# General design: make parcel pickup at a neighbourhood station less painful',
          '',
          'Context and problem: every evening peak, residents queue about 15 minutes at the neighbourhood parcel station, then search shelves for their own package; older residents struggle to read pickup codes on their phones, while the station owner is too busy to explain. The usual fix is adding more lockers or asking people to wait — neither space nor budget allows that.',
          '',
          'Goals and boundaries: a first-time resident should know within 1 minute where their parcel is, where to queue and how to pick it up; the owner should need almost no extra explaining at peak time. Budget ≤ CNY 3,000, one part-time maintainer, no new app or account for residents, no big hardware, no invented usage data.',
          '',
          'This example can be generated as-is, or replaced entirely with any object you want to design (process, space, community project, way of working, etc.).',
          '',
          'Deliverable: 2–3 complete concepts with clearly different mechanics. For each, cover the one-line core idea, what key actors concretely do, why they willingly join or use it, how the feedback loop works, why it is not a reskin, the smallest testable scope, a one-week test with observable failure criteria, and the biggest risk.',
        ].join('\n'),
      },
    }

    const TOPICS = [
      { id: 'game', labelKey: 'modeGame', descKey: 'modeGameDesc', briefKey: 'briefGame', exampleKey: 'game' },
      { id: 'product', labelKey: 'modeProduct', descKey: 'modeProductDesc', briefKey: 'briefProduct', exampleKey: 'product' },
      { id: 'marketing', labelKey: 'modeMarketing', descKey: 'modeMarketingDesc', briefKey: 'briefMarketing', exampleKey: 'marketing' },
      { id: 'content', labelKey: 'modeContent', descKey: 'modeContentDesc', briefKey: 'briefContent', exampleKey: 'content' },
      { id: 'course', labelKey: 'modeCourse', descKey: 'modeCourseDesc', briefKey: 'briefCourse', exampleKey: 'course' },
      { id: 'general', labelKey: 'modeGeneral', descKey: 'modeGeneralDesc', briefKey: 'briefGeneral', exampleKey: 'general' },
    ]
    function topicById(id) {
      return TOPICS.find((m) => m.id === id) || TOPICS[0]
    }
    function exampleForMode(topicId, ctx) {
      const topic = topicById(topicId)
      const set = EXAMPLES[topic.exampleKey] || EXAMPLES.general
      return localeIdOf(ctx).startsWith('en') ? set.en : set.zh
    }

    const DICT = {
      zh: {
        navLabel: '设计工作台',
        eyebrow: 'PLANDIVERGENCE / MULTI-MODE DESIGN',
        panelTitle: 'PlanDivergence 多模式设计工作台',
        panelSubtitle: '选一个设计模式：可设计游戏玩法、产品服务、品牌活动、内容故事、课程体验，或任何自定义主题。先用 Creative 四阶段/游戏双轨发散，或 Direct 快速直出；需要时打开「AI审核」，只出提案、不写正式计划。',
        modeLabel: '设计主题',
        modeLabelHint: '主题决定示例简报与字段提示，生成方式决定调用次数与流程。切换主题或生成方式会清空当前结果；已改写的简报会保留。',
        metaTopic: '示例简报 · 可选 Creative 或 Direct',
        engineLabel: '生成方式',
        engineCreative: 'Creative 四阶段（4 次调用）',
        engineDirect: 'Direct 单次直出（1 次调用）',
        engineGameFixed: '游戏玩法设计固定走 Direct + Creative 双轨（5 次调用，可由人并排比较）',
        briefKeptNotice: '已保留你改写的简报；点「重置为示例简报」可载入当前主题示例',
        criteriaNotAppliedHint: '当前「AI审核」开关关闭：这些标准不会在本次生成时自动生效；生成后可到结果页点「为当前提案运行 AI 审核」，按点击时输入的标准审核（留空则用默认量表）。',
        modeGame: '游戏玩法设计',
        modeGameDesc: '双轨提案：Direct 强直出 + Creative 四阶段，适合游戏机制探索',
        modeProduct: '产品 / 服务设计',
        modeProductDesc: '为产品、服务或小工具设计差异化概念与验证路径',
        modeMarketing: '品牌 / 营销活动',
        modeMarketingDesc: '活动、传播、品牌体验与增长机制',
        modeContent: '内容 / 故事创意',
        modeContentDesc: '栏目、故事、短视频或内容产品',
        modeCourse: '课程 / 学习体验',
        modeCourseDesc: '课程、学习路径或训练体验',
        modeGeneral: '通用 / 自定义',
        modeGeneralDesc: '任何主题：流程、空间、社区、工作方法……按你的简报来',
        modeDirect: '快速直出',
        modeDirectDesc: '单次强直出，最快拿到 2–3 条不同方向的方案',
        metaGame: '双轨 · 5 次调用 · AI审核 +2',
        metaCreative: 'Creative 四阶段 · 4 次调用 · AI审核 +2',
        metaDirect: 'Direct 单次直出 · 1 次调用 · AI审核 +2',
        briefGame: '游戏玩法设计简报',
        briefProduct: '产品 / 服务设计简报',
        briefMarketing: '品牌 / 营销活动简报',
        briefContent: '内容 / 故事创意简报',
        briefCourse: '课程 / 学习体验简报',
        briefGeneral: '设计简报（任何类型）',
        briefLabel: '设计简报',
        briefPlaceholder: '写出背景、目标用户/参与者、目标与时间/人手/预算等硬约束，以及最想验证的问题……',
        loadExample: '重置为示例简报',
        exampleLoaded: '已重置为示例简报，可直接修改或生成',
        examplePrefilled: '当前为示例简报（可直接改写）· 不会自动发起调用',
        workspaceLabel: '保存到工作区',
        workspaceHint: '产物写入该工作区的 .plan-divergence/runs 目录。',
        workspaceLoading: '正在读取工作区…请稍候。',
        workspaceError: '读取工作区失败，暂时无法确定产物保存位置；请刷新页面后重试。',
        workspaceEmpty: '没有可用工作区，无法确定产物保存位置；请先在 DSH 中打开一个工作区。',
        workspaceRequiredError: '请先选择工作区，再生成或运行 AI 审核。',
        workspaceInvalidError: '所选工作区不可访问或已失效，请重新选择。',
        aiReviewLabel: 'AI审核',
        aiReviewHint: '打开后，生成时自动附带 AI 审核：2 位独立 AI 盲评员按下方「AI审核标准」（留空则用默认量表）匿名打分并排序，额外 2 次调用。默认关闭；也可先生成，再在结果页为当前提案单独运行（同样 +2 次，不重新生成提案）。',
        switchOn: '已开启',
        switchOff: '已关闭',
        costNoReview: '将运行 5 次模型调用（Direct 1 + Creative 4）',
        costWithReview: '将运行 7 次模型调用（Direct 1 + Creative 4 + AI审核 2）',
        costCreative: '将运行 4 次模型调用（Creative Mode 四阶段）',
        costCreativeReview: '将运行 6 次模型调用（Creative 4 + AI审核 2）',
        costDirect: '将运行 1 次模型调用（Direct Mode 强直出）',
        costDirectReview: '将运行 3 次模型调用（Direct 1 + AI审核 2）',
        generate: '生成玩法提案',
        generateCreative: '生成创意提案',
        generatingBtn: '生成中，请稍候…',
        generating: '生成中',
        progressTitle: '正在生成玩法提案',
        progressDirect: 'Direct Mode：强单次直出（1 次调用）',
        progressCreative: 'Creative Mode：四阶段协议（4 次调用）',
        progressCreativeFour: 'Creative Mode：采种 → 碰撞杂交 → 现实审稿 → 成品（4 次调用）',
        progressReview: 'AI审核：2 位独立盲评员（2 次调用）',
        progressRouteDsh: 'DSH 模型桥接 · {provider} / {model}',
        progressRoute: '当前模型路由 · {provider} / {model}',
        progressWaiting: '正在解析模型路由…',
        progressNoteDsh: '模型请求经 DSH 宿主 LLM 服务路由，使用你在 DSH 中选定的模型与凭据；下面的实际请求状态会实时更新。',
        progressRunningRequest: '进行中…',
        progressRequestDone: '{ms} ms · {tokens} tokens',
        progressRequestFailed: '失败：{msg}',
        stageDirect: 'Direct 强直出',
        stageSeed: 'Creative 1/4 · 采种',
        stageHybrid: 'Creative 2/4 · 杂交',
        stageCritique: 'Creative 3/4 · 现实审稿',
        stageFinalize: 'Creative 4/4 · 成品修补',
        stageReview: 'AI 审核 · 盲评',
        progressIndeterminate: '请保持本面板打开：离开或切换侧栏入口会取消本次生成。时间取决于提供方；无审核时约 5 次调用，开启审核时约 7 次。',
        progressIndeterminateGeneric: '请保持本面板打开：离开或切换侧栏入口会取消本次生成。时间取决于提供方；实际调用次数以运行结果为准。',
        elapsed: '已用 {s} 秒',
        cancel: '取消生成',
        cancelReview: '取消审核',
        cancelled: '已取消本次生成；简报与开关状态已保留。',
        reviewCancelled: '已取消 AI 审核；现有提案保留。',
        statusStarted: '已开始生成提案。请保持本面板打开。',
        statusCompleted: '生成完成：{direct} 条 Direct 提案 + {creative} 条 Creative 提案。',
        statusCompletedReview: '生成完成：{direct} 条 Direct 提案 + {creative} 条 Creative 提案，含 AI 审核。',
        statusCompletedCreative: '生成完成：共 {n} 条提案。',
        statusCompletedCreativeReview: '生成完成：共 {n} 条提案，含 AI 审核。',
        statusFailed: '生成未完成。',
        statusReviewStarted: '已开始为当前提案运行 AI 审核。',
        statusReviewCompleted: 'AI 审核完成，合议首选 {title}。',
        statusReviewFailed: 'AI 审核未完成，现有提案保留。',
        errorTitle: '这次生成没有完成',
        emptyBrief: '请先填写当前模式的简报。',
        networkError: '无法连接到插件后端，请确认 PlanDivergence 插件正在运行后重试。',
        retry: '重试',
        mockWarning: '离线 Mock：当前输出仅用于演示流程与界面结构，不代表真实模型创意或评审水平。',
        realBadge: '模型生成',
        mockBadge: '离线 Mock',
        resultMeta: '{provider} / {model} · 共 {requests} 次调用 · 运行 {runId}',
        tabsAria: '结果视图',
        tabsProposals: '玩法提案',
        tabsCreative: '提案',
        tabsReview: 'AI 审核',
        directTrack: 'Track A · Direct Mode（强单次直出）',
        creativeTrack: 'Track B · Creative Mode（四阶段协议）',
        directHeading: 'Direct Mode · 强单次直出',
        creativeHeading: 'Creative Mode · 四阶段协议',
        processSeeds: '采种 {n} 颗',
        processHybrids: '杂交方向 {n} 个',
        processCritiques: '审稿意见 {n} 条',
        defaultAnswerTitle: '标准答案靶心（采种时要逃逸的默认做法）',
        badgeDirect: 'Direct 单次直出',
        badgeCreative: 'Creative 四阶段',
        badgeDual: 'Direct + Creative 双轨',
        finalistCount: '{n} 条',
        sourceDirect: 'Direct',
        sourceCreative: 'Creative',
        sectionOneLine: '一句话命题',
        sectionMechanism: '完整机制',
        sectionNovelty: '核心新颖点',
        sectionSelfInterest: '关键行动者为何愿意参与',
        sectionFeedback: '核心反馈环',
        sectionTest: '一周内最小验证',
        sectionFail: '失败判据',
        sectionRisk: '最大风险',
        sectionMore: '一周测试、失败判据与最大风险',
        reviewTitle: 'AI 审核结果',
        reviewNote: 'AI 审核只是匿名文本推演，不是人类试玩；分数只用于辅助比较，不能替代实际灰盒验证。',
        reviewMockNote: '这些分数是离线 Mock 示例，仅演示流程，不代表真实模型评审水平。',
        reviewScaleNote: '留空「AI审核标准」时使用默认量表：游戏玩法按 2 人、8 周、≤2 万元、占位美术灰盒五维；其他模式按通用设计五维（目标契合、原创差异、可执行性、行动者意愿、验证清晰度）。填写自定义标准后，AI 严格按你的标准逐条打分。',
        reviewCriteriaLabel: 'AI审核标准（可选，每行一条）',
        reviewCriteriaPlaceholder: '留空使用默认量表；也可以自己写，例如：\n目标用户价值：是否解决一个真实且高频的痛点\n落地成本：一周内能否做出可测试的原型\n原创差异：是否只是换皮或堆概念',
        reviewCriteriaHint: '每行一条，最多 8 条；每条由 AI 按 0–10 整数打分，总分 = 各条之和。可写「维度名：说明」或只写维度名。',
        reviewCriteriaTooMany: '自定义 AI 审核标准最多支持 8 条，请合并或精简后再生成或审核。',
        reviewCriteriaSourceCustom: '本次采用：用户自定义 {n} 条标准',
        reviewCriteriaSourceGeneral: '本次采用：通用设计默认五维',
        reviewCriteriaSourceGame: '本次采用：游戏玩法默认五维',
        reviewLanguageNote: 'AI 审核提示词与判词目前以中文输出。',
        reviewOptionalTitle: '可选：AI 审核',
        reviewOptionalHint: '当前提案尚未审核。可只为这批提案运行 AI 审核：2 位独立 AI 盲评员按点击时输入的「AI审核标准」（留空则用当前默认量表）匿名打分并排序，额外 2 次调用，不重新生成提案。',
        runReview: '为当前提案运行 AI 审核（+2 次调用）',
        reviewRunning: '正在运行 AI 审核（2 位评审，2 次调用）…',
        reviewFailedTitle: 'AI 审核未完成',
        reviewFailedRetry: '现有提案仍保留，可以稍后重试为当前提案运行 AI 审核。',
        reviewFailedInline: 'AI 审核未完成：{msg}。提案已生成，可在下方重试「为当前提案运行 AI 审核」。',
        reviewConsensus: '合议首选',
        reviewConsensusMine: '按两位独立 AI 评审的总分均值排序第一',
        reviewRanking: '排序与评分',
        colRank: '排名',
        colIdea: '方案',
        colSource: '来源',
        colTotal: '总分均值',
        colTotalDynamic: '总分均值 /{max}',
        colFirstHook: '玩法清晰',
        colStories: '名场面',
        colReplay: '重玩',
        colOriginality: '原创',
        colFeasibility: '8 周可行',
        colWillingness: '评审意愿',
        designerShort: '设计',
        producerShort: '制作',
        willingYes: '愿意',
        willingConditional: '有条件愿意',
        willingNo: '不愿意',
        scoreSplit: 'D {d} / P {p}',
        reviewNotEnabled: '本次运行未开启 AI 审核。需要时打开「AI审核」开关再生成。',
        reviewerDesigner: '设计师视角',
        reviewerProducer: '制作人视角',
        reviewerDesignerDesc: '重第一分钟体验、涌现故事与原创度',
        reviewerProducerDesc: '重 8 周可行性、激励闭环与第二局是否还好笑',
        reviewerDesignerGeneral: '评审 A · 设计/创意视角',
        reviewerProducerGeneral: '评审 B · 落地/制作视角',
        reviewerDesignerGeneralDesc: '重真实用户价值、原创差异与体验完整性',
        reviewerProducerGeneralDesc: '重资源边界、执行成本、行动者意愿与验证设计',
        reviewerPickTopGeneral: '最推荐先验证',
        reviewerPickSurprisingGeneral: '最意外但细想有道理',
        reviewerPickOverhypedGeneral: '最名不副实 / 最该淘汰',
        reviewerPickTop: '最想立刻做灰盒',
        reviewerPickSurprising: '最意外但细想有道理',
        reviewerPickOverhyped: '最名不副实 / 最该淘汰',
        reviewerVerdicts: '逐条评分与判词',
        resultFiles: '产物',
        fileProposals: '并列提案',
        fileSummary: '方案报告',
        fileReview: 'AI 审核报告',
        fileRunDir: '运行目录',
        fileWorkspace: '保存工作区',
        badgeWithReview: '含 AI 审核',
        tableScrollHint: '可横向滚动查看全部列',
        resultNext: '下一步：由人挑 1–2 条做一周灰盒或纸面验证；所有方案均未试玩，本工具不写正式计划、不构成执行授权。',
        resultNextCreative: '下一步：由人挑 1–2 条做一周小范围验证或原型；所有方案均未验证，本工具不写正式计划、不构成执行授权。',
        footerNote: 'PlanDivergence 只生成创意提案与参考性评审，不试玩、不验证效果、不修改任何正式计划。',
        briefChars: '{n} 字',
        openAiReviewTab: '查看 AI 审核',
        clearCriteria: '清空',
      },
      en: {
        navLabel: 'Design lab',
        eyebrow: 'PLANDIVERGENCE / MULTI-MODE DESIGN',
        panelTitle: 'PlanDivergence multi-mode design workbench',
        panelSubtitle: 'Pick a design mode: game design, product/service, brand campaign, content/story, course/learning, or any custom topic. Diverge with Creative four-stage or the game dual-track, or go fast with Direct; turn on AI review if needed. Proposals only — no formal plan is written.',
        modeLabel: 'Design topic',
        modeLabelHint: 'The topic sets the example brief and field labels; the generation method sets the process and call count. Switching topic or generation method clears the current result; an edited brief is kept.',
        metaTopic: 'Example brief · Creative or Direct',
        engineLabel: 'Generation method',
        engineCreative: 'Creative four-stage (4 calls)',
        engineDirect: 'Direct single-shot (1 call)',
        engineGameFixed: 'Game design always runs the Direct + Creative dual track (5 calls) so a human can compare both.',
        briefKeptNotice: 'Your edited brief was kept; click “Reset example brief” to load this topic’s example.',
        criteriaNotAppliedHint: 'The AI review switch is off: these criteria will not run automatically with this generation. After generating, click “Run AI review on these proposals” in the result to review with the criteria entered at that moment (or the default rubric when empty).',
        modeGame: 'Game design',
        modeGameDesc: 'Dual track: Direct strong single-shot + Creative four-stage for game mechanics',
        modeProduct: 'Product / service design',
        modeProductDesc: 'Differentiated concepts and validation paths for products, services or tools',
        modeMarketing: 'Brand / campaign',
        modeMarketingDesc: 'Events, communications, brand experience and growth mechanics',
        modeContent: 'Content / story',
        modeContentDesc: 'Editorial formats, stories, short video or content products',
        modeCourse: 'Course / learning experience',
        modeCourseDesc: 'Courses, learning paths or training experiences',
        modeGeneral: 'General / custom',
        modeGeneralDesc: 'Anything: process, space, community, work method — bring your own brief',
        modeDirect: 'Quick direct',
        modeDirectDesc: 'One strong single-shot call for 2–3 different directions, fastest turnaround',
        metaGame: 'Dual track · 5 calls · AI review +2',
        metaCreative: 'Creative four-stage · 4 calls · AI review +2',
        metaDirect: 'Direct single-shot · 1 call · AI review +2',
        briefGame: 'Game design brief',
        briefProduct: 'Product / service design brief',
        briefMarketing: 'Brand / campaign brief',
        briefContent: 'Content / story brief',
        briefCourse: 'Course / learning experience brief',
        briefGeneral: 'Design brief (any topic)',
        briefLabel: 'Design brief',
        briefPlaceholder: 'Describe the context, target users/participants, goals and hard constraints (time/team/budget), and what you most want to validate…',
        loadExample: 'Reset example brief',
        exampleLoaded: 'Example brief reset — edit or generate',
        examplePrefilled: 'Example brief prefilled (edit freely) · no call starts automatically',
        workspaceLabel: 'Save to workspace',
        workspaceHint: 'Artifacts are written under this workspace’s .plan-divergence/runs directory.',
        workspaceLoading: 'Loading workspaces… please wait.',
        workspaceError: 'Could not load workspaces, so the output location is unknown. Refresh the page and try again.',
        workspaceEmpty: 'No workspace is available, so the output location is unknown. Open a workspace in DSH first.',
        workspaceRequiredError: 'Select a workspace before generating or running AI review.',
        workspaceInvalidError: 'The selected workspace is unavailable; choose another one.',
        aiReviewLabel: 'AI review',
        aiReviewHint: 'When on, generation includes AI review: two independent blind AI reviewers score and rank every proposal using the “AI review criteria” below (or the default rubric when empty); +2 calls. Off by default. You can also generate first, then run AI review on those exact proposals from the result (+2 calls, no regeneration).',
        switchOn: 'On',
        switchOff: 'Off',
        costNoReview: 'Runs 5 model calls (Direct 1 + Creative 4)',
        costWithReview: 'Runs 7 model calls (Direct 1 + Creative 4 + AI review 2)',
        costCreative: 'Runs 4 model calls (Creative Mode four-stage)',
        costCreativeReview: 'Runs 6 model calls (Creative 4 + AI review 2)',
        costDirect: 'Runs 1 model call (Direct Mode single-shot)',
        costDirectReview: 'Runs 3 model calls (Direct 1 + AI review 2)',
        generate: 'Generate playable ideas',
        generateCreative: 'Generate proposals',
        generatingBtn: 'Generating…',
        generating: 'Generating',
        progressTitle: 'Generating game design proposals',
        progressDirect: 'Direct Mode: one strong single-shot call',
        progressCreative: 'Creative Mode: four-stage protocol (4 calls)',
        progressCreativeFour: 'Creative Mode: seed → collide & hybridize → reality critique → finalists (4 calls)',
        progressReview: 'AI review: 2 independent blind reviewers (2 calls)',
        progressRouteDsh: 'DSH model bridge · {provider} / {model}',
        progressRoute: 'Current model route · {provider} / {model}',
        progressWaiting: 'Resolving model route…',
        progressNoteDsh: 'Model requests are routed through the DSH host LLM service using the model and credentials you selected in DSH; live request states update below.',
        progressRunningRequest: 'running…',
        progressRequestDone: '{ms} ms · {tokens} tokens',
        progressRequestFailed: 'failed: {msg}',
        stageDirect: 'Direct single-shot',
        stageSeed: 'Creative 1/4 · seeding',
        stageHybrid: 'Creative 2/4 · hybridizing',
        stageCritique: 'Creative 3/4 · reality critique',
        stageFinalize: 'Creative 4/4 · final polish',
        stageReview: 'AI review · blind scoring',
        progressIndeterminate: 'Keep this panel open: leaving or switching sidebar entries cancels this run. Timing depends on the provider; about 5 calls without AI review, 7 with it.',
        progressIndeterminateGeneric: 'Keep this panel open: leaving or switching sidebar entries cancels this run. Timing depends on the provider; the final result shows the actual call count.',
        elapsed: '{s}s elapsed',
        cancel: 'Cancel generation',
        cancelReview: 'Cancel review',
        cancelled: 'Generation cancelled; your brief and switch are kept.',
        reviewCancelled: 'AI review cancelled; your current proposals are kept.',
        statusStarted: 'Generation started. Keep this panel open.',
        statusCompleted: 'Done: {direct} Direct proposals + {creative} Creative proposals.',
        statusCompletedReview: 'Done: {direct} Direct proposals + {creative} Creative proposals, with AI review.',
        statusCompletedCreative: 'Done: {n} proposals.',
        statusCompletedCreativeReview: 'Done: {n} proposals, with AI review.',
        statusFailed: 'Generation did not finish.',
        statusReviewStarted: 'AI review started for the current proposals.',
        statusReviewCompleted: 'AI review complete; consensus pick {title}.',
        statusReviewFailed: 'AI review did not finish; current proposals are kept.',
        errorTitle: 'Generation did not finish',
        emptyBrief: 'Please write a brief for the current mode first.',
        networkError: 'Could not reach the plugin host. Check that PlanDivergence is running and try again.',
        retry: 'Try again',
        mockWarning: 'Offline Mock: this output only demonstrates the flow and UI structure; it does not represent real model creativity or review quality.',
        realBadge: 'Model generated',
        mockBadge: 'Offline Mock',
        resultMeta: '{provider} / {model} · {requests} total calls · run {runId}',
        tabsAria: 'Result views',
        tabsProposals: 'Playable ideas',
        tabsCreative: 'Proposals',
        tabsReview: 'AI review',
        directTrack: 'Track A · Direct Mode (one strong single-shot)',
        creativeTrack: 'Track B · Creative Mode (four-stage protocol)',
        directHeading: 'Direct Mode · one strong single-shot',
        creativeHeading: 'Creative Mode · four-stage protocol',
        processSeeds: '{n} seeds',
        processHybrids: '{n} hybrid directions',
        processCritiques: '{n} critiques',
        defaultAnswerTitle: 'Default-answer bullseye (the obvious answer seeds try to escape)',
        badgeDirect: 'Direct single-shot',
        badgeCreative: 'Creative four-stage',
        badgeDual: 'Direct + Creative dual track',
        finalistCount: '{n} ideas',
        sourceDirect: 'Direct',
        sourceCreative: 'Creative',
        sectionOneLine: 'One-line pitch',
        sectionMechanism: 'How it works',
        sectionNovelty: 'Core novelty',
        sectionSelfInterest: 'Why key actors take part',
        sectionFeedback: 'Core feedback loop',
        sectionTest: 'One-week minimal validation',
        sectionFail: 'Failure criteria',
        sectionRisk: 'Biggest risk',
        sectionMore: 'One-week test, failure criteria and biggest risk',
        reviewTitle: 'AI review result',
        reviewNote: 'AI review is a blind text-only assessment, not a human playtest. Scores are for comparison only and never replace a greybox test.',
        reviewMockNote: 'These scores are offline Mock examples that only demonstrate the flow — not real model review quality.',
        reviewScaleNote: 'When “AI review criteria” is left empty, the default rubric applies: game design uses the five game dimensions (assuming a 2-person, 8-week, ≤¥20,000 greybox with placeholder art); other modes use the generic design five (goal fit, originality, feasibility, actor incentive, validation clarity). When you enter custom criteria, AI reviewers score strictly against your criteria.',
        reviewCriteriaLabel: 'AI review criteria (optional, one per line)',
        reviewCriteriaPlaceholder: 'Leave empty for the default rubric, or write your own, e.g.:\nUser value: does it solve a real, frequent pain point?\nCost to test: can a testable prototype be built in one week?\nOriginality: is it just a reskin or jargon?',
        reviewCriteriaHint: 'One criterion per line, up to 8; each is scored as an integer 0–10 and the total is their sum. Use “Name: description” or just a name.',
        reviewCriteriaTooMany: 'Custom AI review criteria support at most 8 lines; merge or shorten them before generating or reviewing.',
        reviewCriteriaSourceCustom: 'Rubric: {n} user-defined criteria',
        reviewCriteriaSourceGeneral: 'Rubric: generic design default five',
        reviewCriteriaSourceGame: 'Rubric: game design default five',
        reviewLanguageNote: 'AI reviewer prompts and verdicts are currently produced in Chinese.',
        reviewOptionalTitle: 'Optional: AI review',
        reviewOptionalHint: 'These proposals have not been reviewed. You can review this exact set only: two independent blind AI reviewers score and rank them using the “AI review criteria” entered at the moment you click (or the current default rubric when empty), +2 calls, without regenerating proposals.',
        runReview: 'Run AI review on these proposals (+2 calls)',
        reviewRunning: 'Running AI review (2 reviewers, 2 calls)…',
        reviewFailedTitle: 'AI review did not finish',
        reviewFailedRetry: 'Your proposals are kept; you can retry AI review on them later.',
        reviewFailedInline: 'AI review did not finish: {msg}. The proposals are ready — retry “Run AI review on these proposals” below.',
        reviewConsensus: 'Consensus pick',
        reviewConsensusMine: 'Ranked first by mean total score across the two independent blind AI reviewers',
        reviewRanking: 'Ranking and scores',
        colRank: 'Rank',
        colIdea: 'Idea',
        colSource: 'Source',
        colTotal: 'Mean total',
        colTotalDynamic: 'Mean total /{max}',
        colFirstHook: 'First-minute hook',
        colStories: 'Story moments',
        colReplay: 'Replay depth',
        colOriginality: 'Originality',
        colFeasibility: '8-week feasibility',
        colWillingness: 'Reviewer willingness',
        designerShort: 'D',
        producerShort: 'P',
        willingYes: 'Willing',
        willingConditional: 'Conditional',
        willingNo: 'Not willing',
        scoreSplit: 'D {d} / P {p}',
        reviewNotEnabled: 'AI review was not enabled for this run. Turn on the AI review switch and generate again if needed.',
        reviewerDesigner: 'Design director view',
        reviewerProducer: 'Producer view',
        reviewerDesignerDesc: 'First-minute fun, emergent story moments and originality',
        reviewerProducerDesc: '8-week feasibility, incentive loops and whether round two still lands',
        reviewerDesignerGeneral: 'Reviewer A · design / creative view',
        reviewerProducerGeneral: 'Reviewer B · delivery / producer view',
        reviewerDesignerGeneralDesc: 'Real user value, originality and completeness of experience',
        reviewerProducerGeneralDesc: 'Resource limits, delivery cost, actor incentives and validation design',
        reviewerPickTopGeneral: 'Validate this first',
        reviewerPickSurprisingGeneral: 'Most surprising but defensible',
        reviewerPickOverhypedGeneral: 'Most overhyped / first to drop',
        reviewerPickTop: 'Greybox this first',
        reviewerPickSurprising: 'Most surprising but defensible',
        reviewerPickOverhyped: 'Most overhyped / first to drop',
        reviewerVerdicts: 'Per-idea scores and verdicts',
        resultFiles: 'Artifacts',
        fileProposals: 'Side-by-side proposals',
        fileSummary: 'Proposal report',
        fileReview: 'AI review report',
        fileRunDir: 'Run directory',
        fileWorkspace: 'Workspace',
        badgeWithReview: 'AI review included',
        tableScrollHint: 'Scroll horizontally to see all columns',
        resultNext: 'Next: pick 1–2 ideas for a one-week greybox or paper test. All proposals are untested; this tool never writes a formal plan or grants execution authority.',
        resultNextCreative: 'Next: pick 1–2 proposals for a one-week small validation or prototype. All proposals are unverified; this tool never writes a formal plan or grants execution authority.',
        footerNote: 'PlanDivergence only generates creative proposals and reference reviews. It does not playtest, validate outcomes or modify any formal plan.',
        briefChars: '{n} characters',
        openAiReviewTab: 'Open AI review',
        clearCriteria: 'Clear',
      },
    }

    const CSS = [
      '.pd-root{box-sizing:border-box;flex:1 1 0%;min-height:0;height:100%;width:100%;max-width:1040px;margin:0 auto;padding:28px 28px 44px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:14px;line-height:1.65;}',
      '.pd-root *{box-sizing:border-box;}',
      '.pd-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}',
      '.pd-header{padding:4px 0 20px;border-bottom:1px solid var(--dsw-alias-border-l1);margin-bottom:20px;}',
      '.pd-eyebrow{font-size:11px;letter-spacing:.12em;font-weight:650;color:var(--dsw-alias-label-tertiary);margin-bottom:8px;}',
      '.pd-title{font-size:24px;line-height:1.25;font-weight:680;margin:0 0 8px;color:var(--dsw-alias-label-primary);}',
      '.pd-subtitle{margin:0;color:var(--dsw-alias-label-secondary);max-width:780px;}',
      '.pd-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:20px;margin-bottom:18px;container-type:inline-size;}',
      '.pd-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px;}',
      '.pd-mode{appearance:none;text-align:left;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:10px;padding:10px 11px;cursor:pointer;font:inherit;display:flex;flex-direction:column;gap:4px;min-height:86px;}',
      '.pd-mode:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.pd-mode.is-active{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}',
      '.pd-mode:disabled{opacity:.6;cursor:not-allowed;}',
      '.pd-mode:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}',
      '.pd-mode-name{font-weight:660;font-size:13.5px;line-height:1.35;}',
      '.pd-mode-desc{font-size:11.5px;line-height:1.45;color:var(--dsw-alias-label-secondary);font-weight:400;}',
      '.pd-mode-meta{font-size:10.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary);margin-top:auto;padding-top:2px;}',
      '.pd-engine{margin-top:12px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);}',
      '.pd-engine-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
      '.pd-engine-group{display:flex;gap:6px;flex-wrap:wrap;}',
      '.pd-engine-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 10px;font:inherit;font-size:12.5px;font-weight:560;cursor:pointer;}',
      '.pd-engine-btn:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.pd-engine-btn.is-active{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);color:var(--dsw-alias-brand-primary);}',
      '.pd-engine-btn:disabled{opacity:.6;cursor:not-allowed;}',
      '.pd-engine-btn:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}',
      '.pd-field-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;}',
      '.pd-field-head .pd-label{flex:0 0 auto;white-space:nowrap;}',
      '.pd-label{font-weight:620;color:var(--dsw-alias-label-primary);}',
      '.pd-link{appearance:none;border:0;background:transparent;color:var(--dsw-alias-brand-primary);cursor:pointer;font:inherit;font-size:13px;padding:3px 4px;border-radius:6px;}',
      '.pd-link:hover{text-decoration:underline;}',
      '.pd-link:disabled,.pd-select:disabled{opacity:.5;cursor:not-allowed;text-decoration:none;}',
      '.pd-link:focus-visible,.pd-btn:focus-visible,.pd-switch:focus-visible,.pd-tab:focus-visible,.pd-select:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}',
      '.pd-textarea{width:100%;resize:vertical;min-height:190px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px 13px;font:inherit;line-height:1.65;}',
      '.pd-textarea:focus{outline:2px solid var(--dsw-focus-ring-color);outline-offset:1px;border-color:var(--dsw-alias-brand-primary);}',
      '.pd-textarea::placeholder{color:var(--dsw-alias-label-tertiary);}',
      '.pd-textarea:disabled{opacity:.65;cursor:not-allowed;}',
      '.pd-counter{font-size:12px;color:var(--dsw-alias-label-tertiary);text-align:right;margin-top:4px;}',
      '.pd-counter.is-warning{color:var(--dsw-alias-state-warn-primary);}',
      '.pd-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px;}',
      '.pd-select{min-width:0;flex:1 1 220px;max-width:100%;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:7px 10px;font:inherit;font-size:13px;}',
      '.pd-hint{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.55;}',
      '.pd-hint.is-warning{color:var(--dsw-alias-state-warn-primary);}',
      '.pd-switch-row{display:flex;gap:12px;align-items:flex-start;margin-top:18px;padding-top:16px;border-top:1px solid var(--dsw-alias-border-l1);}',
      '.pd-switch{position:relative;flex:0 0 auto;width:40px;height:23px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);cursor:pointer;padding:0;transition:background .15s ease,border-color .15s ease;}',
      '.pd-switch.is-on{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);}',
      '.pd-switch:disabled{opacity:.55;cursor:not-allowed;}',
      '.pd-switch-thumb{position:absolute;top:2px;left:2px;width:17px;height:17px;border-radius:50%;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);transition:transform .15s ease;}',
      '.pd-switch.is-on .pd-switch-thumb{transform:translateX(17px);border-color:var(--dsw-alias-bg-base);}',
      '.pd-switch-copy{min-width:0;}',
      '.pd-criteria{margin-top:12px;padding:12px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);}',
      '.pd-criteria-head{display:flex;justify-content:space-between;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:6px;}',
      '.pd-criteria .pd-textarea{min-height:96px;font-size:13px;}',
      '.pd-switch-label{display:inline-block;font-weight:650;color:var(--dsw-alias-label-primary);cursor:pointer;margin-bottom:2px;}',
      '.pd-switch-state{margin-left:6px;font-size:12px;font-weight:520;color:var(--dsw-alias-label-secondary);}',
      '.pd-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:18px;}',
      '.pd-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:9px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;}',
      '.pd-btn:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.pd-btn-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}',
      '.pd-btn-primary:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.pd-btn:disabled{opacity:.55;cursor:not-allowed;}',
      '.pd-btn-small{padding:5px 10px;font-size:12.5px;border-radius:7px;}',
      '.pd-progress{margin-top:16px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);}',
      '.pd-progressbar{height:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);overflow:hidden;margin-bottom:10px;}',
      '.pd-progressbar > span{display:block;width:38%;height:100%;border-radius:inherit;background:var(--dsw-alias-brand-primary);animation:pd-slide 1.15s ease-in-out infinite;}',
      '@keyframes pd-slide{0%{transform:translateX(-110%);}100%{transform:translateX(300%);}}',
      '@media (prefers-reduced-motion: reduce){.pd-progressbar > span{animation:none;width:100%;opacity:.65;}}',
      '.pd-progress-list{display:flex;flex-direction:column;gap:2px;font-size:13px;color:var(--dsw-alias-label-secondary);margin-bottom:6px;}',
      '.pd-progress-item::before{content:"→ ";color:var(--dsw-alias-label-tertiary);}',
      '.pd-progress-foot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--dsw-alias-label-tertiary);}',
      '.pd-live{margin-top:8px;padding-top:8px;border-top:1px dashed var(--dsw-alias-border-l1);}',
      '.pd-live-route{margin:0 0 3px;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary);}',
      '.pd-live-list{display:flex;flex-direction:column;gap:3px;margin-top:5px;font-size:12.5px;color:var(--dsw-alias-label-secondary);}',
      '.pd-live-row{display:flex;gap:10px;justify-content:space-between;align-items:baseline;}',
      '.pd-live-task{min-width:0;overflow-wrap:anywhere;}',
      '.pd-live-detail{flex-shrink:0;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary);}',
      '.pd-error{margin-top:16px;padding:12px 14px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary);}',
      '.pd-error strong{display:block;font-weight:650;margin-bottom:3px;}',
      '.pd-error p{margin:0;font-size:13px;white-space:pre-wrap;word-break:break-word;}',
      '.pd-result{border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;}',
      '.pd-result-head{padding:18px 20px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.pd-result-title-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;}',
      '.pd-result-title{font-size:17px;font-weight:680;margin:0;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}',
      '.pd-result-title:focus{outline:none;}',
      '.pd-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.5;white-space:nowrap;}',
      '.pd-badge.is-accent{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}',
      '.pd-mock{margin:12px 20px 0;padding:9px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12.5px;}',
      '.pd-tabs{display:flex;gap:4px;padding:0 20px;border-bottom:1px solid var(--dsw-alias-border-l1);align-items:center;}',
      '.pd-tab{appearance:none;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-weight:600;padding:11px 10px 9px;cursor:pointer;}',
      '.pd-tab:hover{color:var(--dsw-alias-label-primary);}',
      '.pd-tab.is-active{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-brand-primary);}',
      '.pd-tab:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:-3px;}',
      '.pd-body{padding:20px;container-type:inline-size;}',
      '.pd-track{margin-bottom:26px;}',
      '.pd-track:last-child{margin-bottom:0;}',
      '.pd-track-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;}',
      '.pd-track-title{font-size:15px;font-weight:680;margin:0;color:var(--dsw-alias-label-primary);}',
      '.pd-ideas{display:flex;flex-direction:column;gap:14px;}',
      '.pd-process{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;}',
      '.pd-process-item{font-size:12px;padding:2px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);}',
      '.pd-default-answer{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);padding:12px 14px;margin-bottom:16px;font-size:13px;color:var(--dsw-alias-label-secondary);}',
      '.pd-default-answer strong{display:block;color:var(--dsw-alias-label-primary);margin-bottom:3px;}',
      '.pd-default-answer p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;}',
      '.pd-idea{border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-base);padding:16px 17px;}',
      '.pd-idea-head{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap;margin-bottom:4px;}',
      '.pd-idea-title{font-size:16px;font-weight:680;margin:0;color:var(--dsw-alias-label-primary);}',
      '.pd-idea-id{font-size:11.5px;font-weight:650;color:var(--dsw-alias-label-tertiary);letter-spacing:.04em;}',
      '.pd-oneline{margin:0 0 13px;color:var(--dsw-alias-label-primary);font-size:14px;font-weight:560;}',
      '.pd-section{margin-top:12px;}',
      '.pd-section-label{display:block;margin-bottom:3px;font-size:11.5px;font-weight:650;letter-spacing:.05em;color:var(--dsw-alias-label-tertiary);}',
      '.pd-section-text{margin:0;color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow-wrap:anywhere;}',
      '.pd-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 18px;margin-top:12px;}',
      '.pd-details{margin-top:14px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:10px;}',
      '.pd-details summary{cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:580;list-style-position:inside;border-radius:5px;}',
      '.pd-details summary:hover{color:var(--dsw-alias-label-primary);}',
      '.pd-details summary:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}',
      '.pd-details-body{padding-top:6px;}',
      '.pd-review-banner{border:1px solid var(--dsw-alias-border-l2);border-radius:11px;background:var(--dsw-alias-bg-layer-2);padding:14px 16px;margin-bottom:16px;}',
      '.pd-review-banner.is-pick{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}',
      '.pd-review-kicker{font-size:11.5px;font-weight:650;letter-spacing:.06em;color:var(--dsw-alias-label-tertiary);margin-bottom:3px;}',
      '.pd-review-pick{font-size:17px;font-weight:700;margin:0 0 2px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}',
      '.pd-review-note{font-size:12.5px;color:var(--dsw-alias-label-secondary);margin:0;}',
      '.pd-table-wrap{overflow-x:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);margin-bottom:20px;}',
      '.pd-table-wrap:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}',
      '.pd-table{border-collapse:collapse;width:100%;min-width:840px;font-size:13px;}',
      '.pd-table th,.pd-table td{padding:9px 10px;border-bottom:1px solid var(--dsw-alias-border-l1);text-align:left;vertical-align:top;}',
      '.pd-table tr:last-child td{border-bottom:0;}',
      '.pd-table thead th{font-size:11.5px;font-weight:650;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);white-space:nowrap;}',
      '.pd-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}',
      '.pd-idea-cell strong{display:block;font-weight:620;color:var(--dsw-alias-label-primary);}',
      '.pd-idea-cell span{display:block;font-size:11.5px;color:var(--dsw-alias-label-tertiary);}',
      '.pd-will{display:flex;flex-direction:column;gap:2px;font-size:12px;white-space:nowrap;}',
      '.pd-reviewers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;}',
      '.pd-reviewer{border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-base);padding:15px 16px;}',
      '.pd-reviewer-head{margin-bottom:10px;}',
      '.pd-reviewer-title{font-size:14.5px;font-weight:680;margin:0 0 2px;color:var(--dsw-alias-label-primary);}',
      '.pd-reviewer-picks{display:flex;flex-direction:column;gap:4px;padding:9px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);margin-bottom:11px;font-size:12.5px;}',
      '.pd-reviewer-pick-label{color:var(--dsw-alias-label-tertiary);margin-right:4px;}',
      '.pd-verdict-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;}',
      '.pd-verdict{border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px;}',
      '.pd-verdict:first-child{border-top:0;padding-top:0;}',
      '.pd-verdict-head{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline;font-size:12.5px;font-weight:640;color:var(--dsw-alias-label-primary);}',
      '.pd-verdict-score{color:var(--dsw-alias-label-tertiary);font-weight:520;font-variant-numeric:tabular-nums;}',
      '.pd-verdict-text{margin:3px 0 0;color:var(--dsw-alias-label-secondary);font-size:12.5px;}',
      '.pd-files{display:flex;flex-direction:column;gap:6px;margin-top:18px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1);font-size:12.5px;}',
      '.pd-file-row{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline;}',
      '.pd-file-label{min-width:78px;color:var(--dsw-alias-label-tertiary);}',
      '.pd-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;font-size:12px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;}',
      '.pd-next{margin:12px 20px 18px;padding-top:12px;border-top:1px solid var(--dsw-alias-border-l1);font-size:12.5px;color:var(--dsw-alias-label-secondary);}',
      '.pd-footer{margin-top:16px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.6;}',
      '.pd-review-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px;}',
      '@container (max-width: 700px){.pd-grid2,.pd-reviewers{grid-template-columns:1fr;}}',
      '@container (max-width: 700px){.pd-modes{grid-template-columns:repeat(2,minmax(0,1fr));}}',
      '@container (max-width: 460px){.pd-modes{grid-template-columns:1fr;}}',
      '@media (max-width: 720px){.pd-root{padding:18px 14px 44px;}.pd-title{font-size:21px;}.pd-card{padding:15px;}.pd-body{padding:15px;}.pd-grid2,.pd-reviewers{grid-template-columns:1fr;}.pd-result-head{padding:15px 15px 12px;}.pd-tabs{padding:0 12px;}.pd-mock{margin:10px 15px 0;}.pd-next{margin:10px 15px 15px;}.pd-idea{padding:13px;}}',
    ].join('\n')

    function useT(ctx) {
      const [, setVersion] = useState(0)
      useEffect(() => {
        if (!ctx.locale || typeof ctx.locale.subscribe !== 'function') return undefined
        const dispose = ctx.locale.subscribe(() => setVersion((v) => v + 1))
        return typeof dispose === 'function' ? dispose : undefined
      }, [ctx])
      let bound = null
      try { bound = ctx.locale && typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null } catch { bound = null }
      return (key, vars) => {
        let text = key
        if (bound) {
          try { text = bound(key) } catch { text = key }
        }
        if (typeof text !== 'string') text = key
        if (vars) {
          for (const k of Object.keys(vars)) text = text.split('{' + k + '}').join(String(vars[k]))
        }
        return text
      }
    }

    function localeIdOf(ctx) {
      try {
        const snap = ctx.locale && typeof ctx.locale.getLocale === 'function'
          ? ctx.locale.getLocale()
          : (ctx.locale && typeof ctx.locale.getSnapshot === 'function' ? ctx.locale.getSnapshot() : null)
        const rawValue = snap && (snap.active !== undefined ? snap.active : (snap.locale || snap.id || snap.lang || snap.current))
        const value = rawValue && typeof rawValue === 'object' ? (rawValue.id || rawValue.locale || rawValue.active || '') : rawValue
        return typeof value === 'string' && value ? value.toLowerCase() : 'zh'
      } catch {
        return 'zh'
      }
    }

    function exampleFor(modeId, ctx) {
      return exampleForMode(modeId, ctx)
    }

    function friendlyError(err, t) {
      const message = err && err.message ? String(err.message) : ''
      if (!message || /Failed to fetch|NetworkError|Load failed|fetch failed|ERR_NETWORK|network error/i.test(message)) return t('networkError')
      if (/GAME_HTTP_WORKSPACE_INVALID|CREATIVE_HTTP_WORKSPACE_INVALID/.test(message)) return t('workspaceInvalidError')
      if (/GAME_HTTP_WORKSPACE_REQUIRED|CREATIVE_HTTP_WORKSPACE_REQUIRED/.test(message)) return t('workspaceRequiredError')
      if (/GAME_HTTP_BRIEF_REQUIRED|CREATIVE_HTTP_BRIEF_REQUIRED/.test(message)) return t('emptyBrief')
      const stripped = message.replace(/^(?:GAME|CREATIVE)_[A-Z0-9_]+:\s*/, '')
      return stripped || message
    }

    function modelTaskLabel(task, t) {
      switch (String(task || '')) {
        case 'creative:direct': return t('stageDirect')
        case 'creative:seed': return t('stageSeed')
        case 'creative:hybrid': return t('stageHybrid')
        case 'creative:critique': return t('stageCritique')
        case 'creative:finalize': return t('stageFinalize')
        case 'creative:game_review': return t('stageReview')
        default: return String(task || t('progressTitle'))
      }
    }

    async function readNdjsonResponse(response, onEvent) {
      if (!response.ok) {
        let raw = ''
        try { raw = await response.text() } catch { raw = '' }
        let payload = null
        try { payload = raw ? JSON.parse(raw) : null } catch { payload = null }
        const message = (payload && (payload.summary || (payload.data && payload.data.error && payload.data.error.message))) || raw || ('HTTP ' + response.status)
        throw new Error(message)
      }
      if (!response.body || typeof response.body.getReader !== 'function') {
        const raw = await response.text()
        const payload = raw ? JSON.parse(raw) : null
        return payload && payload.type === 'result' ? payload.payload : payload
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let resultPayload = null
      let streamError = null
      const handleLine = (line) => {
        const trimmed = line.trim()
        if (!trimmed) return
        let event
        try { event = JSON.parse(trimmed) } catch { throw new Error('模型请求流返回了无法解析的数据。') }
        if (!event || typeof event !== 'object') return
        if (event.type === 'result') {
          resultPayload = event.payload !== undefined ? event.payload : event
          return
        }
        if (event.type === 'error') {
          const msg = event.summary || (event.data && event.data.error && event.data.error.message) || '模型请求未完成'
          streamError = new Error(msg)
          return
        }
        onEvent(event)
      }
      for (;;) {
        const chunk = await reader.read()
        if (chunk.done) break
        buffer += decoder.decode(chunk.value, { stream: true })
        let newline = buffer.indexOf('\n')
        while (newline >= 0) {
          handleLine(buffer.slice(0, newline))
          buffer = buffer.slice(newline + 1)
          newline = buffer.indexOf('\n')
        }
      }
      buffer += decoder.decode()
      if (buffer.trim()) handleLine(buffer)
      if (streamError) throw streamError
      return resultPayload
    }

    function LiveProgress(props) {
      const t = props.t
      const route = props.route
      const events = Array.isArray(props.events) ? props.events : []
      const routeText = route
        ? (route.via === 'dsh'
            ? t('progressRouteDsh', { provider: route.upstreamProvider || route.provider || '—', model: route.upstreamModel || route.model || '—' })
            : t('progressRoute', { provider: route.provider || '—', model: route.model || '—' }))
        : t('progressWaiting')
      return h('div', { className: 'pd-live' },
        h('p', { className: 'pd-live-route' }, routeText),
        route && route.via === 'dsh' ? h('p', { className: 'pd-hint', style: { margin: '0' } }, t('progressNoteDsh')) : null,
        events.length > 0
          ? h('div', { className: 'pd-live-list', role: 'status', 'aria-live': 'polite' }, events.slice(-8).map((ev, i) => {
              const usage = ev.usage || {}
              let tokens = null
              if (typeof usage.totalTokens === 'number') tokens = usage.totalTokens
              else if (typeof usage.inputTokens === 'number' || typeof usage.outputTokens === 'number') tokens = (usage.inputTokens || 0) + (usage.outputTokens || 0)
              let detail = ''
              if (ev.state === 'running') detail = t('progressRunningRequest')
              else if (ev.state === 'failed') detail = t('progressRequestFailed', { msg: String((ev.error && (ev.error.message || ev.error.code)) || 'error').slice(0, 120) })
              else detail = t('progressRequestDone', { ms: typeof ev.latencyMs === 'number' ? ev.latencyMs : '—', tokens: tokens === null ? '—' : tokens })
              const key = ev.key || ((ev.requestId || '') + ':' + (ev.sequence === undefined ? i : ev.sequence))
              return h('div', { className: 'pd-live-row', key },
                h('span', { className: 'pd-live-task' }, '#' + (ev.sequence === undefined ? i + 1 : ev.sequence) + ' · ' + modelTaskLabel(ev.task, t)),
                h('span', { className: 'pd-live-detail' }, detail))
            }))
          : null)
    }

    function willingnessLabel(value, t) {
      if (value === '愿意') return t('willingYes')
      if (value === '有条件愿意') return t('willingConditional')
      if (value === '不愿意') return t('willingNo')
      return value || '—'
    }

    function PanelIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 20
      const active = Boolean(props && props.active)
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: active ? 1.9 : 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, style: { display: 'block', opacity: active ? 1 : 0.88 },
      },
      h('rect', { x: 3.2, y: 9.4, width: 11.4, height: 11.4, rx: 2.4 }),
      h('circle', { cx: 6.6, cy: 12.8, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 11.2, cy: 12.8, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 6.6, cy: 17.4, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 11.2, cy: 17.4, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('rect', { x: 11.6, y: 3.4, width: 9.2, height: 9.2, rx: 2.2 }),
      h('circle', { cx: 14.5, cy: 6.3, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 18.0, cy: 6.3, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 16.25, cy: 8.0, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 14.5, cy: 9.7, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 18.0, cy: 9.7, r: 0.85, fill: 'currentColor', stroke: 'none' }))
    }

    function Section(props) {
      return h('div', { className: props.className || 'pd-section' },
        props.label ? h('span', { className: 'pd-section-label' }, props.label) : null,
        props.children)
    }

    function SourceBadge(props) {
      return h('span', { className: 'pd-badge' + (props.arm === 'creative' ? ' is-accent' : '') }, props.label)
    }

    function IdeaCard(props) {
      const f = props.finalist
      const t = props.t
      return h('article', { className: 'pd-idea' },
        h('div', { className: 'pd-idea-head' },
          h('h3', { className: 'pd-idea-title' }, f.title),
          h('span', { className: 'pd-idea-id' }, f.id)),
        h('p', { className: 'pd-oneline' }, f.oneLine),
        h(Section, { label: t('sectionMechanism') }, h('p', { className: 'pd-section-text' }, f.mechanism)),
        h('div', { className: 'pd-grid2' },
          h(Section, { label: t('sectionNovelty') }, h('p', { className: 'pd-section-text' }, f.novelty)),
          h(Section, { label: t('sectionSelfInterest') }, h('p', { className: 'pd-section-text' }, f.keyActorSelfInterest)),
          h(Section, { label: t('sectionFeedback') }, h('p', { className: 'pd-section-text' }, f.feedbackLoop))),
        h('details', { className: 'pd-details' },
          h('summary', null, t('sectionMore')),
          h('div', { className: 'pd-details-body' },
            h(Section, { label: t('sectionTest') }, h('p', { className: 'pd-section-text' }, f.oneWeekTest)),
            h(Section, { label: t('sectionFail') }, h('p', { className: 'pd-section-text' }, f.failureCriteria)),
            h(Section, { label: t('sectionRisk') }, h('p', { className: 'pd-section-text' }, f.maxRisk)))))
    }

    function ProposalsView(props) {
      const data = props.data
      const t = props.t
      const direct = data.tracks && data.tracks.direct ? data.tracks.direct.finalists : []
      const creative = data.tracks && data.tracks.creative ? data.tracks.creative.finalists : []
      return h('div', { className: 'pd-body' },
        props.banner || null,
        h('section', { className: 'pd-track' },
          h('div', { className: 'pd-track-head' },
            h('h2', { className: 'pd-track-title' }, t('directTrack')),
            h(SourceBadge, { arm: 'direct', label: t('sourceDirect') }),
            h('span', { className: 'pd-badge' }, t('finalistCount', { n: direct.length }))),
          h('div', { className: 'pd-ideas' }, direct.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))),
        h('section', { className: 'pd-track' },
          h('div', { className: 'pd-track-head' },
            h('h2', { className: 'pd-track-title' }, t('creativeTrack')),
            h(SourceBadge, { arm: 'creative', label: t('sourceCreative') }),
            h('span', { className: 'pd-badge' }, t('finalistCount', { n: creative.length }))),
          h('div', { className: 'pd-ideas' }, creative.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))))
    }

    function Willingness(props) {
      const w = props.willingness || {}
      const t = props.t
      const game = props.game !== false
      const titleD = game ? t('reviewerDesigner') : t('reviewerDesignerGeneral')
      const titleP = game ? t('reviewerProducer') : t('reviewerProducerGeneral')
      return h('div', { className: 'pd-will' },
        h('span', { title: titleD }, (game ? t('designerShort') : 'A') + ' · ' + willingnessLabel(w.designer, t)),
        h('span', { title: titleP }, (game ? t('producerShort') : 'B') + ' · ' + willingnessLabel(w.producer, t)))
    }

    function ReviewView(props) {
      const review = props.review
      const t = props.t
      const rubric = review.rubric && Array.isArray(review.rubric.criteria) && review.rubric.criteria.length > 0
        ? review.rubric
        : { preset: 'game-default', domain: 'game', criteria: [
            { id: 'firstHook', label: t('colFirstHook') }, { id: 'emergentStories', label: t('colStories') }, { id: 'replayDepth', label: t('colReplay') },
            { id: 'originality', label: t('colOriginality') }, { id: 'feasibility', label: t('colFeasibility') },
          ] }
      const criteria = rubric.criteria
      const totalMax = typeof review.totalMax === 'number' ? review.totalMax : criteria.length * 10
      const gameDomain = (review.domain || rubric.domain) === 'game'
      const isCustom = rubric.preset === 'custom'
      const aggregates = Array.isArray(review.aggregates) ? review.aggregates : []
      const reviewers = Array.isArray(review.reviewers) ? review.reviewers : []
      const titleOf = (id) => {
        const a = aggregates.find((x) => x.candidateId === id)
        return a ? a.title : id
      }
      const criteriaSourceText = isCustom
        ? t('reviewCriteriaSourceCustom', { n: criteria.length }) + ' — ' + criteria.map((c) => c.label).join(' · ')
        : rubric.preset === 'general-default' ? t('reviewCriteriaSourceGeneral') : t('reviewCriteriaSourceGame')
      const reviewerTitle = (r) => gameDomain
        ? (r.reviewer === 'designer' ? t('reviewerDesigner') : t('reviewerProducer'))
        : (r.reviewer === 'designer' ? t('reviewerDesignerGeneral') : t('reviewerProducerGeneral'))
      const reviewerDesc = (r) => gameDomain
        ? (r.reviewer === 'designer' ? t('reviewerDesignerDesc') : t('reviewerProducerDesc'))
        : (r.reviewer === 'designer' ? t('reviewerDesignerGeneralDesc') : t('reviewerProducerGeneralDesc'))
      const pickTopKey = gameDomain ? 'reviewerPickTop' : 'reviewerPickTopGeneral'
      const pickSurprisingKey = gameDomain ? 'reviewerPickSurprising' : 'reviewerPickSurprisingGeneral'
      const pickOverhypedKey = gameDomain ? 'reviewerPickOverhyped' : 'reviewerPickOverhypedGeneral'
      return h('div', { className: 'pd-body' },
        h('div', { className: 'pd-review-banner is-pick' },
          h('div', { className: 'pd-review-kicker' }, t('reviewConsensus')),
          h('p', { className: 'pd-review-pick' }, review.topPick + ' · ' + review.topPickTitle),
          h('p', { className: 'pd-review-note' }, t('reviewConsensusMine')),
          h('p', { className: 'pd-review-note' }, t('reviewNote')),
          h('p', { className: 'pd-review-note', style: { marginTop: '4px', fontWeight: 560 } }, criteriaSourceText),
          !isCustom ? h('p', { className: 'pd-review-note' }, t('reviewScaleNote')) : null,
          h('p', { className: 'pd-review-note' }, t('reviewLanguageNote')),
          props.mock ? h('p', { className: 'pd-review-note', style: { marginTop: '4px' } }, t('reviewMockNote')) : null),
        h('h2', { className: 'pd-track-title', style: { marginBottom: '10px' } }, t('reviewRanking')),
        h('p', { className: 'pd-hint', style: { marginBottom: '6px' } }, t('tableScrollHint')),
        h('div', { className: 'pd-table-wrap', tabIndex: 0, role: 'region', 'aria-label': t('reviewRanking') + ' — ' + t('tableScrollHint') },
          h('table', { className: 'pd-table', style: { minWidth: Math.max(760, 360 + criteria.length * 72) } },
            h('thead', null, h('tr', null,
              h('th', { className: 'pd-num' }, t('colRank')),
              h('th', null, t('colIdea')),
              h('th', null, t('colSource')),
              h('th', { className: 'pd-num' }, t('colTotalDynamic', { max: totalMax })),
              criteria.map((c) => h('th', { className: 'pd-num', key: c.id, title: c.description || c.label, style: { whiteSpace: 'normal', minWidth: '84px', maxWidth: '150px', overflowWrap: 'anywhere', lineHeight: 1.4 } }, c.label)),
              h('th', { className: 'pd-num' }, gameDomain ? t('designerShort') : 'A'),
              h('th', { className: 'pd-num' }, gameDomain ? t('producerShort') : 'B'),
              h('th', null, t('colWillingness')))),
            h('tbody', null, aggregates.map((a, i) => h('tr', { key: a.candidateId },
              h('td', { className: 'pd-num' }, String(i + 1)),
              h('td', { className: 'pd-idea-cell' }, h('strong', null, a.title), h('span', null, a.candidateId + ' · ' + (a.arm === 'direct' ? t('sourceDirect') : t('sourceCreative')) + ' ' + a.originalId)),
              h('td', null, h(SourceBadge, { arm: a.arm, label: a.arm === 'direct' ? t('sourceDirect') : t('sourceCreative') })),
              h('td', { className: 'pd-num' }, h('strong', null, a.averageTotal.toFixed(1)), h('div', { className: 'pd-section-label', style: { margin: '2px 0 0', letterSpacing: 0, fontWeight: 500 } }, gameDomain ? t('scoreSplit', { d: a.designerTotal, p: a.producerTotal }) : 'A ' + a.designerTotal + ' / B ' + a.producerTotal)),
              criteria.map((c) => h('td', { className: 'pd-num', key: c.id }, (a.dimensions && typeof a.dimensions[c.id] === 'number' ? a.dimensions[c.id] : 0).toFixed(1))),
              h('td', { className: 'pd-num' }, a.designerTotal),
              h('td', { className: 'pd-num' }, a.producerTotal),
              h('td', null, h(Willingness, { willingness: a.willingness, t, game: gameDomain })) ))))),
        h('div', { className: 'pd-reviewers' }, reviewers.map((r) => {
          const ordered = Array.isArray(r.ranking) ? r.ranking.map((id) => (r.scores || []).find((s) => s.candidateId === id)).filter(Boolean) : []
          return h('section', { className: 'pd-reviewer', key: r.reviewer },
            h('div', { className: 'pd-reviewer-head' },
              h('h3', { className: 'pd-reviewer-title' }, reviewerTitle(r)),
              h('p', { className: 'pd-hint' }, reviewerDesc(r))),
            h('div', { className: 'pd-reviewer-picks' },
              h('div', null, h('span', { className: 'pd-reviewer-pick-label' }, t(pickTopKey)), r.topPick + ' · ' + titleOf(r.topPick)),
              h('div', null, h('span', { className: 'pd-reviewer-pick-label' }, t(pickSurprisingKey)), r.mostSurprising + ' · ' + titleOf(r.mostSurprising)),
              h('div', null, h('span', { className: 'pd-reviewer-pick-label' }, t(pickOverhypedKey)), r.mostOverhyped + ' · ' + titleOf(r.mostOverhyped))),
            h('h4', { className: 'pd-section-label' }, t('reviewerVerdicts')),
            h('ul', { className: 'pd-verdict-list' }, ordered.map((s) => h('li', { className: 'pd-verdict', key: s.candidateId },
              h('div', { className: 'pd-verdict-head' },
                h('span', null, s.candidateId + ' · ' + titleOf(s.candidateId)),
                h('span', { className: 'pd-verdict-score' }, s.total + '/' + totalMax + ' · ' + willingnessLabel(s.willingness, t))),
              h('p', { className: 'pd-verdict-text' }, s.verdict)))))
        })))
    }

    function CreativeProposalsView(props) {
      const data = props.data
      const t = props.t
      const finalists = Array.isArray(data.finalists) ? data.finalists : []
      const process = data.process || null
      const defaultAnswer = data.defaultAnswer || null
      const heading = data.mode === 'direct' ? t('directHeading') : t('creativeHeading')
      return h('div', { className: 'pd-body' },
        props.banner || null,
        h('section', { className: 'pd-track' },
          h('div', { className: 'pd-track-head' },
            h('h2', { className: 'pd-track-title' }, heading),
            h(SourceBadge, { arm: data.mode === 'direct' ? 'direct' : 'creative', label: data.mode === 'direct' ? t('sourceDirect') : t('sourceCreative') }),
            h('span', { className: 'pd-badge' }, t('finalistCount', { n: finalists.length }))),
          process ? h('div', { className: 'pd-process' },
            h('span', { className: 'pd-process-item' }, t('processSeeds', { n: process.seeds })),
            h('span', { className: 'pd-process-item' }, t('processHybrids', { n: process.hybrids })),
            h('span', { className: 'pd-process-item' }, t('processCritiques', { n: process.critiques }))) : null,
          defaultAnswer && defaultAnswer.summary ? h('div', { className: 'pd-default-answer' },
            h('strong', null, t('defaultAnswerTitle')),
            h('p', null, defaultAnswer.summary)) : null,
          h('div', { className: 'pd-ideas' }, finalists.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))))
    }

    function ResultView(props) {
      const payload = props.result
      const data = payload.data || {}
      const t = props.t
      const isCreativeEngine = data.engine === 'creative'
      const review = data.aiReview && data.aiReview.enabled ? data.aiReview : null
      const tab = props.tab
      const onTabChange = props.onTabChange
      const headingRef = useRef(null)
      useEffect(() => {
        if (headingRef.current) {
          try { headingRef.current.focus() } catch { /* focus best-effort */ }
        }
      }, [data.runId, review ? 'with-review' : 'without-review'])
      const requests = data.counts ? data.counts.totalRequests : 0
      const canReview = Boolean(data.runId || payload.runId)
      const badgeMode = isCreativeEngine ? (data.mode === 'direct' ? t('badgeDirect') : t('badgeCreative')) : t('badgeDual')
      const proposalsLabel = isCreativeEngine ? t('tabsCreative') : t('tabsProposals')
      const reviewMock = data.aiReview && typeof data.aiReview.realCalls === 'boolean' ? !data.aiReview.realCalls : !data.realCalls
      const reviewErrorText = props.reviewError
        ? props.reviewError
        : (data.reviewError ? t('reviewFailedInline', { msg: data.reviewError.message || data.reviewError.code }) : null)
      const providerText = data.provider === 'dsh' ? 'DSH' : (data.provider || '—')
      const reviewBanner = !review ? h('div', { className: 'pd-review-banner' },
        h('div', { className: 'pd-review-kicker' }, t('reviewOptionalTitle')),
        h('p', { className: 'pd-review-note' }, t('reviewOptionalHint')),
        reviewErrorText ? h('div', { className: 'pd-error', role: 'alert', style: { marginTop: '10px' } },
          h('strong', null, t('reviewFailedTitle')),
          h('p', null, reviewErrorText)) : null,
        props.reviewBusy ? h('div', { style: { marginTop: '10px' } },
            h('div', { className: 'pd-progressbar', role: 'progressbar', 'aria-label': t('tabsReview'), 'aria-valuetext': t('reviewRunning') }, h('span', null)),
            h('p', { className: 'pd-hint', style: { marginBottom: '8px' } }, t('reviewRunning')),
            h(LiveProgress, { t, route: props.liveRoute, events: props.liveEvents }),
            h('div', { className: 'pd-review-actions' },
            h('button', { type: 'button', className: 'pd-btn pd-btn-small', onClick: props.onCancelReview }, t('cancelReview'))))
          : h('div', { className: 'pd-review-actions' },
              h('button', { type: 'button', className: 'pd-btn pd-btn-primary', onClick: props.onRunReview, disabled: Boolean(props.busy) || !canReview }, t('runReview')),
              data.reviewError ? h('span', { className: 'pd-hint' }, t('reviewFailedRetry')) : null)) : null
      return h('section', { className: 'pd-result' },
        h('div', { className: 'pd-result-head' },
          h('div', { className: 'pd-result-title-row' },
            h('h2', { ref: headingRef, tabIndex: -1, className: 'pd-result-title' }, data.name || t('panelTitle')),
            h('span', { className: 'pd-badge' }, badgeMode),
            h('span', { className: 'pd-badge' + (data.realCalls ? ' is-accent' : '') }, data.realCalls ? t('realBadge') : t('mockBadge')),
            review ? h('span', { className: 'pd-badge is-accent' }, t('badgeWithReview')) : null),
          h('p', { className: 'pd-hint' }, t('resultMeta', { provider: providerText, model: data.model || '—', requests, runId: data.runId || payload.runId || '—' }))),
        data.realCalls ? null : h('div', { className: 'pd-mock', role: 'note' }, t('mockWarning')),
        review ? h('div', { className: 'pd-tabs', role: 'group', 'aria-label': t('tabsAria') },
          h('button', { type: 'button', 'aria-pressed': tab === 'proposals', className: 'pd-tab' + (tab === 'proposals' ? ' is-active' : ''), onClick: () => onTabChange('proposals') }, proposalsLabel),
          h('button', { type: 'button', 'aria-pressed': tab === 'review', className: 'pd-tab' + (tab === 'review' ? ' is-active' : ''), onClick: () => onTabChange('review') }, t('tabsReview'))) : null,
        tab === 'review' && review
          ? h(ReviewView, { review, t, mock: reviewMock })
          : (isCreativeEngine
              ? h(CreativeProposalsView, { data, t, banner: reviewBanner })
              : h(ProposalsView, { data, t, banner: reviewBanner })),
        h('div', { className: 'pd-files' },
          data.workspacePath ? h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, t('fileWorkspace')), h('span', { className: 'pd-code' }, data.workspacePath)) : null,
          h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, t('fileRunDir')), h('span', { className: 'pd-code' }, data.runDir || '')),
          h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, isCreativeEngine ? t('fileSummary') : t('fileProposals')), h('span', { className: 'pd-code' }, data.proposalsPath || '')),
          review && data.aiReview.reportPath ? h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, t('fileReview')), h('span', { className: 'pd-code' }, data.aiReview.reportPath)) : null),
        h('p', { className: 'pd-next' }, isCreativeEngine ? t('resultNextCreative') : t('resultNext')))
    }

    function GameDesignPanel(props) {
      const ctx = props.ctx || GLOBAL_CONTEXT
      const t = useT(ctx)
      const useWorkspaces = props.useWorkspaces
      let workspaces = null
      if (typeof useWorkspaces === 'function') {
        workspaces = useWorkspaces((s) => s)
      }
      const items = workspaces && Array.isArray(workspaces.items)
        ? workspaces.items.filter((w) => w && typeof w.path === 'string')
        : []
      const wsPhase = workspaces && workspaces.phase
      const wsState = workspaces && workspaces.state
      const wsLoading = Boolean(workspaces) && (wsPhase === 'pending' || wsState === 'loading')
      const wsFailed = Boolean(workspaces) && wsState === 'error'
      const wsReady = Boolean(workspaces) && items.length > 0 && !wsLoading && !wsFailed
      const [selectedWs, setSelectedWs] = useState('')
      const effectiveWs = selectedWs && items.some((w) => w.path === selectedWs) ? selectedWs : (items[0] ? items[0].path : '')
      const currentLocale = localeIdOf(ctx)
      const [topicId, setTopicId] = useState('game')
      const topic = topicById(topicId)
      const isGame = topic.id === 'game'
      const [engineId, setEngineId] = useState('creative')
      const engine = isGame ? 'game' : engineId
      const currentExample = exampleFor(topicId, ctx)
      const [brief, setBrief] = useState(() => exampleFor('game', ctx))
      const [isExample, setIsExample] = useState(true)
      const [aiReview, setAiReview] = useState(false)
      const [criteria, setCriteria] = useState('')
      const [phase, setPhase] = useState('idle')
      const [elapsed, setElapsed] = useState(0)
      const [result, setResult] = useState(null)
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [statusMessage, setStatusMessage] = useState('')
      const [tab, setTab] = useState('proposals')
      const [reviewBusy, setReviewBusy] = useState(false)
      const [reviewError, setReviewError] = useState(null)
      const [liveRoute, setLiveRoute] = useState(null)
      const [liveEvents, setLiveEvents] = useState([])
      const abortRef = useRef(null)
      const reviewAbortRef = useRef(null)
      const seqRef = useRef(0)
      const reviewSeqRef = useRef(0)
      const startRef = useRef(0)

      useEffect(() => {
        if (phase !== 'running') return undefined
        startRef.current = Date.now()
        setElapsed(0)
        const id = setInterval(() => {
          setElapsed(Math.max(0, Math.floor((Date.now() - startRef.current) / 1000)))
        }, 1000)
        return () => clearInterval(id)
      }, [phase])

      useEffect(() => {
        if (isExample) setBrief(currentExample)
      }, [currentLocale, topicId])

      useEffect(() => () => {
        if (abortRef.current) abortRef.current.abort()
        if (reviewAbortRef.current) reviewAbortRef.current.abort()
      }, [])

      const running = phase === 'running'
      const busy = running || reviewBusy

      function criteriaLineCount(text) {
        return String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).length
      }

      function selectTopic(nextId) {
        if (busy || nextId === topicId) return
        setTopicId(nextId)
        setError(null)
        setReviewError(null)
        setStatusMessage('')
        setResult(null)
        setTab('proposals')
        if (isExample || brief.trim() === '') {
          setBrief(exampleFor(nextId, ctx))
          setIsExample(true)
          setNotice(null)
        } else {
          setNotice('briefKeptNotice')
        }
      }

      function selectEngine(nextId) {
        if (busy || isGame || nextId === engineId) return
        setEngineId(nextId)
        setError(null)
        setReviewError(null)
        setStatusMessage('')
        setResult(null)
        setTab('proposals')
      }

      function applyLiveEvent(event) {
        if (!event || typeof event !== 'object') return
        if (event.type === 'start') {
          setLiveRoute(event)
          return
        }
        if (event.type === 'request-start') {
          setLiveEvents((prev) => [...prev, {
            key: String(event.requestId || '') + ':' + String(event.sequence === undefined ? prev.length : event.sequence),
            requestId: event.requestId,
            sequence: event.sequence,
            task: event.task,
            provider: event.provider,
            model: event.model,
            state: 'running',
          }])
          return
        }
        if (event.type === 'request-end') {
          setLiveEvents((prev) => {
            const index = prev.findIndex((item) => item.requestId === event.requestId && item.sequence === event.sequence)
            const merged = {
              ...(index >= 0 ? prev[index] : {
                key: String(event.requestId || '') + ':' + String(event.sequence),
                requestId: event.requestId,
                sequence: event.sequence,
                task: event.task,
                provider: event.provider,
                model: event.model,
              }),
              state: event.status === 'ok' ? 'done' : 'failed',
              latencyMs: event.latencyMs,
              usage: event.usage || null,
              error: event.error || null,
            }
            if (index < 0) return [...prev, merged]
            return prev.map((item, i) => (i === index ? merged : item))
          })
        }
      }

      async function readResponsePayload(response) {
        const contentType = response.headers.get('content-type') || ''
        if (contentType.includes('ndjson')) {
          return await readNdjsonResponse(response, applyLiveEvent)
        }
        let payload = null
        let raw = ''
        try {
          raw = await response.text()
          payload = raw ? JSON.parse(raw) : null
        } catch {
          payload = null
        }
        if (!response.ok || !payload || payload.ok !== true) {
          const message = (payload && (payload.summary || (payload.data && payload.data.error && payload.data.error.message))) || raw || ('HTTP ' + response.status)
          throw new Error(message)
        }
        return payload
      }

      async function generate() {
        const text = brief.trim()
        if (!text) {
          setError(t('emptyBrief'))
          return
        }
        if (aiReview && criteriaLineCount(criteria) > 8) {
          setError(t('reviewCriteriaTooMany'))
          return
        }
        if (!wsReady || !effectiveWs) {
          setError(wsLoading ? t('workspaceLoading') : wsFailed ? t('workspaceError') : t('workspaceEmpty'))
          return
        }
        if (abortRef.current) abortRef.current.abort()
        const controller = new AbortController()
        abortRef.current = controller
        const seq = ++seqRef.current
        setPhase('running')
        setError(null)
        setNotice(null)
        setReviewError(null)
        setLiveRoute(null)
        setLiveEvents([])
        setStatusMessage(t('statusStarted'))
        try {
          const routePath = engine === 'game' ? ROUTE : 'api/plan-divergence/creative'
          const url = new URL(routePath, document.baseURI)
          const reviewCriteria = aiReview && criteria.trim() ? { reviewCriteria: criteria.trim() } : {}
          const body = engine === 'game'
            ? { brief: text, aiReview: Boolean(aiReview), workspacePath: effectiveWs, stream: true, ...reviewCriteria }
            : { brief: text, mode: engine, aiReview: Boolean(aiReview), workspacePath: effectiveWs, stream: true, ...reviewCriteria }
          const response = await fetch(url.href, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          })
          const payload = await readResponsePayload(response)
          if (seq !== seqRef.current) return
          setResult(payload)
          setPhase('done')
          setTab('proposals')
          const hasReview = Boolean(payload.data && payload.data.aiReview && payload.data.aiReview.enabled)
          if (engine === 'game') {
            const directCount = payload.data && payload.data.tracks && payload.data.tracks.direct ? payload.data.tracks.direct.finalists.length : 0
            const creativeCount = payload.data && payload.data.tracks && payload.data.tracks.creative ? payload.data.tracks.creative.finalists.length : 0
            setStatusMessage(hasReview
              ? t('statusCompletedReview', { direct: directCount, creative: creativeCount })
              : t('statusCompleted', { direct: directCount, creative: creativeCount }))
          } else {
            const n = payload.data && Array.isArray(payload.data.finalists) ? payload.data.finalists.length : 0
            setStatusMessage(hasReview ? t('statusCompletedCreativeReview', { n }) : t('statusCompletedCreative', { n }))
          }
        } catch (err) {
          if (seq !== seqRef.current) return
          if (err && err.name === 'AbortError') {
            setPhase('idle')
            setNotice('cancelled')
            setStatusMessage(t('cancelled'))
            return
          }
          setError(friendlyError(err, t))
          setPhase('error')
          setStatusMessage(t('statusFailed'))
        } finally {
          if (abortRef.current === controller) abortRef.current = null
        }
      }

      function cancelGeneration() {
        if (abortRef.current) abortRef.current.abort()
      }

      function cancelReview() {
        if (reviewAbortRef.current) reviewAbortRef.current.abort()
      }

      async function runReview() {
        const payload = result
        const data = payload && payload.data ? payload.data : {}
        const runId = data.runId || (payload && payload.runId) || ''
        const ws = data.workspacePath || (wsReady ? effectiveWs : '')
        if (!runId) {
          setReviewError(t('networkError'))
          return
        }
        if (!ws) {
          setReviewError(t('workspaceRequiredError'))
          return
        }
        if (criteriaLineCount(criteria) > 8) {
          setReviewError(t('reviewCriteriaTooMany'))
          return
        }
        if (reviewAbortRef.current) reviewAbortRef.current.abort()
        const controller = new AbortController()
        reviewAbortRef.current = controller
        const seq = ++reviewSeqRef.current
        setReviewBusy(true)
        setReviewError(null)
        setLiveRoute(null)
        setLiveEvents([])
        setStatusMessage(t('statusReviewStarted'))
        try {
          const reviewPath = data.engine === 'creative' ? 'api/plan-divergence/creative/review' : 'api/plan-divergence/game/review'
          const url = new URL(reviewPath, document.baseURI)
          const response = await fetch(url.href, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ runId, workspacePath: ws, stream: true, ...(criteria.trim() ? { reviewCriteria: criteria.trim() } : {}) }),
          })
          const out = await readResponsePayload(response)
          if (seq !== reviewSeqRef.current) return
          const review = out.data && out.data.aiReview
          if (!review || review.enabled !== true) throw new Error(t('reviewFailedTitle'))
          setResult((prev) => {
            if (!prev) return prev
            const prevData = prev.data || {}
            return {
              ...prev,
              data: {
                ...prevData,
                aiReview: review,
                counts: {
                  ...(prevData.counts || {}),
                  ...(out.data.counts || {}),
                  totalRequests: out.data.counts && typeof out.data.counts.totalRequests === 'number' ? out.data.counts.totalRequests : prevData.counts && prevData.counts.totalRequests,
                  reviewers: out.data.counts && typeof out.data.counts.reviewers === 'number' ? out.data.counts.reviewers : prevData.counts && prevData.counts.reviewers,
                },
                artifacts: out.data.artifacts || prevData.artifacts,
              },
            }
          })
          setTab('review')
          setStatusMessage(t('statusReviewCompleted', { title: review.topPickTitle || review.topPick }))
        } catch (err) {
          if (seq !== reviewSeqRef.current) return
          if (err && err.name === 'AbortError') {
            setNotice('reviewCancelled')
            setStatusMessage(t('reviewCancelled'))
            return
          }
          setReviewError(friendlyError(err, t))
          setStatusMessage(t('statusReviewFailed'))
        } finally {
          if (reviewAbortRef.current === controller) reviewAbortRef.current = null
          setReviewBusy(false)
        }
      }

      function loadExample() {
        if (busy) return
        setBrief(currentExample)
        setIsExample(true)
        setNotice('exampleLoaded')
        setError(null)
      }

      function onBriefChange(value) {
        setBrief(value)
        setIsExample(false)
        if (notice) setNotice(null)
        if (error) setError(null)
      }

      function onCriteriaChange(value) {
        setCriteria(value)
        if (notice && notice !== 'briefKeptNotice') setNotice(null)
        if (error) setError(null)
        if (reviewError) setReviewError(null)
      }

      function toggleAiReview() {
        setAiReview((v) => !v)
        if (error) setError(null)
      }

      const workspaceRow = (items.length > 0 && !wsFailed && !wsLoading)
        ? h('div', { className: 'pd-row' },
            h('label', { className: 'pd-label', htmlFor: 'pd-workspace' }, t('workspaceLabel')),
            h('select', { id: 'pd-workspace', className: 'pd-select', value: effectiveWs, disabled: busy || !wsReady, onChange: (e) => setSelectedWs(e.target.value) },
              items.map((w) => h('option', { key: w.path, value: w.path }, (w.title || w.path) + ' — ' + w.path))),
            h('span', { className: 'pd-hint' }, t('workspaceHint')))
        : h('div', { className: 'pd-row' },
            h('span', { className: 'pd-label' }, t('workspaceLabel')),
            h('span', { className: 'pd-hint' + (wsFailed || (!wsLoading) ? ' is-warning' : '') },
              wsLoading ? t('workspaceLoading') : wsFailed ? t('workspaceError') : t('workspaceEmpty')))

      const noticeIsKept = notice === 'briefKeptNotice'
      const noticeText = notice ? t(notice) : ''
      const counterText = (isExample ? t('examplePrefilled') + ' · ' : '') + (noticeText ? noticeText + ' · ' : '') + t('briefChars', { n: brief.length })
      const costText = engine === 'game'
        ? (aiReview ? t('costWithReview') : t('costNoReview'))
        : engine === 'direct'
          ? (aiReview ? t('costDirectReview') : t('costDirect'))
          : (aiReview ? t('costCreativeReview') : t('costCreative'))
      const generateLabel = running ? t('generatingBtn') : (error && !result ? t('retry') : (engine === 'game' ? t('generate') : t('generateCreative')))
      const progressItems = engine === 'game'
        ? [h('span', { key: 'direct', className: 'pd-progress-item' }, t('progressDirect')), h('span', { key: 'creative', className: 'pd-progress-item' }, t('progressCreative'))]
        : engine === 'direct'
          ? [h('span', { key: 'direct', className: 'pd-progress-item' }, t('progressDirect'))]
          : [h('span', { key: 'creative', className: 'pd-progress-item' }, t('progressCreativeFour'))]

      return h('div', { className: 'pd-root' },
        h('style', null, CSS),
        h('div', { className: 'pd-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, statusMessage),
        h('header', { className: 'pd-header' },
          h('div', { className: 'pd-eyebrow' }, t('eyebrow')),
          h('h1', { className: 'pd-title' }, t('panelTitle')),
          h('p', { className: 'pd-subtitle' }, t('panelSubtitle'))),
        h('section', { className: 'pd-card' },
          h('div', { className: 'pd-field-head', style: { marginBottom: '4px' } },
            h('span', { className: 'pd-label' }, t('modeLabel')),
            h('span', { className: 'pd-hint' }, t('modeLabelHint') || '')),
          h('div', { className: 'pd-modes', role: 'group', 'aria-label': t('modeLabel') },
            TOPICS.map((m) => h('button', {
              key: m.id, type: 'button', 'aria-pressed': topicId === m.id, disabled: busy,
              className: 'pd-mode' + (topicId === m.id ? ' is-active' : ''),
              onClick: () => selectTopic(m.id),
            },
            h('span', { className: 'pd-mode-name' }, t(m.labelKey) + (topicId === m.id ? ' ✓' : '')),
            h('span', { className: 'pd-mode-desc' }, t(m.descKey)),
            h('span', { className: 'pd-mode-meta' }, t(m.id === 'game' ? 'metaGame' : 'metaTopic'))))),
          isGame
            ? h('div', { className: 'pd-engine' }, h('p', { className: 'pd-hint' }, t('engineGameFixed')))
            : h('div', { className: 'pd-engine' },
                h('div', { className: 'pd-engine-row' },
                  h('span', { className: 'pd-label' }, t('engineLabel')),
                  h('div', { className: 'pd-engine-group', role: 'group', 'aria-label': t('engineLabel') },
                    h('button', { type: 'button', 'aria-pressed': engineId === 'creative', disabled: busy, className: 'pd-engine-btn' + (engineId === 'creative' ? ' is-active' : ''), onClick: () => selectEngine('creative') }, t('engineCreative') + (engineId === 'creative' ? ' ✓' : '')),
                    h('button', { type: 'button', 'aria-pressed': engineId === 'direct', disabled: busy, className: 'pd-engine-btn' + (engineId === 'direct' ? ' is-active' : ''), onClick: () => selectEngine('direct') }, t('engineDirect') + (engineId === 'direct' ? ' ✓' : ''))))),
          h('div', { className: 'pd-field-head', style: { marginTop: '18px' } },
            h('label', { className: 'pd-label', htmlFor: 'pd-brief' }, t(topic.briefKey)),
            h('button', { type: 'button', className: 'pd-link', onClick: loadExample, disabled: busy }, t('loadExample'))),
          h('textarea', {
            id: 'pd-brief', className: 'pd-textarea', value: brief, rows: 10,
            placeholder: t('briefPlaceholder'), 'aria-describedby': 'pd-brief-counter', disabled: busy,
            onChange: (e) => onBriefChange(e.target.value),
          }),
          h('div', { id: 'pd-brief-counter', className: 'pd-counter' + (noticeIsKept ? ' is-warning' : '') }, counterText),
          workspaceRow,
          h('div', { className: 'pd-switch-row' },
            h('button', {
              id: 'pd-ai-review', type: 'button', role: 'switch', 'aria-checked': aiReview,
              'aria-labelledby': 'pd-ai-review-label', 'aria-describedby': 'pd-ai-review-hint', disabled: busy,
              className: 'pd-switch' + (aiReview ? ' is-on' : ''),
              onClick: toggleAiReview,
            }, h('span', { className: 'pd-switch-thumb' })),
            h('div', { className: 'pd-switch-copy' },
              h('label', { id: 'pd-ai-review-label', className: 'pd-switch-label', htmlFor: 'pd-ai-review' }, t('aiReviewLabel')),
              h('span', { className: 'pd-switch-state', 'aria-hidden': 'true' }, aiReview ? t('switchOn') : t('switchOff')),
              h('p', { id: 'pd-ai-review-hint', className: 'pd-hint' }, t('aiReviewHint')))),
          h('div', { className: 'pd-criteria' },
            h('div', { className: 'pd-field-head', style: { marginBottom: '4px' } },
              h('label', { className: 'pd-label', htmlFor: 'pd-criteria' }, t('reviewCriteriaLabel')),
              criteria ? h('button', { type: 'button', className: 'pd-link', disabled: busy, onClick: () => onCriteriaChange('') }, t('clearCriteria')) : null),
            h('textarea', {
              id: 'pd-criteria', className: 'pd-textarea', rows: 4, value: criteria,
              placeholder: t('reviewCriteriaPlaceholder'), 'aria-describedby': 'pd-criteria-hint', disabled: busy,
              onChange: (e) => onCriteriaChange(e.target.value),
            }),
            h('p', { id: 'pd-criteria-hint', className: 'pd-hint', style: { marginTop: '5px' } }, t('reviewCriteriaHint') + ' ' + t('reviewScaleNote')),
            criteria.trim() && !aiReview ? h('p', { className: 'pd-hint', role: 'note', style: { marginTop: '5px', fontWeight: 560 } }, t('criteriaNotAppliedHint')) : null),
          h('div', { className: 'pd-actions' },
            h('button', { type: 'button', className: 'pd-btn pd-btn-primary', onClick: generate, disabled: busy || brief.trim() === '' || !wsReady || !effectiveWs }, generateLabel),
            h('span', { className: 'pd-hint' }, costText)),
          running ? h('div', { className: 'pd-progress' },
            h('div', { className: 'pd-progressbar', role: 'progressbar', 'aria-label': t('generating'), 'aria-valuetext': t('generating') }, h('span', null)),
            h('div', { className: 'pd-progress-list' }, progressItems, aiReview ? h('span', { className: 'pd-progress-item' }, t('progressReview')) : null),
            h(LiveProgress, { t, route: liveRoute, events: liveEvents }),
            h('div', { className: 'pd-progress-foot' },
              h('span', null, engine === 'game' ? t('progressIndeterminate') : t('progressIndeterminateGeneric')),
              h('span', { 'aria-hidden': 'true' }, t('elapsed', { s: elapsed }))),
            h('div', { className: 'pd-review-actions' },
              h('button', { type: 'button', className: 'pd-btn pd-btn-small', onClick: cancelGeneration }, t('cancel')))) : null,
          error ? h('div', { className: 'pd-error', role: 'alert' },
            h('strong', null, t('errorTitle')),
            h('p', null, error)) : null),
        result ? h(ResultView, { result, t, tab, onTabChange: setTab, onRunReview: runReview, onCancelReview: cancelReview, reviewBusy, reviewError, busy, liveRoute, liveEvents }) : null,
        h('footer', { className: 'pd-footer' }, t('footerNote')))
    }

    let GLOBAL_CONTEXT = null

    function bindPanel(ctx) {
      return function BoundGameDesignPanel(props) {
        GLOBAL_CONTEXT = ctx
        return h(GameDesignPanel, Object.assign({}, props, { ctx }))
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        GLOBAL_CONTEXT = ctx
        if (ctx.effect && ctx.locale && typeof ctx.locale.register === 'function') {
          ctx.effect(() => ctx.locale.register(NS, DICT))
        } else if (ctx.locale && typeof ctx.locale.register === 'function') {
          ctx.locale.register(NS, DICT)
        }
        const getNavLabel = () => {
          try {
            const bound = ctx.locale && typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null
            if (bound) {
              const resolved = bound('navLabel')
              if (typeof resolved === 'string') return resolved
            }
          } catch { /* keep fallback label */ }
          return 'PlanDivergence'
        }
        const Panel = bindPanel(ctx)
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'plan-divergence', order: 65, label: getNavLabel,
        }, PanelIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: 'plan-divergence',
        }, Panel))
      },
    }
  },
})
