# 架构说明

## 1. 目标与不变量

PlanDivergence 将「发散更多计划可能」与「不越权改变正式计划」拆成两条独立的信任边界：

1. **核心引擎（SDK / CLI / DSH 工具）**：只处理冻结上下文、候选、评审、选择、建议增量与反馈；**从不写正式计划文件**，也不具备自动批准能力。
2. **可信应用边界（`trusted-apply`）**：独立 ESM 子路径，只有注入可信 `ApprovalAuthority` 且人类批准满足保证级别时才可写入目标计划；不被 SDK、编排流水线或 DSH 插件 bundle 导入。

不变量：

- 事实与约束一旦冻结，只能以逐字引用出现在建议中，且必须可追溯到冻结快照 ID；假设/推断/待验证断言不得伪装成事实。
- 任何阶段不完整（候选不足、评审缺失、选择为空）都不能被静默补齐或强行推进；阻断有显式冲突/原因。
- 所有持久化产物带 schema 版本、`artifactHash`（canonical JSON）及上游哈希绑定；关键阶段重新校验。
- 持久化写入均为原子写（临时文件 + rename）；写操作在运行级独占锁内完成。
- 相同输入与种子产生相同哈希/顺序的确定性阶段：归一化、准入政策、组合选择、渲染、diff、预算记账。

## 2. 分层与数据流

```
 用户 / 代理                 人（终端或宿主可信界面）                  真实模型（可选，默认关闭）
     │ plan_divergence 工具            │ confirm-context / 确认              │
     ▼                                ▼                                    ▼
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ DSH 插件外壳 (src/dsh-plugin)   CLI (src/cli)   SDK (src/index.ts)   Evals (src/evals) │
└───────────────────────────────┬───────────────────────────────────────────────────────┘
                                ▼
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ 编排层 Orchestration (src/orchestration)                                                │
│  createRunContext → confirmRunContext → exploreRun → reviewRun → mergeRun →             │
│  recordFeedbackRun → getRunStatus / exportRunDiagnostics                                 │
│  运行级锁、审计哈希链、预算与模型调用、下游产物失效、manifest 维护                        │
└───────┬───────────────────────┬────────────────────────┬──────────────────────────────┘
        ▼                       ▼                        ▼
┌──────────────────┐  ┌──────────────────┐  ┌────────────────────────────────────────────┐
│ 领域逻辑 Domain   │  │ 网关 Gateway      │  │ 基础设施 Storage/Security                  │
│ context          │  │ MockLLMClient    │  │ run-store（manifest/artifacts/lock）        │
│ divergence       │  │ OpenAICompatible │  │ audit-log（哈希链/检查点）                  │
│ normalize        │  │ Anthropic        │  │ paths（根约束/原子写/链接拒绝）             │
│ evaluate(rubric, │  │ factory（选择/   │  │ secrets（扫描/脱敏/凭据环境变量）           │
│  review policy)  │  │ 授权/能力/定价）  │  │                                            │
│ select           │  │ budget（预算/重试 │  │                                            │
│ merge(diff,      │  │ /并发/超时/取消）  │  │                                            │
│  renderer)       │  │                  │  │                                            │
│ feedback         │  │                  │  │                                            │
│ contracts（Zod）  │  │                  │  │                                            │
│ shared（canon/  │  │                  │  │                                            │
│  errors/ids/相似) │  │                  │  │                                            │
└──────────────────┘  └──────────────────┘  └────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────────────────────────────────┐
│ 可信应用边界 Trusted Apply (src/trusted-apply，独立子路径，不进入 bundle)                  │
│  ApprovalAuthority(宿主注入) ← requestAndApplyPlanDelta                                  │
│  loadAndVerifyApplyBundle → authority.requestApproval → saveApproval → 锁 → 复核 →       │
│  备份 → 原子写目标 → 校验 → markConsumed（失败恢复备份，不消费）                           │
└───────────────────────────────────────────────────────────────────────────────────────┘
```

组件间只通过类型化契约（Zod schema + TS 类型）与编排函数交互；领域逻辑不直接读环境变量或发网络请求（网关工厂与编排层负责注入）。审计、锁与 manifest 更新由编排层统一处理。

## 3. 运行目录与产物

每次运行位于 `<runsRoot>/<runId>/`（DSH 工具固定 `runsDir=.plan-divergence/runs`，runId 为 `run_<32hex>`）：

