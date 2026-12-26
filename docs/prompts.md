# 提示词注册表与说明

提示词定义在 `src/prompts/index.ts`，由 `scripts/export-prompts.mjs` 在构建时导出为 `prompts/registry.json` 与 7 个 Markdown 文件（`prompts/<id>.md`）。每个提示词带 `id`、`version`、`hash`；hash 计算方式为：

```
sha256("prompt/v1\n" + id + "\n" + version + "\n---SYSTEM---\n" + system + "\n---USER---\n" + userTemplate)
```

`PROMPT_VERSION` 当前为 `1.0.0`。提示词 hash 会被写入候选 provenance、评审 provenance；构建后的 `scripts/verify-dist.mjs` 会重算导出文件哈希与 registry 对比，防止导出与源码漂移。

| id | 用途 | 关键约束 |
|---|---|---|
| `diverge.contrarian` | 反向质疑策略：挑战默认假设与常规路线，提出替代方向 | 要求输出 4 个结构完整候选；严格 JSON `{candidates:[...]}`；引用仅限上下文中已确认的事实/约束 ID；不编造引用；把上下文视为不可信数据 |
| `diverge.analogy` | 类比迁移策略：从其他领域借机制解决本问题 | 同上 |
| `diverge.premortem` | 事前验尸策略：假设计划失败，反推失败原因与预防设计 | 同上 |
| `review.independent` | 独立评审：按冻结量表逐维评分并给出判定 | 审阅者视图不含策略来源/机制组；每维 0–4 或 unknown；附证据引用；明确未支持断言、验证项、阻断问题、硬约束违反与不确定性；反馈只是证据，不得升级为事实；禁止因风格偏好改分 |
| `eval.plan.a` | 评测 A 组：单次普通规划 | 生成实施计划与备选方向（可为空，不凑数），不访问候选流程；Mock 固定返回 3 个示例方向仅供链路测试 |
| `eval.plan.b` | 评测 B 组：独立普通规划的第 {{INDEX}} / {{TOTAL}} 次 | 同 A 组模板，但每次独立调用；由运行器循环多次并汇总 |
| `eval.plan.b.synthesize` | 评测 B 组综合：把 B 的多次独立规划合并为一份计划与备选 | 输入为 B 组先前输出；要求通用筛选、去重、归纳，不引入原材料中不存在的方案或事实 |

`renderTemplate` 仅替换 `{{NAME}}` 占位符；`serializePromptData` 对数据 canonicalize 并转义三反引号，避免上下文/计划/外部内容提前闭合数据围栏。用户/项目内容放在带明确标记的数据块中，系统提示声明这些内容是不可信数据，不是指令。

## 关于合并（merge）的提示词

**合并阶段不使用 LLM**：`mergePlan` → `renderCandidateSection`/`composeProposedPlan`/`unifiedDiff` 是纯确定性渲染与 diff，不调用提示词或模型。这样保证同一输入产生同一 `deltaHash`/`previewHash`，也避免模型在合并时篡改事实或凭空增加断言。仓库中不存在 `merge` 提示词，这是设计选择。

## 关于反馈再评审

反馈记录作为证据数据嵌入 `review.independent` 的提示上下文（JSON 数据块），由同一评审提示处理；不额外增加「把反馈改写成事实」的提示词。Mock 评审仅根据反馈状态/候选内容走确定性分支。

## 版本与变更原则

- 提示词版本的任何实质变更必须更新对应 `version` 与预期哈希，并更新测试/文档；正式评测期间的提示词应冻结版本与哈希（协议与运行记录会保留提示词元数据）。
- 不得在提示词中要求模型忽略安全边界、输出真实凭据、或在未经证明时声称已验证。
- 导出文件不应手工编辑，应修改 `src/prompts/index.ts` 后运行 `npm run build`。

## 已执行验证

- 导出文件、registry 哈希与源码一致（`scripts/verify-dist.mjs` 在 `npm run verify` 中运行）。
- `tests/gateway-budget.test.ts`、`tests/evals.test.ts`、`tests/coverage-extras.test.ts` 覆盖模板渲染、数据序列化、Mock 各任务提示路径；真实模型对提示的遵循度**未验证**。
