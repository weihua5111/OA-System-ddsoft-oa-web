# 贡献指南

感谢你对 DDSoft Web 的关注！本文档说明如何参与本项目开发。

## 开发环境准备

- Node.js >= 20.19.0
- pnpm >= 10.5.0

```bash
git clone <仓库地址>
cd oa-web
pnpm install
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

项目使用 `simple-git-hooks` 在提交时自动执行：

- `pre-commit`：`pnpm typecheck && pnpm lint`
- `commit-msg`：通过 `sa git-commit-verify` 校验

请按约定式提交格式书写 commit message。

## 测试

- 单元测试：`pnpm test`
- E2E 测试：`pnpm test:e2e`
- 覆盖率：`pnpm test:coverage`

## 许可证

提交的代码将遵循项目 LICENSE 中定义的许可条款。
