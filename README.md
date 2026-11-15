# DDSoft Web

> DDSoft OA 办公系统 · 前端管理后台

DDSoft Web 是一套基于 **Vue 3 + Vite + TypeScript** 构建的企业级 OA（办公自动化）前端框架，
配套后端服务 **oajava**（Spring Boot 4.x + Flowable 流程引擎）。

本仓库仅包含前端部分；后端请参见同组织下的 `oajava` 仓库。

---

## ✨ 特性

- 前后端分离架构，基于 Vue 3 `<script setup>` + TypeScript 全量类型化
- 双 UI 组件库支持：Naive UI 与 Element Plus
- 基于 UnoCSS 的原子化样式与主题定制
- 内置 Pinia 状态管理、Vue Router（支持动态 / 静态路由）
- 工作流支持：集成 bpmn-js 流程设计器，对接 Flowable 引擎
- 富文本与文档：Tiptap / Umo Editor，支持 Word / Excel / PDF / PPT 导出
- 数据可视化：ECharts 图表
- 统一登录（SSO）支持，本地登录与 SSO 可切换（一次性票据交换，防登录 CSRF）
- 传输安全交由 TLS（HTTPS），WebSocket / SSE 实时通信（短时效连接票据）
- 多维表格：集成 Teable 在线数据库（服务端代理，API key 不下发前端）
- 完善的代码规范：ESLint + Stylelint + Prettier + simple-git-hooks

## 🧩 技术栈

| 分类 | 技术 |
| --- | --- |
| 框架 | Vue 3.5 |
| 构建 | Vite 7.3 |
| 语言 | TypeScript 5.9 |
| 状态管理 | Pinia 4 |
| 路由 | Vue Router 4.6 |
| UI 组件 | Naive UI 2.45 / Element Plus 2.14 |
| 样式 | UnoCSS 66 |
| 工作流 | bpmn-js 18 / Flowable |
| 富文本 | Tiptap 3 / Umo Editor 11 |
| 图表 | ECharts 6.1 |
| 多维表格 | Teable（服务端代理集成） |
| HTTP | Axios 1.21 |
| 包管理 | pnpm 10 |
| 质量 | ESLint 9 / Vitest 5 / Playwright 1.65 |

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
├── vite.config.mts    # Vite 配置（ESM）
└── package.json
```

## 🔧 环境要求

- Node.js **>= 20.19.0**
- pnpm **>= 10.5.0**
- 后端 `oajava` 已启动（默认 `http://localhost:8083`）

## 🚀 快速开始

```bash
# 1. 安装依赖（要求 pnpm >= 10.5.0）
pnpm install

# 2. 按需修改 .env（见下方「环境变量配置」）

# 3. 启动开发服务器（默认 http://localhost:9527）
pnpm dev

# 4. 构建生产包
pnpm build        # 生产环境
pnpm build:test   # 测试环境
pnpm build:dev    # 开发环境
```

## 🔧 环境变量配置

运行前请编辑仓库根目录的 `.env`（开发环境也可使用 `.env.development`）。常用配置项：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `VITE_SERVICE_BASE_URL` | 后端 `oajava` 服务地址 | `http://localhost:8083` |
| `VITE_APP_BASE_API` | 前端 API 前缀（经 Vite 代理转发到后端） | `/dev-api` |
| `VITE_SSO_URL` | SSO 统一登录中心地址 | `http://localhost:9000` |
| `VITE_SSO_API_BASE` | SSO 接口前缀（代理到 `VITE_SSO_URL`） | `/sso/api` |
| `VITE_SSO_AUTO_REDIRECT` | 登录页是否自动跳转 SSO（`N`=本地登录） | `N` |
| `VITE_APP_ID` | 应用标识（须唯一，区分接入应用） | `ddsoft-web` |
| `VITE_APP_TITLE` | 浏览器标题 | `DDSoft` |
| `VITE_APP_CLIENT_ID` | OAuth 客户端 ID（须与后端 `sys_client.client_id` 一致） | 见 `.env` |
| `VITE_APP_ENCRYPT` | 已退役：接口 RSA 加解密链路已移除，传输安全交由 TLS（HTTPS）。旧 `.env` 中此项可删除 | — |
| `VITE_AUTH_ROUTE_MODE` | 路由模式（`static`=静态 / `dynamic`=动态） | `static` |
| `VITE_HTTP_PROXY` | 是否启用 Vite 代理访问后端（`Y`/`N`） | `Y` |
| `VITE_WEBSOCKET_URL` | WebSocket 服务地址 | `http://localhost:8083` |
| `VITE_APP_WEBSOCKET` | 是否启用 `/dev-api` 的 WebSocket 代理 | `Y` |