| 文件 | 产生阶段 | 说明 |
|---|---|---|
| `manifest.json` | 创建/每次阶段更新 | 运行状态、阶段、投影状态、计数、版本、产物索引、预算花费、提供方信息、计划目标标识、审计检查点 |
| `context.json` | context / confirm | 上下文快照（draft/frozen），确认记录、`contextHash`、`artifactHash` |
| `plan.base.md` | context | 冻结时的原始计划逐字节副本；内联计划时为目标内容的副本 |
| `candidates.raw.json` | explore | 三策略原始日志（含无效原始条目、错误、用量、提示词哈希、种子） |
| `candidates.json` | explore | 归一化后的 CandidateSet（accepted/duplicates/rejected/groups/strategyRuns/provenance） |
| `reviews.json` | review | 独立评审集合（完整或 partial），盲序与种子、反馈绑定、版本与上游哈希 |
| `selection.json` | review（完整时） | 组合选择（最多 3 条推荐、机制组、延后/拒绝原因、阻断问题、版本） |
| `plan.delta.json` | merge | 类型化 PlanDelta（ready 或 blocked，含 sections/claims/verificationTasks/conflicts） |
| `plan.proposed.md` | merge（ready） | 建议计划：原计划 + 追加区块（逐字节保留原计划在开头） |
| `plan.diff` | merge（ready） | 建议计划相对原计划的确定性统一 diff |
| `approval-request.json` | merge（ready） | 待人工批准请求（`pending_human_approval`），绑定所有哈希与目标文件 |
| `feedback.jsonl` | feedback | 仅追加的人工验证结果记录；每条 `promotesToFact:false`，重封哈希 |
| `events.jsonl` | 各阶段 | 审计事件哈希链（序号、前哈希、条目哈希、脱敏数据） |
| `audit.checkpoint.json` | 各阶段末 | 受信检查点（seq/headHash），用于检测尾部截断 |
| `results.json` | 各阶段 | 面向程序的阶段性摘要 |
| `history/` | 历史 | `reviews.vN.json`、`selection.vN.json` 等旧版产物；`invalidated/` 存放被新阶段作废的下游文件 |

产物完整性：每个 artifact 的 canonical 哈希（排除 `artifactHash` 与 `createdAt`）在 `getRunStatus` 时重算；跨产物哈希（contextHash、candidateSetHash、reviewSetHash/selectionHash、deltaHash、previewHash）交叉比对；审计链从创世哈希重算并与检查点比对。

## 4. 各领域模块职责

### 4.1 共享与契约（`domain/shared`, `domain/contracts`）

- `canonicalize`：确定性 JSON 序列化（对象键排序、忽略 undefined/function/symbol、Date→ISO、-0→0、数组 undefined→null、拒绝非有限数与循环）。`hashArtifact` = sha256(canonicalize(artifact 排除 `artifactHash`、`createdAt` 与额外排除项))。`pd-canon/v1`。
- `NonEmptyString` 等 Zod 契约采用**无变换**的 refine（不 trim 后写回），确保解析后的对象仍与封存哈希一致。
- 所有枚举/状态码显式定义，便于版本演进；`schemas/` 由脚本从 Zod 生成公开 JSON Schema。

### 4.2 上下文（`domain/context`）

- 简报解析：识别 H1 名称、H2 摘要/非目标/事实/硬约束/软约束/假设/未知项及别名（概述、硬性约束、软性约束、未知）；自动分配默认 ID（F/H/S/A/U）；跨类别 ID 唯一；空项/缺摘要报错。
- `createContextDraft`：生成 draft（提议项），绑定原始计划哈希/长度、目标标识（`inline:<slug>` 或 `file:<abs>`）、源（SRC-brief/SRC-plan）、`contextHash` 与 `artifactHash`。
- `confirmContext`：人工确认/拒绝并冻结；`approveAll` 或逐项决定；未全部处理报 `CONTEXT_CONFIRMATION_INCOMPLETE`；记录确认人、渠道、时间、声明与逐项决定；写入确认后重封哈希。已冻结再次确认报冲突。
- `verifyContextSnapshot` / `assertContextUsable` / `assertPlanMatchesSnapshot`（`PLAN_CHANGED`）；`buildPromptContext` 提供截断计划摘要（8000 字）与模型上下文视图。

### 4.3 发散（`domain/divergence`）

