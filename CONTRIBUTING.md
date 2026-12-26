# 贡献指南

欢迎提交问题、改进与文档修正。请保持项目的几个基本边界：事实冻结、发散与评审分离、只输出建议、**不自动修改正式计划、不代用户做确认或批准**。

## 开发环境

- Node.js `>= 22`，使用 `package-lock.json`
- DeepSeek Harness `^0.3.0-rc.5`（用于在本地加载插件）

```bash
npm ci
npm run verify
```

提交前请确保 `npm run verify` 通过（类型检查 + 覆盖率测试 + 构建 + 分发与插件 bundle 静态校验）。

## 代码约定

- `src/`：TypeScript 源码；DSH 插件入口在 `src/dsh-plugin/`，客户端面板在 `src/dsh-plugin/client.js`。
- `tests/`：Vitest 测试；默认离线，测试中不得访问外部网络或调用真实模型。
- 模型输出必须经过严格 JSON/schema 校验，无法验证就失败关闭或标记不完整，不要猜测补齐。
- 默认保持 Mock；真实模型调用必须显式授权，凭据只从环境变量读取，不写入日志、产物或测试夹具。
- `src/trusted-apply` 不得被 SDK、流水线或 DSH 插件 bundle 导入。
- 新增或修改用户可见文案时，请同步更新 `locale/zh.json` 与 `locale/en.json`，并更新 `CHANGELOG.md`。

## 报告安全问题

请不要在公开 issue 中粘贴真实凭据、利用载荷或用户的计划全文；报告方式与边界见 [SECURITY.md](SECURITY.md)。

## 许可证

贡献即表示同意以 [MIT](LICENSE) 许可证发布你的贡献。