> 改 `.env` 后需重启 `pnpm dev` 才能生效。
> 多后台（老系统 Jeespring / 新系统 RuoYi）通过 `VITE_BACKEND_*` 系列变量切换，一般无需改动。

## 🏃 启动与运行

### 开发模式

```bash
pnpm dev          # 等价于 vite --mode dev，访问 http://localhost:9527
```

- 开发环境默认使用 **静态路由**（`VITE_AUTH_ROUTE_MODE=static`），无需后端返回菜单即可本地调试页面。
- 所有 `/dev-api`、`/admin`、`/api`、`/oauth`、`/flowhost`、`/config`、`/resource`、
  `/sso` 请求由 Vite 代理转发到 `VITE_SERVICE_BASE_URL` / `VITE_SSO_URL`。

### 构建

```bash
pnpm build        # 生产环境（--mode prod）
pnpm build:dev    # 开发环境（--mode dev）
pnpm build:test   # 测试环境（--mode test）
```

产物输出到 `dist/` 目录，部署到任意静态服务器（Nginx / 对象存储 / 静态托管）即可。

### 预览构建产物

```bash
pnpm preview       # 本地预览 dist/ 构建结果
```

### 代码检查与测试

```bash
pnpm lint          # ESLint 自动修复
pnpm typecheck     # vue-tsc 类型检查
pnpm test          # Vitest 单元测试
pnpm test:e2e      # Playwright 端到端测试
```

## 🔗 连接后端

前端通过 `VITE_SERVICE_BASE_URL` 访问后端 `oajava`，开发环境下由 Vite 代理转发。
`VITE_APP_CLIENT_ID` 必须与后端 `sys_client` 表中的 `client_id` 保持一致，否则登录会失败。

后端 `oajava` 启动要点（独立仓库）：

- 依赖 JDK 25 与 Maven；主类 `org.flowengine.DromaraApplication`（模块 `ruoyi-admin`）。
- 默认端口 `8083`（与前端的 `VITE_SERVICE_BASE_URL` 对应）。
- 数据库为 PostgreSQL，需先导入 `oajava` 的初始化 SQL 并配置数据源。
- 如需 SSO，另启动统一登录中心（默认 `9000`）。

## 🛠 常见问题

1. **`pnpm dev` 启动白屏 / 接口 404**
   确认后端 `oajava` 已启动且端口与 `VITE_SERVICE_BASE_URL` 一致；
   确认 `VITE_HTTP_PROXY=Y` 已开启。

2. **登录失败 / 重定向异常**
   检查 `VITE_APP_CLIENT_ID` 是否与后端 `sys_client.client_id` 匹配；
   若不想走 SSO，将 `VITE_SSO_AUTO_REDIRECT` 设为 `N` 使用本地登录。

3. **`node_modules` 缺失或依赖异常**
   删除 `node_modules` 与 `pnpm-lock.yaml` 后重新 `pnpm install`。

4. **类型检查报 `createAxiosConfig` 未导出**
   确保依赖正常安装；该导出来自工作区子包 `@sa/axios`，依赖缺失时会报错。

