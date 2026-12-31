# PlanDivergence 多模式设计工作台

PlanDivergence 是一个面向 DeepSeek Harness 的插件：它在侧边栏加入 **设计工作台**，用 Direct、Creative 或双轨流程发散设计方案，并可选择用两位独立 AI 评审按默认或自定义标准打分；同时保留规划发散引擎与 `plan_divergence` 工具，用于在制定或修改计划前冻结事实与约束、生成候选、独立评审并输出待人工确认的建议计划增量。

**它只生成提案、参考性评审和建议计划增量，不自动修改任何正式计划，不替代人的判断。**

![PlanDivergence 多模式设计工作台](assets/screenshot-workbench.png)

## 能做什么

### 侧边栏「设计工作台」

- **6 个设计主题**：游戏玩法设计、产品/服务设计、品牌/营销活动、内容/故事创意、课程/学习体验、通用/自定义。每个主题自带可改写的中英文示例简报；已改写的简报在切换主题时保留，可随时重置为示例。
- **生成方式**：
  - 游戏玩法设计：固定 Direct + Creative 双轨，同一份简报并列输出两套玩法提案（5 次模型调用）。
  - 其他主题：可选 **Creative 四阶段**（采种 → 杂交 → 现实审稿 → 成品，4 次调用）或 **Direct 单次直出**（1 次调用）。
- **可选 AI 审核**（默认关闭，所有主题可用）：
  - 由 2 位独立评审（设计/创意视角与落地/制作视角）做匿名文本盲评、排序并写出判词；可随生成一起运行（+2 次调用），也可先生成再只对当前提案追加审核（+2 次调用，不重新生成提案）。
  - **自定义审核标准**：每行一条，最多 8 条；每条按 0–10 整数打分，总分等于各条之和。支持 `维度名：说明` 或只写维度名。留空时游戏主题用默认玩法五维，其他主题用通用设计五维（目标契合、原创差异、可执行性、行动者意愿、验证清晰度）。
  - AI 审核只是文本推演，**不是人类试玩或真实用户验证**；目前审核提示词与判词以中文输出。
- **结果与落盘**：结果页展示提案、评分表、逐条判词与产物路径；产物写入所选工作区的 `.plan-divergence/runs/creative/<runId>/` 或 `.plan-divergence/runs/game/<gameId>/`，包括 `summary.md`、`finalists.json`、`manifest.json`、`ai-review.md`、`ai-review.json`、`game-proposals.md` 等。
- **小窗与可访问性**：面板在固定高度的宿主中独立纵向滚动，审核表独立横向滚动；提供进度状态、取消生成/取消审核、键盘焦点样式与语义化表单。离开或切换侧栏入口会取消当前运行。
- **默认走 DSH 当前模型 + 实时进度**：插件默认通过 DSH 宿主 LLM 服务（`ctx.llm`）使用你当前在 DSH 中选择的模型与账号，不需要另配 API key；生成与审核时，面板实时显示每次模型请求的阶段、状态、耗时与 token 用量。若把插件配置改为 `provider: mock`，则使用离线 Mock 并明确标注为示例数据。

### 规划发散引擎与 `plan_divergence` 工具

- `plan_divergence` 提供 `context`、`explore`、`review`、`creative`、`delta`、`feedback`、`status`、`results` 动作。
- 先冻结项目摘要、事实、硬/软约束、假设与未知项，再用三种独立策略发散候选，经归一化、独立评审与差异化组合选择，输出**建议性**计划增量与待人工确认请求。
- 上下文确认与最终合并需要人完成；本插件不会替用户确认上下文、不会签发批准，也不会直接修改正式计划。
- 独立的可信应用边界 `dsh-plan-divergence/trusted-apply` 需要宿主注入可信 `ApprovalAuthority`，不包含在 DSH 插件 bundle 中。

## 安装与使用

