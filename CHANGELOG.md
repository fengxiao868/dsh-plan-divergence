# 变更记录

本项目遵循语义化版本（`MAJOR.MINOR.PATCH`）。

## [0.1.6] - 2027-01-01

### 修复

- **DSH 0.4 工作区兼容**：DSH `0.4.0-rc.2` 的 `workspaceRegistry.list()` 不再在每条记录上暴露 `path`，目录路径由 `workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)` 提供。插件后端现在同时支持旧版 `path` 和 0.4 的 `defaultEnvironmentId` 解析，修复侧边栏所有工作区都显示「所选工作区不可访问或已失效，请重新选择。」（`GAME_HTTP_WORKSPACE_INVALID`）的问题；`engines.dsh` 支持 `^0.3.0-rc.5 || ^0.4.0-rc.2`。
- **验证**：14 个测试文件、164 项测试通过；全量源码口径 Statements 88.74% / Branches 76.39% / Functions 90.66% / Lines 91.74%；本机 DSH `0.4.0-rc.2` 重新加载插件返回 applied、无告警。

## [0.1.5] - 2026-12-27

### 改进

- **新增 ESLint 静态检查**：配置 `eslint.config.mjs`（ESLint 10 + typescript-eslint），覆盖源码、测试、脚本与客户端 JS，`npm run lint` 纳入 `npm run verify`；清理了未使用导入/变量、未使用函数与冗余转义等既有问题。
- **客户端模块化**：将侧边栏客户端的示例简报、多语言文案与 CSS 抽到 `src/dsh-plugin/client/content.js`，纯辅助函数抽到 `src/dsh-plugin/client/helpers.js`；入口文件由约 116KB 降至约 48KB。构建脚本改用 esbuild 将其打包为单个浏览器 IIFE，仍输出到 `dist/dsh-plugin/client.js` 并保持 DSH loader 契约。
- **产物门槛**：`check-bundle.mjs` 兼容不同引号格式，并在 `vm` 中用假 loader/React 执行打包后的客户端，确认模块 id 与 `apply`/`inject` 导出。
- **验证**：14 个测试文件、163 项测试通过；全量源码口径 Statements 88.75% / Branches 76.44% / Functions 90.66% / Lines 91.71%。

## [0.1.4] - 2026-12-27

### 加固

- **锁回收复查**：删除陈旧锁前再次读取 mtime，若持有者刚好完成心跳续期则取消回收，降低续期与回收并发时误删新锁的风险。
- **失败清理**：锁文件创建后写入/关闭失败时关闭文件描述符并清理刚创建的空锁，不留下半写文件或泄漏 fd；非法时间参数在创建目录/锁/定时器前即失败。
- **验证**：14 个测试文件、163 项测试通过；全量源码口径 Statements 88.67% / Branches 76.41% / Functions 90.45% / Lines 91.61%。

## [0.1.3] - 2026-12-27

### 修复

- **Mock 评审不再借证据充数**：模拟评审只引用候选自身的 `factRefs`/`constraintRefs` 或附着于该候选的 feedbackId；没有自身证据的候选不会获得伪造的“首条上下文事实”支撑。
- **修复调用保留原始错误**：修复调用因预算不足、超时或失败无法完成时，`REVIEW_OUTPUT_INVALID` 同时包含原始校验问题与修复失败原因；多次修复后仍失败也会列出原始问题。
- **修复提示防分隔符突破**：上一次输出与校验问题改为 JSON 字符串编码的不可信数据，不再使用可被模型输出闭合的裸分隔符。
- **运行锁租约**：移除 0.1.2 的 PID 存活否决条件（它会在 PID 被无关进程复用时永久死锁）；锁完全依赖心跳租约，连续 15 分钟无心跳即可回收，且只释放自己的 token。
- **锁参数校验**：`staleMs`/`heartbeatMs` 必须是有界有限毫秒数，NaN、Infinity、负数、0、字符串、null 或越界值在创建锁/定时器前抛 `LOCK_OPTIONS_INVALID`，防止 `setInterval` 退化为高频写锁。
- **验证**：14 个测试文件、163 项测试通过；全量源码口径 Statements 88.75% / Branches 76.42% / Functions 90.45% / Lines 91.70%。

## [0.1.2] - 2026-12-27

### 修复