5. **生产环境菜单为空**
   生产环境默认使用动态路由，需后端正常返回菜单数据；
   本地调试可暂时将 `VITE_AUTH_ROUTE_MODE` 设为 `static`。

## 📜 开源协议

本软件采用 **DDSoft 自定义开源许可协议**，由两份文件共同构成：

- **[`LICENSE`](./LICENSE)**（源代码许可）：约定源代码的复制、修改、再分发权利与授权分级。
- **[`EULA.md`](./EULA.md)**（软件许可及服务协议 / 用户协议）：最终用户**首次安装、部署或使用时须点击同意**的协议，
  约定使用授权、限制、备案、举报奖励、100% 维权、违约责任与争议管辖，是约束最终用户的主文件。
  （本软件**不做技术性使用限制**，合规依赖用户自觉与备案，并鼓励举报违规使用。）

简要授权范围：

- **个人用户**：可免费用于个人学习、研究与非营利用途。
- **商业用户（单位内部使用）**：乙方及其**关联主体合并系统用户数少于 300 人**时，可在本单位内部免费商用，
  但须在首次使用前主动将企业信息提交至 DDSoft 使用用户信息查询系统完成备案。
  （用户数按"集团合并计"：母公司、子公司、分公司、各部门等全部账号合并，不得拆分规避。）
- **需要单独授权**：二次分发 / 销售 / 对外服务（SaaS 等）/ 合并用户数 ≥ 300 人 / 衍生作品闭源，
  须事先取得 DDSoft 书面授权。

**衍生作品义务（传染性开源）：**

- 对本软件的任何修改、开发、二次开发产生的**衍生作品，必须开源**且以**相同许可条件**对外提供；
- 衍生作品须**完整提交给甲方（广东思软信息科技有限公司）**；
- **甲方（广东思软信息科技有限公司）为本软件著作权人**，并提交即授予甲方不可撤销的全权（可转授权 / 再许可）使用许可；
- 经甲方**书面同意**，特定衍生作品可免予开源，但提交与权利授予不豁免。

**使用前提与违约后果：**

- 乙方**须同意本协议（LICENSE + EULA）后方可下载、安装、部署、使用、修改本软件**；
  一旦下载 / 安装 / 使用 / 修改即视为同意，未同意而使用者视为侵权。
- 本软件**不做技术性使用限制**，合规依赖用户自觉与备案，并鼓励举报违规使用（查实有奖）。
- **100% 维权**：对发现的违约 / 侵权（含超额度、未开源 / 未提交衍生、转售、对外服务），甲方将 100% 依法维权。
- **损害赔偿**：就高取值且**最低人民币 30 万元**——含同类系统招标采购均价、授权费 5–10 倍
  （商业授权收费标准 **¥120 元 / 用户 / 年**）、甲方实际损失、乙方获利等；不足 30 万按 30 万计，超过按实际计。
- **维权费用**（诉讼费、律师费、公证费、保全费等）**全部由违约 / 侵权方承担**。
- 作者权利保护：商标 / 标识不予授予、版权声明不得移除、不得反向工程、不得宣称官方 / 合作伙伴、
  不得用于开发竞争产品、甲方保留审计核查权。
- 争议管辖：**甲方所在地有管辖权的人民法院**；授权 / 商务联系：**18826425029@qq.com**。

完整条款以 [`LICENSE`](./LICENSE) 与 [`EULA.md`](./EULA.md) 文件为准。

## 📮 联系与备案

- 项目地址：<https://github.com/llm52283/oa-pc>
- 企业备案系统：https://github.com/llm52283/oa-pc/issues（通过 Issue 提交备案信息）
- 问题反馈：<https://github.com/llm52283/oa-pc/issues>

---

> 本软件基于 RuoYi-Vue-Plus（MIT, © 2024 xlsea）与 Soybean Admin 构建，
> 其上游部分仍遵循上游 MIT 许可证，详见 [`LICENSE`](./LICENSE) 附录 A。