- 运行要求：**Node.js ≥ 22**，**DeepSeek Harness `^0.3.0-rc.5 || ^0.4.0-rc.2`**（兼容 DSH 0.4 的工作区记录结构）。
- 在 DSH 插件市场/插件管理器中安装本插件后，左侧导航会出现 **设计工作台**（英文：Design lab）。本地源码或预构建包安装：在 DSH 的 **Plugins → Add plugin** 选择本仓库目录，或下载 [GitHub Releases](https://github.com/fengxiao868/dsh-plan-divergence/releases) 的 `.tgz` 后安装。
- 从源码构建并验证：

```bash
git clone https://github.com/fengxiao868/dsh-plan-divergence.git
cd dsh-plan-divergence
npm ci
npm run build
npm run verify
node dist/cli/index.js version
```

- 打开设计工作台 → 选择设计主题 → 按需修改简报与 AI 审核标准 → 选择保存到哪个工作区 → 生成提案。

默认配置位于**包根目录的 `cordis.patch.yml`** 的 `config:` 段（源码安装时就是仓库里的这个文件；修改后在 DSH 插件管理器中重新加载插件生效）：

```yaml
- insert:
    - id: plan-divergence
      name: dsh-plan-divergence
      config:
        provider: dsh
        allowRealProviders: false
        maxOutputTokensPerRequest: 16384
        runsDir: .plan-divergence/runs
```

- 默认经 DSH 宿主桥接使用当前模型；宿主缺少 LLM 服务或未选择模型时会明确报错，不会静默回落为 Mock。
- 独立外部提供方（OpenAI 兼容或 Anthropic 兼容端点）需要提供对应凭据环境变量并显式启用 `allowRealProviders`；可能产生费用，请自行确认预算与数据合规。环境变量模板见 [.env.example](.env.example)。
- 需要离线演示时，可将插件配置改为 `provider: mock`。
- 运行产物写到所选工作区的 `runsDir`（默认 `.plan-divergence/runs/`）。DSH 的当前 profile 目录由 `DSH_PROFILE_DIR` 指定，Windows 通常为 `%USERPROFILE%\.dsh\profiles\<profile>`，macOS/Linux 通常为 `~/.dsh/profiles/<profile>`；插件安装记录与依赖在该目录的 `package.json` 中可见。

## 从源码构建与验证

```bash
npm ci
npm run verify
```

`npm run verify` 会依次执行 ESLint 静态检查、类型检查、覆盖率测试、构建与分发校验（包括插件 bundle 静态检查、客户端模块契约执行检查、提示词哈希与 schema 导出校验）。当前发布版本在 14 个测试文件中通过 164 项测试；覆盖率统计全部 `src/**/*.ts`（仅排除声明式 `src/domain/contracts/**` 与 SDK barrel `src/index.ts`，包含 CLI、creative、evals、trusted-apply 与 dsh-plugin），门槛为行/语句/函数 85%、分支 75%；自动化测试使用 Mock 与 fake DSH host，不访问外部网络，也不调用真实模型。

CLI、SDK 与工具示例见 [examples/](examples/) 与 [adapters/example-host/](adapters/example-host/)。

## 安全边界与已知限制

- **模型调用边界**：插件默认只经 `ctx.llm` 使用 DSH 已配置并授权的模型路由，不另存凭据；独立外部提供方调用必须显式授权并提供凭据。离线 Mock 仍可用于演示。
- **只写运行目录**：创意提案与建议增量写入本地工作区运行目录，不修改正式计划；`trusted-apply` 与插件 bundle 隔离。
- **提示注入**：提示词把用户输入与模型输出视为不可信数据，并做严格 JSON/schema 校验，但不对任意提示注入作免疫保证。
- **密钥**：不会写入日志或产物；请勿把真实凭据放入简报、计划或审核标准。模式匹配扫描不能替代完整的 DLP 系统。
- **本地单机工具**：不是多租户服务，不提供人类身份认证、远程证明或独立安全审计；独立安全评审尚未进行。
- **AI 审核局限**：AI 审核是两位同源模型的文本评审，不是人类试玩、访谈或市场验证；自定义量表最多 8 条、等权 0–10 分求和，不支持权重或自动决策。
- **规划模式边界**：Mock 结果不能当作真实模型效果证据；`npm run eval` 的 A/B/C 当前只是共享同一 mock 素材池的流程/统计冒烟，mock 分数是确定性公式而非质量测量，任何数字都不可引用为效果结论；正式评测协议与真实模型质量评估未执行。
- **确认是工作流门禁而非身份认证**：CLI 的 `--confirm-by` / `confirm-context --by` 记录的是调用方自报的确认人；DSH 插件不提供确认上下文的工具动作，`trusted-apply` 只接受宿主注入的 `ApprovalAuthority` 且拒绝 `local-terminal-confirmation`。同权限脚本可以自行调用 CLI 或写运行目录，真正的强制人工批准必须由可信宿主实现审批权威，命令行文本本身不能证明操作者是人。

更多技术说明：[架构说明](docs/architecture.md)、[安全模型](docs/security.md)、[提示词说明](docs/prompts.md)、[安全政策](SECURITY.md)。

## 许可证

[MIT](LICENSE)
