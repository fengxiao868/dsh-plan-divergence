# 提示词导出目录

本目录由 `scripts/export-prompts.mjs` 生成：

- `registry.json`：7 个提示词的 id、version、description 与 `hash`；
- `diverge.contrarian.md`、`diverge.analogy.md`、`diverge.premortem.md`：三种独立发散策略；
- `review.independent.md`：冻结量表独立评审；
- `eval.plan.a.md`、`eval.plan.b.md`、`eval.plan.b.synthesize.md`：评测 A/B 组与 B 组综合。

**没有 LLM 合并提示词**：`merge` 阶段使用确定性渲染器（`src/domain/merge/renderer.ts`）与统一 diff，不调用模型。请勿手工编辑本目录文件；修改 `src/prompts/index.ts` 后运行 `npm run build`，`scripts/verify-dist.mjs` 会校验导出哈希与源码一致。
