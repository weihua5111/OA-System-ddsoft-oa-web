# DDSoft Web

> DDSoft OA 办公系统 · 前端管理后台

DDSoft Web 是一套基于 **Vue 3 + Vite + TypeScript** 构建的企业级 OA（办公自动化）前端框架，
配套后端服务 **oajava**（Spring Boot 3.x + Flowable 流程引擎）。

本仓库仅包含前端部分；后端请参见同组织下的 `oajava` 仓库。

---

## ✨ 特性

- 前后端分离架构，基于 Vue 3 `<script setup>` + TypeScript 全量类型化
- 双 UI 组件库支持：Naive UI 与 Element Plus
- 基于 UnoCSS 的原子化样式与主题定制
- 内置 Pinia 状态管理、Vue Router（支持动态 / 静态路由）
- 工作流支持：集成 bpmn-js 流程设计器，对接 Flowable 引擎
- 富文本与文档：Tiptap / CKEditor，支持 Word / Excel / PDF / PPT 导出
- 数据可视化：ECharts 图表
- 统一登录（SSO）支持，本地登录与 SSO 可切换
- 接口 RSA 加解密、WebSocket 实时通信
- 完善的代码规范：ESLint + Stylelint + Prettier + simple-git-hooks

## 🧩 技术栈

| 分类 | 技术 |
| --- | --- |
| 框架 | Vue 3.5 |
| 构建 | Vite 4.5 |
| 语言 | TypeScript 5 |
| 状态管理 | Pinia 3 |
| 路由 | Vue Router 4 |
| UI 组件 | Naive UI 2.43 / Element Plus 2.7 |
| 样式 | UnoCSS 66 / Tailwind CSS 3 |
| 工作流 | bpmn-js / Flowable |
| 图表 | ECharts 6 |
| 包管理 | pnpm 10 |
| 质量 | ESLint / Vitest / Playwright |

## 📁 目录结构

```text
ddsoft-web/
├── packages/          # 工作区子包（axios / utils / hooks / color / materials / uno-preset / scripts）
├── src/               # 前端源码（页面、组件、store、路由、服务层）
├── build/             # 构建与代理配置
├── public/            # 静态资源
├── scripts/           # 构建辅助脚本
├── docs/              # 开发过程记录
├── doc/               # 技术手册
├── .env               # 运行环境变量（后端地址、应用标识等）
├── vite.config.ts     # Vite 配置
└── package.json
```

## 🔧 环境要求

- Node.js **>= 20.19.0**
- pnpm **>= 10.5.0**
- 后端 `oajava` 已启动（默认 `http://localhost:8083`）

## 🚀 快速开始

```bash
# 1. 安装依赖
pnpm install

# 2. 按需修改 .env
#    - VITE_SERVICE_BASE_URL  指向你的后端地址（默认 http://localhost:8083）
#    - VITE_SSO_URL           指向 SSO 统一登录中心（默认 http://localhost:9000）
#    - VITE_APP_ID / VITE_APP_TITLE  应用标识与浏览器标题

# 3. 启动开发服务器（默认 http://localhost:9527）
pnpm dev

# 4. 构建生产包
pnpm build        # 生产环境
pnpm build:test   # 测试环境
pnpm build:dev    # 开发环境
```

## 🔗 连接后端

前端通过 `VITE_SERVICE_BASE_URL` 访问后端 `oajava`，开发环境下由 Vite 代理转发
（`/dev-api`、`/admin`、`/api`、`/oauth`、`/flowhost`、`/config`、`/resource` 等前缀）。
`VITE_APP_CLIENT_ID` 必须与后端 `sys_client` 表中的 `client_id` 保持一致，否则登录会失败。

## 📜 开源协议

本软件采用 **DDSoft 自定义开源许可协议**（详见仓库根目录 [`LICENSE`](./LICENSE)）。

简要授权范围：

- **个人用户**：可免费用于个人学习、研究与非营利用途。
- **商业用户（单位内部使用）**：系统用户数少于 300 人时，可在本单位内部免费商用，
  但须在首次使用前主动将企业信息提交至 DDSoft 使用用户信息查询系统完成备案。
- **需要单独授权**：二次分发 / 销售 / 对外服务（SaaS 等）/ 系统用户数 ≥ 300 人，
  须事先取得 DDSoft 书面授权。

完整条款以 [`LICENSE`](./LICENSE) 文件为准。

## 📮 联系与备案

- 项目地址：<https://github.com/llm52283/oa-pc>
- 企业备案系统：<请填写备案系统地址>
- 问题反馈：<https://github.com/llm52283/oa-pc/issues>

---

> 本软件基于 RuoYi-Vue-Plus（MIT, © 2024 xlsea）与 Soybean Admin 构建，
> 其上游部分仍遵循上游 MIT 许可证，详见 [`LICENSE`](./LICENSE) 附录 A。
