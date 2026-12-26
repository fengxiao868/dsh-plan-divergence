# 独立可信应用边界（`dsh-plan-divergence/trusted-apply`）

该子路径实现与生成流程隔离的批准/应用边界：`src/trusted-apply/index.ts`、`cli.ts`，构建产物 `dist/trusted-apply/index.js`、`dist/trusted-apply/cli.js`。它**不会**被 SDK、编排流水线或 DSH 插件 bundle 导入；`scripts/build-plugin.mjs` 与 `scripts/verify-dist.mjs` 对此做静态断言。

## 边界

- 生成的 `plan.proposed.md`、`plan.diff`、`approval-request.json` 只是建议与待批准请求；核心引擎从不写目标计划。
- 应用需要宿主注入 `ApprovalAuthority`：
  - `requestApproval(request, delta)` → 批准决定（必须含 `assurance`，仅接受 `trusted-host-human` 或 `independent-os-identity`，以及 `approvedActor` 与 `authorizationEvidence`）；
  - `saveApproval(record)` / `getApproval(id)` / `markConsumed(id, info)` 的持久化由宿主负责。
- 仓库**不提供**默认生产权威；`MemoryApprovalStore` 仅供测试/示例使用。`plan-divergence-apply apply` 必须通过 `--authority-module <file>` 提供经人工审查的模块（导出 `createApprovalAuthority({ trustedRoot, root })`）。
- `local-terminal-confirmation` 被拒绝为自动应用保证级别；没有可信权威或可靠写入隔离时，只能由人手动合并建议计划。

## 流程要点

1. 校验 run bundle 的 schema、哈希链、Diff、目标标识与允许根。
2. 校验目标计划是普通文件、无链接且当前哈希等于冻结 `planHash`（否则 `TARGET_CHANGED`）。
3. 请求并校验批准决定；保存 `ApprovalRecord`（默认 15 分钟有效，一次性）；重读校验。
4. 获取运行锁，复核批准记录、bundle、目标、preview 与只追加语义。
5. 校验备份，原子写入并校验结果哈希，然后 `markConsumed`；任何一步失败（包括消费失败或未消费）都会恢复备份且不消费批准。

## 只读检查

```bash
node dist/trusted-apply/cli.js inspect --run <runDir> --root <allowedRoot>
```

输出 `ok`、`problems`、批准请求摘要、增量区块与完整 Diff；不请求批准、不写文件。

## 未提供/未验证

- 无生产级权威参考实现、签名/远程锚定、真实 OS 身份集成与多进程/断电故障注入验证。
- 独立安全评审尚未进行；详见 [`docs/security.md`](../../docs/security.md)。