- **跨平台路径约束**：在 Linux/macOS 上也拒绝 Windows 盘符、UNC 绝对路径与反斜杠 `..\` 逃逸写法；修复 Ubuntu CI 中 `tests/storage-security.test.ts` 因 `D:\outside\x.txt` 未被识别而失败的路径约束缺口。CI 矩阵新增 Windows（Node 24）与原 Ubuntu（Node 22/24）一起验证。
- **评审输出修复与证据要求**：评审 JSON 解析、结构或逐行校验失败时默认追加一次修复调用（`--repair-attempts` 可设为 0–4，实际次数与问题记入 `ReviewSet`）；模型评审草稿的顶层 `evidenceRefs` 至少需要一个有效上下文/反馈 ID，过滤后无任何有效引用的候选不进入选择。修复了逐行校验问题被忽略的缺陷。
- **运行锁**：锁持有期间每 30 秒续期心跳，15 分钟无心跳才判陈旧，本机所有者为存活进程时不抢占；释放只删除自己的 token。文档与实现统一为 15 分钟。
- **其他**：清理三处死代码/自反比较；修正 `tests/shared.test.ts` 偶发跨毫秒时间戳断言；`plan-divergence version` 改为读取包版本。

### 工程与文档

- `package.json` 新增 `prepack`，`npm pack`/`npm publish` 前自动重新构建 `dist` 与导出产物。
- 覆盖率统计全部 `src/**/*.ts`（仅排除声明式 `src/domain/contracts/**` 与 SDK barrel `src/index.ts`），把 CLI、creative、evals、trusted-apply 与 dsh-plugin 纳入分母；全量口径 Statements 88.72% / Branches 76.49% / Functions 90.38% / Lines 91.72%，门槛为 85%/75%/85%/85%。
- Public README 补充源码构建、验证、`cordis.patch.yml` 配置落点、DSH profile 目录与 `runsDir`；明确 A/B/C 评测当前仅为 mock 冒烟、mock 分数不可作为质量证据；明确 CLI 确认是工作流门禁而非身份认证，评测夹具确认渠道标记为 `eval-fixture`。
- 14 个测试文件、158 项测试全部通过。

## [0.1.1] - 2026-12-27

### 新增

- **DSH 模型桥接**：DSH 插件默认 `provider: dsh`，模型请求经宿主 `ctx.llm` 路由并跟随 DSH 当前选定的模型与凭据，无需另配 API key，也不自行发起外部 HTTP 请求；工具调用优先使用当前 Agent 的模型选择，侧边栏使用 DSH 默认模型选择，每次运行固定同一路由。侧边栏运行会为整次运行分配稳定会话 ID（`plan-divergence-<uuid>`），满足 OpenCode 等网关的会话亲和要求。宿主缺少 LLM 服务或模型选择时明确报错（`DSH_LLM_UNAVAILABLE` / `DSH_MODEL_NOT_CONFIGURED`），不会静默回落 Mock。
- **实时请求进度**：侧边栏生成与追加审核支持可选 NDJSON 进度流（`stream: true`），实时显示 DSH 运行路由、每次请求的阶段、进行中/完成/失败、耗时与 token 用量；不传 `stream` 时保持单一 JSON 响应。
- **配置与兼容性**：bundle 默认 `maxOutputTokensPerRequest: 16384`，避免推理与较长 JSON 输出被截断；CLI/SDK 仍默认离线 Mock，独立外部提供方仍需显式授权（`allowRealProviders` / `--authorize-real`）。新增 `src/dsh-plugin/dsh-bridge.ts` 与 `tests/dsh-bridge.test.ts`。

### 验证

- 14 个测试文件、154 项测试全部通过；`npm run verify`（类型检查、覆盖率、构建、分发校验）通过；新增 DSH 桥接与实时流契约测试使用 fake DSH host。
- 已在 DSH `0.3.0-rc.5` 中通过当前模型完成一次 Direct Mode 调用联调；不代表模型质量或正式评测结论。

## [0.1.0] - 2026-12-26

首个公开版本。

### 新增

- **DSH 侧边栏「设计工作台」**：6 个设计主题（游戏玩法、产品/服务、品牌/营销、内容/故事、课程/学习、通用/自定义），自带中英文示例简报、简报保留/重置、生成方式切换与响应式小窗布局。
- **Creative 四阶段 / Direct 单次直出 / 游戏双轨**：非游戏主题可选 Creative 四阶段（4 次调用）或 Direct 单次直出（1 次调用）；游戏玩法主题同时运行 Direct 与 Creative 并输出并列报告（5 次调用）。
- **可选 AI 审核**：所有主题支持两位独立 AI 评审的匿名文本盲评与排序，额外 2 次调用；支持生成时附带或生成后只审核当前提案；支持 1–8 条用户自定义审核标准（0–10 分，总分求和），留空使用默认量表。
- **规划发散引擎**：`plan_divergence` 工具（context/explore/review/creative/delta/feedback/status/results）、SDK、CLI、`trusted-apply` 独立应用边界与人工确认流程。
- **离线 Mock 与失败关闭**：默认 Mock 且明确标注示例数据；真实模型需显式授权；严格 JSON/schema 校验；取消传播、预算限制与路径约束。
- **文档与验证**：类型检查、149 项离线测试、构建及插件 bundle 校验；提供架构、安全与提示词说明。