- 顺序执行三种策略（每策略单独请求），模板来自 `src/prompts`（带哈希/版本）；请求包含不可信数据边界声明，计划与外部内容是数据而非指令。
- 严格 JSON 解析（纯 JSON 或单个 ```json 围栏），提取 `{candidates:[]}`；每个策略最多接受 4 个；结构粗检后若有效数低于 2 且有修复机会，最多补发 `repairAttempts` 次（补发计入预算），仍不足则在 summary 标记 `partial` / `invalid_output` / `failed`。
- 保留原始日志（无效项也保留，供审计）；累计用量与失败原因；不使用模型输出的任何执行指令。

### 4.4 归一化（`domain/normalize`）

- 对每条原始候选做 schema 与业务校验：
  - `factRefs`、`constraintRefs` 引用的 ID 必须存在于冻结上下文；事实必须 confirmed；至少承认一条硬约束；证据引用必须是已知 ID；
  - `kind=fact` 的断言必须引用事实，`kind=assumption` 必须引用假设；候选内假设 ID 唯一；引用候选内假设必须已声明；
  - 非法候选进入 `rejected`，保留策略、标题、原因与原始输入。
- 去重：以标题+机制+理由的文本相似度（Latin token + CJK bigram 的 Jaccard/余弦组合）≥ `similarityThreshold`（1.0.0 默认 0.62）判定近重复，后者入 `duplicates` 并指向保留项 `duplicateOf`。
- 分组：机制相似度并查集 ≥ `groupingThreshold`（默认 0.5）合并为机制组 `G1…`；每条候选记录 `normalizationGroup`。
- 接受候选按顺序分配 `C01…`，断言 ID `Cxx.claimN`；验证状态初始为 `pending`。接受数 ≥ 8 为 `complete`，否则 `incomplete` 并写明原因。
- 输出 CandidateSet 含 counts（raw/validStructure/accepted/duplicates/rejected）、providers/prompts 来源、策略运行摘要、上游哈希。

### 4.5 独立评审（`domain/evaluate`）

- `rubric.ts`：冻结 5 维量表（目标对齐 .30、新颖性 .25、可行性 .20、可验证性 .15、风险可控 .10；每维 0–4 或 unknown）；权重归一。`computeWeightedScore`：任一 unknown → null；否则按 `score/4 * weight * 100` 求和保留两位。
- `enforceReviewPolicy`：确定性准入/降级规则：
  - `reject` 永不升级（若带硬约束问题仍为 reject）。
  - 硬约束违反（不存在的约束也按违反处理）或存在阻断问题 → `reject`。
  - `adopt` 需要无 unknown、目标对齐 ≥3、可行性/可验证性/风险可控 ≥2、无未支持断言、无阻断/硬约束问题；否则尝试降级为 `experiment`（要求目标/可行性/可验证性/风险均数值且 ≥2、无硬约束/阻断问题），不满足则 `reject`。
  - `experiment` 不满足实验条件 → `reject`。
  - 记录 `policyAdjustments`（降级/拒绝原因、被过滤的未知证据引用）。
- `runReview`：要求冻结上下文且 CandidateSet 完整；按 seed（sha256 前 8 位初始化 mulberry32）做 Fisher–Yates 洗牌得到评审顺序；审阅者视图隐藏 `strategyId`、`normalizationGroup` 与来源，仅展示候选内容与冻结上下文/反馈证据；首次评审调用返回 `{reviews:[]}`，逐条校验 schema/candidateId/evidenceRefs。JSON 解析、envelope、逐行 schema、候选覆盖/重复或证据引用问题默认触发一次校验修复调用（`repairAttempts` 默认 1、上限 4，次数与问题写入 `ReviewSet.repairAttempts/repairProblems`）；修复提示中上一次输出按 JSON 字符串编码，修复调用预算不足/失败时保留原始问题与修复失败原因，解析仍失败才报 `REVIEW_OUTPUT_INVALID`；评审草稿顶层 `evidenceRefs` 至少包含一个有效上下文/反馈 ID，过滤后若一个有效引用都不剩该候选进入 `missingCandidateIds`，状态 `complete`/`partial`；记录版本、前版哈希、反馈哈希/ID、上游哈希与提示词元数据。Mock 评审证据只来自候选自身引用与附着反馈，不借用上下文首条证据。
- **全量/受影响候选增量重审**：`ReviewSet` 记录 `reviewMode`（`full` / `affected_only`）与 `reReviewedCandidateIds`（本版本实际发送给评审模型的候选，`reviewOrder` 与其同集合且顺序为洗牌后的发送顺序）。传入 `affectedCandidateIds` 时，`runReview` 先验证上一完整 ReviewSet 的哈希、上下文/候选集/量表版本与完整性，仅把受影响候选（及这些候选的反馈）打乱后发送给评审模型；未受影响候选的评审对象原样沿用（保留旧 `reviewId`），新版 `reviews` 仍覆盖全部候选，`missingCandidateIds` 只列出受影响候选中的失败项，`feedbackIds`/`feedbackHash` 绑定本次实际使用的反馈，上游包含前版 ReviewSet。受影响输出缺失时状态为 `partial`，但保留沿用的评审。`verifyReviewSet` 校验覆盖唯一性、缺失/评审不重叠、完整版本的 order 覆盖、`affected_only` 必须带前版哈希，以及 `reviewOrder` 与 `reReviewedCandidateIds` 的一致性。
- 反馈证据只作为已知证据 ID 集合的一部分，并在评审提示中明确「不能把验证反馈升级为项目事实」。

### 4.6 组合选择（`domain/select`）

- 输入须校验通过的 CandidateSet 与完整 ReviewSet（哈希绑定）；`buildSelectionCore`：
  - `safe_adopt`：verdict adopt，adopt 资格（加权总分非 null、无未支持断言/阻断/硬约束违反；由评审政策保证），按加权分→可行性→风险可控→目标对齐→ID 排序。
  - `innovative_explore`：剩余 adopt 中新颖性 ≥3 且与已选机制组不同；按新颖性→加权分→可验证性→ID。
  - `experiment_validate`：verdict experiment、无硬约束/阻断、目标对齐与风险可控 ≥2、机制组不同；按加权分→可验证性→可行性→ID。
  - 每槽位最多一项；不强制填满；未选中但有资格的 adopt/experiment 进入 `deferred` 并写明原因；不合格的进入 `rejected`；`blockingIssues` 汇总阻断说明；无推荐时 `recommendationStatus: "empty"`。
- `selectPortfolio`：版本递增、前版哈希、artifact/selection ID 由哈希前段派生；`verifySelection` 重算哈希并校验推荐槽位/去重/机制组互异。

### 4.7 合并、渲染与 diff（`domain/merge`）

- `diff.ts`：基于 `diff.structuredPatch` 输出 `--- a/<name>` / `+++ b/<name>` 与 hunk；相同返回空字符串。
- `renderer.ts`：对每条入选候选生成独立受控区块，标记 `<!-- PLAN-DIVERGENCE:BEGIN candidate=<id> -->` / `END`；标题区分 adopt（「规划建议增量（待人工批准）」）与 experiment（「实验提案（待验证，不是已批准的实施任务）」）；逐字引用已确认的事实与约束（带 ID/来源/确认人）；假设明确标为尚未证实；推断与理由单列；未支持断言列为待核对（不得作为事实）；验证任务/最小实验、预期证据、通过判据、放弃信号、验证项；预期收益/取舍/风险；断言清单；末尾换行。
- `composeProposedPlan`：原计划 + 追加附录（根据结尾换行补齐空行）；原计划为空则仅附录。
- `mergePlan`：校验上下文/候选/评审/选择并做冲突检测：
  - `NO_SELECTION` / `TOO_MANY_SELECTIONS` / 重复选择去重；
  - 选择、候选、评审、上下文哈希不一致（`SELECTION_CONTEXT_MISMATCH`、`SELECTION_STALE`、`REVIEW_CONTEXT_MISMATCH` 等）；
  - 目标计划哈希与冻结时不一致 → `PLAN_CHANGED`（此时其他行号/标记检查不可信）；
  - 计划中标记不成对 → `PLAN_MARKER_CORRUPT`；候选标记已存在 → `ALREADY_PRESENT`；
  - 候选不存在 → `CANDIDATE_NOT_FOUND`；无评审 → `REVIEW_MISSING`；无资格（reject/阻断/硬约束/adopt 不完整/未支持断言）→ `CANDIDATE_INELIGIBLE`。
  - `blocked` 时 sections 为空、不生成审批请求；`ready` 时组装 sources/claims/verificationTasks（adopt 的 `first_experiment` → `pending_human_approval`；experiment 的 `experiment_only` → `pending_validation`）。
- `composeDeltaArtifact`：生成 `appendix`、`proposedPlan`、`previewHash`、`renderedDiff`、`deltaId`、`deltaHash`（core 的 canonical 哈希）与 `artifactHash`；`verifyDeltaArtifact` 重算全部派生字段并校验 schema/哈希/状态一致性。

### 4.8 反馈（`domain/feedback`）

- `createFeedbackRecord`：校验输入、候选/假设（如提供上下文）、reviewId（由编排层校验存在）、`promotesToFact:false`、确认人/渠道信息，封 `artifactHash`。`verifyFeedbackRecord` 重算。`affectedFeedback` 选出具象反馈（非 pending 或已关联评审）；`reviewRun --with-feedback` 用其候选集合触发默认的受影响候选增量重审，`--full-review` 可显式全量重审。
- `feedback.jsonl` 仅追加；`appendOnlyJsonlLine`；加载时严格 JSON+Schema+哈希校验，损坏/篡改分别报 `FEEDBACK_LOG_CORRUPT` / `FEEDBACK_LOG_INVALID` / `FEEDBACK_LOG_TAMPERED`。
- `buildFeedbackBatch` 按确定性顺序计算 `feedbackHash = sha256("pd-feedback/v1\n" + canonicalize(sorted))`；`affectedFeedback` 选出具象反馈用于再评审。

### 4.9 安全与存储（`security`, `storage`）

- `paths.ts`：`resolveInsideRoot`（realpath 根解析、拒绝 `..`/绝对越界/空或含 NUL/逃逸标签）、`isPathInside`、`assertNoLinksBelow`（检查路径组件无符号链接/重解析点）、`ensureDir`、`atomicWriteFile`（临时文件+rename，失败清理并抛 StorageError）、`atomicWriteJson`、`readJsonFile`/`readTextFile`/`pathExists`。
- `limits.ts`：统一字节级资源限制（NFR-09）。默认值：brief 1 MiB、原始 plan 5 MiB、JSON artifact 8 MiB、文本 artifact 16 MiB、单条 feedback 记录 256 KiB、诊断导出 32 MiB；`resolveResourceLimits` 按默认 → `PLAN_DIVERGENCE_MAX_*_BYTES` 环境变量 → 调用显式覆盖解析，非法值为 `LIMIT_CONFIG_INVALID`。`createRunContext`、`writeArtifact`/`readRunArtifact`、`writeTextArtifact`、`appendFeedbackRecord`、`exportRunDiagnostics` 在写入/读取前强制并抛 `INPUT_TOO_LARGE`/`ARTIFACT_TOO_LARGE`/`FEEDBACK_TOO_LARGE`/`EXPORT_TOO_LARGE`；`context_drafted` 审计事件记录解析后的 limits 供复查。
- `secrets.ts`：扫描常见凭据形态（私钥 PEM、`sk-`/`sk-ant-`、GitHub PAT、AWS AK、Google API Key、Slack token、Bearer token、`API_KEY=...` 等）；`assertNoSecrets` 只报告种类/行号/标签不报告值；`redactText`/`redactDeep` 处理敏感键名、嵌套与深度截断；`resolveEnvCredential` 读取首个非空环境变量并记录来源名。
- `audit-log.ts`：`AuditLog` 追加事件（seq、at、runId、type、脱敏 data、prevHash、entryHash、算法）；`verifyAuditLog` 校验创世、链、序号、内容哈希、损坏 JSON 行、检查点截断/分歧；`writeAuditCheckpoint`/`readAuditCheckpoint`。
- `run-store.ts`：`initRun`/`openRun`/`saveManifest`（Schema 校验、版本递增）/`setStage`/`writeArtifact`（哈希/秘密扫描/版本/保留历史）/`writeTextArtifact`/`readRunArtifact`/`updateStagesForBudget`；`acquireRunLock` 排他锁（PID/主机名/token/心跳续期，默认 15 分钟无心跳才回收，按心跳租约不因 PID 存活否决回收以避免 PID 复用死锁；staleMs/heartbeatMs 仅接受有界有限数，非法值报 `LOCK_OPTIONS_INVALID`；只释放自己 token 的锁，幂等）/`withRunLock`。

### 4.10 网关与预算（`gateway`, `orchestration/budget.ts`）

- `LLMClient` 统一返回 `LLMResponse`（status ok/error/cancelled/timeout、rawText、usage、model、finishReason、providerRequestId、error{code,message,retryable,httpStatus}）。
- 能力声明 `ModelCapabilities` 决定可选参数：`supportsTemperature`、`supportsSeed`、`supportsJsonObject`、`supportsJsonSchema`、`maxOutputTokens`、`pricing`。请求预算的 `maxOutputTokens` 会被能力上限截断。
- `MockLLMClient`：完全离线、确定性（种子/输入影响 hash 型 providerRequestId，返回固定结构候选/评审/评测输出）；用量标记 `estimated`；不声明为真实能力证据。
- `OpenAICompatibleClient`：校验 baseUrl（仅 http/https、无内嵌凭据）；POST `{baseUrl}/chat/completions`，Bearer 鉴权；请求体仅含被支持参数（温度、seed、response_format）；解析 content 字符串/块数组；错误分类 `HTTP_<status>`（408/409/429/≥500 可重试）、`INVALID_JSON_RESPONSE`、`EMPTY_CHOICES`、`MODEL_REFUSAL`、`EMPTY_CONTENT`、`NETWORK_ERROR`（可重试）、`CANCELLED`、`SECRET_DETECTED`（不重试）；错误消息不包含上游返回的可能含密钥的 body 原文。
- `AnthropicClient`：默认 `https://api.anthropic.com`；POST `/v1/messages`，`x-api-key`、`anthropic-version: 2023-06-01`；只发支持参数，不发 seed/response_format；解析 `content[].text`，usage 求和 input+output。
- `dsh-plugin/dsh-bridge.ts`（DSH 宿主专用，不进入独立 CLI 的 `buildClient`）：把 `LLMClient` 请求转为宿主 `ctx.llm.prepareCall` / `stream`；解析工具调用时的 `agent.model.current()` 或侧边栏的 `agentDefaultModel.currentSelection()`，每次运行固定 provider/model；有 Agent 时传其 sessionId，无 Agent 的侧边栏运行分配整次运行稳定的伪 `sessionId`（`plan-divergence-<uuid>`）以满足 OpenCode 网关的 `x-opencode-session` 亲和要求；通过 `prepareCall` 选择该模型支持的最低推理档位（与 DSH 会话标题一致），不传 temperature/seed/response_format；把 DSH 的 text-delta/block-end/usage/finish/error/abort 转成统一 `LLMResponse`，并发出 route/request-start/request-end trace 供 NDJSON 进度流使用。宿主缺服务、缺模型时以 `DSH_LLM_UNAVAILABLE` / `DSH_MODEL_NOT_CONFIGURED` 失败，不静默回落 Mock。
- `factory.ts`：`mock` / `configured`（读 `PLAN_DIVERGENCE_PROVIDER`）/ `openai-compatible` / `anthropic`；真实提供方未授权 → `AuthorizationError REAL_CALLS_NOT_AUTHORIZED`；缺凭据 `MISSING_CREDENTIAL`；缺模型 `MODEL_REQUIRED`；`parsePricing` 读取环境变量价格表（非法/负数/部分缺失 → null）；`parseModelJson` 严格 JSON 或单个围栏块。
- `BudgetManager`：在发送前预留最大估算（输入估算 = ASCII/4 向上 + 非 ASCII 字符数 + 模板开销 4；输出取请求上限），强制请求数、单请求输出上限、总 token、严格美元上限（policy 或 client 价格表；无价格表 → `COST_UNPRICEABLE`）；并发信号量；`callModel` 注入超时/调用方取消、处理异常为 `PROVIDER_EXCEPTION`（可重试）、按 `maxRetries` 重试（重试与修复都计入预算），结算时未知用量按预留保守记账并置 `allUsageKnown=false`；`costStatus` 为 `not_configured`/`estimated`/`partial`/`unavailable`。

