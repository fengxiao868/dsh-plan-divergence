# 宿主适配示例（最小、无正式计划写入权限）

本示例展示宿主如何在不导入 `trusted-apply`、不获得正式计划写权限的前提下，用宿主无关 SDK 驱动 PlanDivergence：

1. 用结构化 brief 与当前计划文本创建**草稿**上下文；
2. 由宿主的人类界面/终端确认后（本示例用 `--confirm-by` 显式参数模拟人执行确认步骤），以离线 Mock 运行发散、评审与建议增量；
3. 输出候选标题、推荐与建议文件路径；不写任何目标计划。

## 运行

先构建（`npm run build`），然后：

```bash
# 仅创建草稿并打印给人确认的命令示例
node adapters/example-host/host.mjs "示例项目" examples/note-app/brief.md examples/note-app/plan.md example-host-draft --runs-root draft

# 模拟宿主/人类已确认后，使用 Mock 走完到建议增量（所有产物在 --runs-root 目录内）
node adapters/example-host/host.mjs "示例项目" examples/note-app/brief.md examples/note-app/plan.md demo-run --confirm-by "示例确认人" --runs-root draft/host-demo
```

`--confirm-by` 仅是示例参数，用于在无人交互的演示中代表“宿主已收集到人工确认”；生产宿主应自行实现真实身份/确认界面，并把确认人、渠道与声明写入运行记录。示例不导入 `trusted-apply`，不提供批准或计划应用操作。

## 代码入口

- `host.mjs`：约 100 行的最小参考实现（读取明确指定的两个文件，不递归扫描目录）。
- 类型化 API 见 `packages/sdk/README.md`；DSH 适配见 `src/dsh-plugin/index.ts`。

## 边界

- 示例只支持 Mock，不调用真实模型。
- 所有写操作限制在 `--runs-root` 内；目标计划文件不会被修改。
- 示例为 P1 宿主参考，不是独立验收；独立宿主集成、真实模型与正式评测仍需人工环境验证。
