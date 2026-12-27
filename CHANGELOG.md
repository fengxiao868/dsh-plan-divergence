# 变更记录

本项目遵循语义化版本（`MAJOR.MINOR.PATCH`）。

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