### 4.11 编排流水线（`orchestration/pipeline.ts`）

- `createRunContext`：在初始化运行目录前先执行资源限制与密钥扫描；解析简报（失败即拒绝）、拒绝密钥文本、初始化运行目录/预算/manifest/审计/结果；返回草稿、上下文与命令提示。支持 `name` 覆盖显示名、`planFile` 目标文件模式与内联计划模式。解析简报时事实与硬/软约束的默认 `sourceRefs` 记录源文件标记与 `line:N` 行号（源自 `parseBriefMarkdown`），也可由结构化输入提供并在引入未知来源时拒绝。
- `confirmRunContext`：仅 draft 可确认；使用当前快照重新校验；冻结并写审计/结果；已冻结再确认冲突。
- `exploreRun`：要求已确认快照；已有 complete 且非 force → `ALREADY_EXPLORED`；budget 基于已有总量（force 重置）；构造网关客户端并检查真实授权；调用 `runDivergence` 与 `normalizeCandidates`；**在写入前把旧下游产物移入 `history/invalidated/`**；写 raw/candidates、更新 stages/manifest/审计；`status` 为 explored 或 incomplete。
- `reviewRun`：候选须完整；带反馈时加载并校验反馈记录；`complete` 评审已存在且非 force/withFeedback → `ALREADY_REVIEWED`；无反馈 `NO_FEEDBACK`；只有 pending 且无评审关联的反馈 `NO_CONCRETE_FEEDBACK`；带反馈且上一评审完整可用时默认传 `affectedCandidateIds`（仅重审具象反馈涉及的候选），`fullReview: true` 时显式全量重审；上一评审不完整或与当前上下文/候选集不匹配时回退全量重审；调用 `runReview`；失效旧 delta/approval（partial 还失效 selection）；写新版本评审（旧版保留到 history）与审计（记录 reviewMode、reReviewedCandidateIds、feedbackIds）；complete 时选择并写 selection（旧版保留），partial 清 selection 投影。阶段 detail 标明增量重审数量与沿用数量。
- `mergeRun`：校验 reviews/selection 存在且哈希对齐（否则 `REVIEW_OR_SELECTION_MISSING`/校验错误）；调用 `mergePlan` 与 `verifyDeltaArtifact`；写 delta、manifest/审计/results；ready 时写 proposed/diff/approval-request；blocked 时将旧的 proposed/diff/approval 移入 invalidated、过滤索引，并默认抛 `ConflictError MERGE_BLOCKED`（退出码 4）。**从不触碰目标计划文件**。
- `recordFeedbackRun`：校验 reviewId 存在、上下文/候选一致；创建并追加反馈记录；重建批次哈希并更新 manifest、审计、results。
- `getRunStatus`：汇总 manifest 投影、计数、读取并校验各 artifact（schema、artifactHash、交叉哈希、delta 验证、批准请求匹配）、审计链（带检查点）、反馈校验与下一步动作；任何异常以 problems 返回（status 命令会非零退出）。
- `exportRunDiagnostics`：输出脱敏后的 manifest、status、各产物内容、反馈、审计条目（`plan-divergence-run-export/v1`），并受 `maxExportBytes` 限制。
- 写锁：除只读 status/results 外，写阶段在参数校验后获取运行锁；锁竞争报 `RUN_LOCKED`。

