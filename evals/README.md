# 评测文件说明

- `formal-tasks/`：12 个合成正式任务（FT-01…FT-12，四类各 3 个），`fixtureVersion: 1.1.0`，每项包含 briefing、plan、keyRisks 与 successCriteria；**仅用于评测工具链，不是真实生产项目**。
- `pilot-tasks/`：3 个与正式任务隔离的合成 pilot 任务（PT-01…PT-03）。
- `protocol/formal-protocol.v1.json`：正式 G4 协议**草案**（`approved: false`，未冻结）。
- `protocol/poc-protocol.v1.json`：G1P PoC 试点协议**草案**（3 任务 × 3 组 × 2 重复 = 18 运行，`approved: false`，不替代正式 G4）。
- `rubrics/human-usefulness.v1.json`：1–5 分人工有用性量表与操作规则。
- `protocol` 与任务数据均由 `scripts/generate-eval-tasks.mjs` / 人工维护；运行器、统计与门禁实现在 `src/evals/`（`runner.ts`、`analysis.ts`、`cli.ts`）。

运行输出（`eval` 默认 `evals/.runs/` 或指定 `--out`、CLI 分析报告）不提交到版本库。当前仅执行过离线 Mock 冒烟；真实 PoC/正式评测需要协议获人工批准并冻结、真实模型授权与费用、双人盲评与独立门禁签署，详见 `docs/evaluation.md`。
