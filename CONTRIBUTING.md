# 贡献指南

感谢你对 DDSoft Web 的关注！本文档说明如何参与本项目开发。

## 开发环境准备

- Node.js >= 20.19.0
- pnpm >= 10.5.0

```bash
git clone <仓库地址>
cd oa-web
pnpm install

# .env 不入库（内含部署地址），必须先从模板生成，否则 pnpm dev 会在 Vite 配置加载阶段直接报错
cp .env.example .env                  # Windows: copy .env.example .env
cp .env.prod.example .env.prod        # 仅 pnpm build / build:release 需要

pnpm dev
```

## 代码规范

- 遵循 ESLint + Prettier + Stylelint 配置，提交前会自动校验
- 使用 TypeScript 严格类型，避免 `any`
- Vue 组件统一使用 `<script setup>` 语法
- 样式优先使用 UnoCSS 原子类，复杂样式用 scoped CSS
- CSS 动画只作用于 `transform` 和 `opacity`，禁止 `transition: all`
- 所有交互元素需提供可访问性支持（`aria-label`、`alt` 等）

## 提交规范

项目使用 `simple-git-hooks` 在提交时自动执行（钩子定义见 `package.json` 的 `simple-git-hooks` 字段）：

- `pre-commit`：`bash scripts/lint-staged.sh`，依次执行
  1. 路由登记门禁（`check-blank-layout.mjs`）
  2. 暂存文件 `eslint --fix`（只校验增量，不跑全量存量债）
  3. SFC 语法门禁（`check-sfc-syntax.mjs`）
  4. 按钮权限门禁（`check-perms-sync.mjs --staged`）
  5. **密钥扫描**（`check-secrets.mjs --staged`，命中硬编码私钥/口令即阻断）
- `commit-msg`：通过 `sa git-commit-verify` 校验

请按约定式提交格式书写 commit message。

提交前建议自查：

```bash
node scripts/check-secrets.mjs --staged   # 密钥扫描（仅暂存区）
pnpm check:secrets                        # 全量扫描（开源前验收用）
```

## 测试

- 单元测试：`pnpm test`
- E2E 测试：`pnpm test:e2e`
- 覆盖率：`pnpm test:coverage`

## 许可证

本项目采用**《思软开放许可协议 1.0》**（`SPDX-License-Identifier: LicenseRef-SiRuan-Open-1.0`）：授权范围以 MIT 许可证为蓝本，附加一项界面标识保留条件。

- 协议全文：[`LICENSE`](./LICENSE)（英文参考译本 [`LICENSE.en.md`](./LICENSE.en.md)）
- 标识位置与口径：[`LICENSE`](./LICENSE) §1.2「界面标识」定义 + §2 保留条件
- 名称与商标口径：[`TRADEMARK.md`](./TRADEMARK.md)

## 贡献者许可协议（CLA）

提交贡献即视为接受 [`CLA.md`](./CLA.md)：贡献者将贡献的著作财产权转让给著作权人（广东思软信息科技有限公司），著作权人可按包括本协议在内的任何许可方式发布。签署方式见 CLA 第六节。

**提交前请注意**：请勿移除或改造登录页页脚与头像下拉菜单中的「技术支持」入口及其说明对话框。这既是许可条件，也是合并验收项；相关改动会被直接拒绝。
