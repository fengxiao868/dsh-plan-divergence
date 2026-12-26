# SDK 子路径（`dsh-plan-divergence/sdk`）

本仓库暂不发布独立 npm 包；SDK 以包导出子路径提供：`import { ... } from 'dsh-plan-divergence/sdk'`（源码入口 `src/index.ts`，构建产物 `dist/index.js` + `.d.ts`）。所有函数与类型均宿主无关，不依赖 DSH。

常用导出：

- 契约类型与 Zod schema：`src/domain/contracts/*` 的 re-export
- 上下文：`parseBriefMarkdown`、`createContextDraft`、`confirmContext`、`verifyContextSnapshot`、`buildPromptContext`
- 模型层：`BudgetManager`、`MockLLMClient`、`OpenAICompatibleClient`、`AnthropicClient`、`buildClient`
- 领域编排：`runDivergence`、`normalizeCandidates`、`runReview`、`selectPortfolio`、`mergePlan`、`createFeedbackRecord`
- 运行编排：`createRunContext`、`confirmRunContext`、`exploreRun`、`reviewRun`、`mergeRun`、`recordFeedbackRun`、`getRunStatus`、`exportRunDiagnostics`

安全边界：SDK **不导出** `trusted-apply` 的批准/应用函数。需要自动应用时，请由宿主在独立模块中导入 `dsh-plan-divergence/trusted-apply` 并自行提供受信任的 `ApprovalAuthority`。

接口稳定性：`0.1.0` 为 Alpha；数据契约带独立 `schemaVersion`，变更遵循 ADR/CHANGELOG 与兼容性审查。