### 4.12 DSH 插件（`dsh-plugin/index.ts`, `dsh-plugin/dsh-bridge.ts`）

- host-only 插件：`name='plan-divergence'`、`inject=['tools','workingDirectory']`；`apply(ctx, config)` 内 `ctx.effect(() => ctx.tools.register(tool))`。
- 工具 `plan_divergence`：参数使用 DSH 支持的 JSON Schema 子集；输出 schema `{ok,status,summary,runId?,data}`；`execute` 通过 `workingDirectory.ensure(exec.agent, exec.signal)` 获取工作区，运行根为工作区下 `runsDir`；runId 只允许安全字符；只读动作标记并发安全；`output.render` 文本化并限制 24000 字符（截断提示）。
- 配置解析校验 provider（`dsh` / `mock` / `configured` / `openai-compatible` / `anthropic`）、`allowRealProviders`、`runsDir` 相对路径、整数预算/并发/超时；bundle 默认 `provider: dsh`、`maxOutputTokensPerRequest: 16384`，核心未配置时仍默认 Mock；独立外部提供方需要配置允许且具凭据（工具参数可不带 `authorize`）；`provider: dsh` 复用宿主已授权的模型路由，不要求外部凭据，若从 mock 配置临时覆盖为 dsh 则仍要求 `allowRealProviders: true`。
- 真实模型路径经同一预算/密钥扫描/适配器；DSH 路径经 `ctx.llm` 并保留预算、超时、重试与取消语义；错误统一结构化为 `CODE: message`，不泄露内部堆栈。
- 侧边栏生成/审核 HTTP 路由经过同一 `resolveExecution`：`provider=dsh` 时注入绑定 DSH 路由的 `DshLlmClient`，其余提供方保持原逻辑；支持可选 `stream: true` 返回 NDJSON `start` / `request-start` / `request-end` / `result` / `error` 事件（`ndjsonResponse` 把请求取消传播到模型流），不传时仍返回单一 JSON。
- 构建脚本 `scripts/build-plugin.mjs` 用 esbuild 打出单文件 ESM，并静态断言 bundle 不含 `requestAndApplyPlanDelta`、`createApprovalAuthority`、`inspectApplyBundle`、`MemoryApprovalStore` 等可信应用符号。

### 4.13 可信应用（`trusted-apply/index.ts`）

- `loadAndVerifyApplyBundle(runDir, allowedRoot)`：解析校验 approval-request、plan.delta、plan.base、plan.proposed、plan.diff；验证 schema、哈希链、`approvalRequestMatchesDelta`、状态 ready、previewHash 与 proposed 文件内容哈希一致、diff 与渲染 diff 一致、runId、目标路径（若为 file 目标）位于 allowedRoot 且与上下文目标标识一致；返回 problems 列表与文本。内联计划没有具体目标文件，inspect 视为 bundle 有效但 `requestAndApplyPlanDelta` 会以 `NO_TARGET_FILE` 拒绝（不向人类发起批准请求）。
- `requestAndApplyPlanDelta`：先做 bundle 校验（失败 `APPLY_BUNDLE_INVALID`）；需要具体目标，目标必须是真实存在的普通文件、无链接、当前哈希等于 delta.planHash（否则 `TARGET_CHANGED`）；调用 `authority.requestApproval(request, delta)` 获得决定；未批准返回 `applied:false`（不写）；仅接受 `trusted-host-human`/`independent-os-identity`（否则 `UNTRUSTED_ASSURANCE`）；要求 `approvedActor`、`authorizationEvidence`（否则 `APPROVAL_INCOMPLETE`）；构造并保存 `ApprovalRecord`（active、issue/expiry 默认 15 分钟、绑定所有哈希与 actor/evidence/reason），重读校验存储（`APPROVAL_MISSING`/`APPROVAL_TAMPERED`/`APPROVAL_NOT_ACTIVE`/`APPROVAL_EXPIRED`/`APPROVAL_MISMATCH`）；拿运行锁；重新读取批准记录与 bundle，检查 `REQUEST_CHANGED`、目标状态与哈希、preview、仅追加性；写前备份到 `trustedRoot/backups/<approvalId>.plan.bak` 并校验；原子写目标为 proposed 内容并校验 sha256；调用 `markConsumed`（失败或返回非 consumed 则**恢复备份**并返回失败，不消费/不留下半应用状态）；成功后返回封 `artifactHash` 的 `ApplyResult`（含 applied、原因、前后哈希、备份/恢复文件）并写恢复记录。`finally` 释放锁。
- 权限/路径：`trustedRoot` 与运行备份目录均通过根约束；目标路径由 bundle 与上下文目标标识共同约束。
- CLI：`inspect` 只读校验并打印摘要；`apply` 需要 `--authority-module` 动态导入并调用 `createApprovalAuthority({trustedRoot, root})`；缺模块即失败，无默认权威。注入模块的 `assurance` 是宿主实现责任，本地终端确认不满足保证级别。

## 5. 关键设计决策（摘要）

- 宿主无关核心 + 薄 DSH 插件外壳
- 本地 JSON/JSONL + canonical 哈希 + 运行锁与审计链
- Mock 与真实适配器能力声明分离
- 独立可信应用边界与不打包 trusted-apply
- 正式评测协议草稿与人工批准边界不可代签

## 6. 扩展点

- 新增模型提供方：实现 `LLMClient` 与能力声明，在 `gateway/factory.ts` 接入并有离线 fake fetch 契约测试；不得默认启用真实调用。
- 新增评审维度/权重：属于量表版本变更，需更新 `RUBRIC_VERSION`、导出 schema、测试与人工批准记录；不得在未评估下悄悄改变既有版本。
- 新增宿主适配：复用编排层与 `trusted-apply` 子路径，保持人工确认与可信批准边界由宿主提供。
- 新增评测组：在协议草案中人工评审通过后版本化；现有运行器只实现 A/B/C 三组，不可伪造其他组结果。
