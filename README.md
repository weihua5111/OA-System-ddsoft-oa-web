# DDSoft Web

> DDSoft OA 办公系统 · 前端管理后台

DDSoft Web 是一套基于 **Vue 3 + Vite + TypeScript** 构建的企业级 OA（办公自动化）前端，
配套后端服务 **oajava**（Spring Boot 4.x + Flowable 流程引擎；本地目录 `D:\dev\oa-service`）。

本仓库仅包含前端部分；后端请参见同目录/同组织下的 `oa-service`（构建名 `oajava`）。

同级还有两个**内嵌编辑器**静态站，由本仓通过同源 iframe 挂载（见「Office 文档预览与在线编辑」）：

- `D:\dev\oa-office` —— oa-office（Quire / Ledger / Lectern 三应用，含表单填写）
- `D:\dev\mini-office` —— mini-office（轻量办公套件）

## 写在前面

AI 时代写代码的门槛被拉到前所未有的低度。人人都能通过 AI 生成各种系统，市场不缺 OA；但如果 OA **不是自己的**、**自己没有代码**，数据不安全、功能没法扩展、定制受限、开发受限，这同样不能被接受。同类型的系统不需要那么多人重复生成、浪费 tokens，需要有人懂需求、理解业务，有产品打磨、架构沉淀与系统工程经验，先做出一个成熟的系统，再把代码开放出来。作者在此行业 15 年，自费 token、用爱发电，依据最佳实践与多年产品经理、项目经理、销售总监的经验，输出一套综合办公系统并开放代码，邀请有兴趣的同仁一起添砖加瓦，最终做一个普惠行业的企业级办公系统。

**现在招募**：合同模块、会议模块、知识管理模块的产品经理，一起添砖加瓦。

## 关于作者

陈伟华在 OA 行业从业 **15 年**，积累了一线产品设计 > 市场业务 > 产品开发 > 项目实施 > 上线运维的全过程经验，服务过上千个客户的各类系统项目；参与多个超大型综合 OA 产品（门户、流程、文件、信息、项目、会议、公文、人事、CRM、IM、应用管理、移动办公等）的产品规划设计、研发、交付与运维管理。

## 理念：技术平权，功能平权

- 个人用户、中小企业（**合并用户数少于 1000 人，即不超过 999 人的单位**）全部免费（可商用），源码可见，并提供免费技术支持与安全支持。
- 不设社区版、不设商业版，所有用户功能一模一样，不因是否付费而在功能上区别对待（部分单独定制开发的功能除外）。
- 不靠阉割功能搞增值、不搞差异化收费；所有用户均享有完整功能与技术支持、安全维护服务。

## 使用须知

1. **请勿移除**登录页与系统首页底部的「技术支持」标识、弹框与其内链接（确需移除的，须先取得书面授权；否则构成违约并丧失使用许可）。
2. **企业商用请先登记**：单位商用上线可访问前，请提前发邮件至 `18826425029@qq.com`，提供单位名称、使用用户数、联系人、联系手机，即可免费商用，不产生任何费用；未登记的单位无权使用本项目及其所有相关附属品。

## 授权说明（使用本产品前您同意）

- **达到或超过 1000 人**（合并用户数 1000 人及以上）：须另行取得书面授权，按商业授权价目执行（见 `COMMERCIAL.md`）。
- **分发与对外服务**（二次开发销售 / 对外分发 / 对外服务 / SaaS）：一律禁止；确需开展的须事先取得书面授权。
- **二次开发或衍生品**：衍生成果的**著作财产权归广东思软信息科技有限公司**，乙方仅保留本单位内部实施许可，并须在投入使用后 30 日内提交源代码（详见 `LICENSE` 第 5 条）。
- **不移除**登录页与系统首页底部的「技术支持」标识、弹框与其内链接（确需移除的，须先取得书面授权；否则构成违约并丧失使用许可）。

## 作者靠什么生活

- OA 系统源码可见、内部使用免费，不对功能做任何形式的收费。
- 收入来自打赏、捐赠、代运维、培训、线下服务、OEM 服务；部署、培训、上门定制等为服务本身付费，不需要以上服务的不用付费。
- **OEM 服务**：咨询 / 技术服务 / 运维单位可低成本 OEM 专属版本对外服务。
- 您也可以成为**认证服务工程师**，为本项目用户提供线下或一对一服务。
- 觉得有用，就拿去用；遇到问题，提 Issue；有余力，贡献代码。一个人走得快，一群人走得远。

---

## 📦 模块一览

业务模块按 `src/views` 的目录组织，下表是当前实际在跑的模块（括号内为 `src/views` 下的目录）：

| 板块 | 模块 |
| --- | --- |
| 办公与协同 | 工作流 `_business/workflow`（流程定义、步骤配置 13 Tab、待办已办、我的申请、流程详情）、表单设计器 `formDesign` `super-form`、表单市场/模板 `_business/form-market` `form-template`、文件管理 `_business/filemanager` `file-library` `file`、知识库 `_business/wiki` `help-docs`、协同任务 `collab-task`、任务 `workbuddy`、日程会议 `_business/calendar` `meeting` `rili-calendar`、通知公告 `_business/notice` `notification`、通讯录 `_business/address-book` |
| 人事与考勤 | 人事管理 `hr` `_business/personnelManagement`、考勤 `_business/attendance`、招聘 `_business/recruit` |
| 业务中台 | CRM `crm`（扁平版）/ `crms`（完整版：客户·线索·商机·订单·财务·工单·营销）、合同 `_business/contract`、项目 `_business/project`、伙伴关系 `partner`、商品与价格 `_business/product` `price`、服务大厅 `_business/service-center` `service-items` `service`、预约 `_business/reservation`、采购门户 `_business/customer-portal` `portal` |
| 组织与目标 | OKR `okr`、指标在线监测 `indicator`、考试 `exam`、社区 `_business/community` |
| 内容与设计 | Studio 综合设计工具 `studio`、设计编辑器 `design` `design-entry` `design-template`、AI 设计项目 `ai-project`、信息文章平台 `info`、CMS 内容 `_business/community` 等 |
| 平台能力 | 应用管理 `_business/app-admin`、可视化配置 `avue-config`（含 `avue-config-list` / `avue-config-preview`）、多维表格 `_business/teable`、IM `_business/im`、企业微信 `wecom`、数据库管理 `_business/database`、监控中心 `_business/monitor`、主题与外观 `_business/theme`、图标 `_business/icon` `icon-generator`、系统与工具 `_business/system-design` `tool` `tools` |

模块路由与页面清单见 [docs/20261104-全项目路由总览.md](docs/20261104-全项目路由总览.md)

## ✨ 特性

- 前后端分离架构，基于 Vue 3 `<script setup>` + TypeScript 全量类型化
- 双 UI 组件库支持：Naive UI 与 Element Plus（表单设计器走 Element Plus）
- 基于 UnoCSS 的原子化样式与主题定制
- 内置 Pinia 状态管理、Vue Router（支持动态 / 静态路由）
- 工作流支持：集成 bpmn-js 流程设计器，对接 Flowable 引擎；表单设计器 + 物理业务表 + 步骤级字段权限
- 富文本与文档：Tiptap / Umo Editor，支持 Word / Excel / PDF / PPT 导出
- 文件预览与在线编辑：后端统一裁决引擎（oa-office / mini-office / OnlyOffice），另有 kkfileview 兜底预览
- 数据可视化：ECharts 图表
- 统一登录（SSO）支持，本地登录与 SSO 可切换（一次性票据交换，防登录 CSRF）
- 传输安全交由 TLS（HTTPS），WebSocket / SSE 实时通信（短时效连接票据）
- 多维表格：集成 Teable 在线数据库（服务端代理，API key 不下发前端）
- 设计工具：Studio 综合设计工具（画布 / 组件 / 属性检查器 / 预览），含性能预算门禁
- 完善的代码规范：ESLint + Stylelint + Prettier + simple-git-hooks，另有 20+ 条构建/质量门禁脚本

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
| 表单 | FormCreate 3 / Avue 3.9 / 自研表单设计器 |
| 文件预览 | @file-viewer/vue3 3.3 / OnlyOffice / kkfileview |
| 设计画布 | fabric 6 / simple-mind-map 0.14 / rbush 4 |
| HTTP | Axios 1.21 |
| 包管理 | pnpm 10 |
| 质量 | ESLint 9 / Vitest 5 / Playwright 1.65 |

## 📁 目录结构

```text
ddsoft-web/
├── packages/          # 工作区子包（axios / utils / hooks / color / materials / uno-preset / scripts）
├── src/               # 前端源码（views 业务模块、components、store、router、service 服务层）
├── build/             # 构建与代理配置
├── public/            # 静态资源
├── scripts/           # 构建与质量门禁脚本（含 sync-oa-office.mjs / sync-mini-office.mjs）
├── deploy/            # 部署模板（nginx default.conf.template 等）
├── tests/             # Vitest 单测（*_business 同行）与 Playwright E2E（tests/e2e）
├── docs/              # 开发过程记录与模块方案（几百篇，见 docs/README.md 索引）
├── doc/               # 技术手册（API 对接映射等少量长期文档）
├── .env               # 运行环境变量（后端地址、应用标识等）
├── vite.config.mts    # Vite 配置（ESM）
└── package.json
```

`src/views` 的目录约定：`_business/<module>` 放业务模块页面，`_builtin` / `_common` 放框架自带页，
其余顶层目录（`studio`、`okr`、`hr`、`crm`、`partner`、`indicator`、`exam`、`info`、`design`…）是独立大模块。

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
pnpm build          # 生产环境（prod，含命名导出与 blank 布局两道前置校验）
pnpm build:test     # 测试环境
pnpm build:dev      # 开发环境
```

`pnpm dev` 实际走 `scripts/dev-run.mjs`：先跑 `ensure-port-free` 腾出 9527，再起 Vite，避免重启后
`EADDRINUSE`。不想让它动端口就用 `pnpm dev:prod` / `pnpm dev:test` 直接调 `vite`。

### 依赖服务（按需启动，缺了对应功能会降级或报错）

| 服务 | 默认地址 | 影响的功能 |
| --- | --- | --- |
| 后端 `oajava`（`D:\dev\oa-service`） | `http://localhost:8083` | 一切接口 |
| SSO 统一登录中心 | `http://localhost:9000` | 走 SSO 时；本地登录可不开 |
| oa-office（`D:\dev\oa-office`，`start.cmd`） | `http://127.0.0.1:8760` | 文档编辑 / 表单填写（Vite 代理 `/oa-office`） |
| mini-office（`D:\dev\mini-office`） | `http://127.0.0.1:1420` | 轻量办公套件（Vite 代理 `/mini-office`） |
| OnlyOffice DocumentServer | `http://localhost:8078` | 引擎裁决为 `onlyoffice` 时 |
| kkfileview | `http://localhost:8012` | 预览兜底（非 Office 格式） |
| Teable（前端 / API） | `http://localhost:3000` / `:3001` | 多维表格 |

两个内嵌站的开发地址可用 `OA_OFFICE_DEV_URL` / `MINI_OFFICE_DEV_URL` 环境变量覆盖，
这两个变量读的是**进程环境**（不是 `.env` 里的 `VITE_*`），所以启动时要写在命令前。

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
| `VITE_SSO_ALLOWED_REDIRECT_ORIGINS` | SSO 回跳白名单（防开放重定向）；空 = 只允许本站 | 空 |
| `VITE_SSO_LEGACY_URL_TOKEN` | 是否接受旧版 URL 携带 token（**默认关闭**，安全审计要求） | `N` |
| `VITE_CSP_CONNECT_EXTRA` / `VITE_CSP_FRAME_EXTRA` / `VITE_CSP_WS_EXTRA` | CSP 额外放行的连接 / iframe / WebSocket 来源（内嵌编辑站就靠 `frame-src`） | 空 |
| `VITE_CSP_UNSAFE_EVAL` | 是否放行 `unsafe-eval`（默认关；设计器等需要时单独评估） | 空 |
| `VITE_FILE_VIEWER_ENABLED` | 是否启用文件预览/在线编辑入口 | `Y` |
| `VITE_FILE_PREVIEW_MAX_MB` | 预览文件大小上限（与后端 `kkfileview.preview.max-file-size` 对齐） | `50` |
| `VITE_KKFILEVIEW_SERVER_URL` | kkfileview 服务地址（预览兜底） | `http://localhost:8012` |
| `VITE_ONLYOFFICE_URL` / `VITE_ONLYOFFICE_SDK_PATH` | OnlyOffice 服务地址与 SDK 路径 | `http://localhost:8078` / `/onlyofficeds/` |
| `VITE_TEABLE_URL` / `VITE_TEABLE_API_URL` | Teable 前端与 API 地址 | `http://localhost:3000` / `:3001` |
| `VITE_TEABLE_SYNC_ENABLED` / `VITE_TEABLE_SYNC_INTERVAL` | 多维表格同步开关与间隔（毫秒） | `true` / `300000` |
| `VITE_COLLAB_TASK_DEMO` | 协同任务模块是否用演示数据 | `N` |

> 改 `.env` 后需重启 `pnpm dev` 才能生效。
> 多后台（老系统 Jeespring / 新系统 RuoYi）通过 `VITE_BACKEND_*` 系列变量切换，一般无需改动。
> 生产环境变量在 `.env.prod`（模板 `.env.prod.example`）里。**`.env` 本身不入库**，`pnpm check:secrets` 会拦。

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
pnpm build              # 生产环境（--mode prod），先跑 check-named-exports + check-blank-layout，产物 dist/
pnpm build:dev          # 开发环境（--mode dev）
pnpm build:test         # 测试环境（--mode test）

pnpm build:with-oa      # 主应用 + 把 ../oa-office/public 并进 dist/oa-office/
pnpm build:with-mini    # 主应用 + 把 mini-office 产物并进 dist/mini-office/
pnpm sync:oa-office     # 只做 oa-office 合并（可单独重跑）
pnpm build:preview      # 轻量预览产物（vite.config.preview.mts，供 /studio/preview/ 等轻量入口）
pnpm build:release      # 发布组合：build → sync-mini-office → build:preview → sync-preview-dist
```

- 产物输出到 `dist/`，部署到任意静态服务器（Nginx / 对象存储 / 静态托管）即可。
- **`build:release` 不含 oa-office 合并**：发布若走它，需额外跑 `pnpm sync:oa-office`，否则线上 `/oa-office/` 整段 404。
- `sync-oa-office.mjs` 会在复制前强校验 `quire/index.html`、`ledger/index.html`、`lectern/index.html`、
  `common/oa-bridge.js` 四个文件，缺一即失败退出（避免「能打开但保存下载到本地」的半截状态）。
- 部署模板与 Docker 说明见 [docs/20261025-Docker打包部署指南.md](docs/20261025-Docker打包部署指南.md)、
  [docs/20261029-Docker部署-零基础手把手教程.md](docs/20261029-Docker部署-零基础手把手教程.md)。

## 📄 Office 文档预览与在线编辑

打开/新建 Office 文件时，**引擎由后端裁决，前端只问不猜**：

1. 先调 `GET /fe/file/office/route`（`fileId` / `type` / `mode`），拿 `{ engine, url, configuredEngine }`；
2. `engine` 可能是 `oa-office` / `mini-office` / `onlyoffice`；后端配的引擎起不来时会回退，
   此时 `configuredEngine !== engine`，前端据此提示「实际用了备选引擎」；
3. 非 Office 格式或引擎都不可用时，走 kkfileview 预览兜底。

三处消费者（都基于 `src/components/file-viewer/OaOfficePreview.vue`，文档见 `src/components/file-viewer/README.md`）：

| 场景 | 位置 | 说明 |
| --- | --- | --- |
| 文档编辑主区页 | 路由 `/file-editor/:fileId`（`builtin.ts`，`keepAlive`） | 文件管家/文件库点开文档；oa-office 嵌入态无本地草稿恢复，切页签不销毁 iframe |
| 流程表单填写 | `views/_business/workflow/.../FormBody.vue`（表单 `type=7`） | 可编辑步骤 `fill`（按步骤字段权限放开），已办/挂起 `view` |
| 帮助文档详情 | `views/help-docs/components/DocDetail.vue` | 详情区内嵌只读预览，`oa-office → onlyoffice → 占位卡` 级联 |

开发态两个内嵌站由 Vite 代理：`/oa-office → OA_OFFICE_DEV_URL`（缺省 `127.0.0.1:8760`，rewrite 换成 `/public`）、
`/mini-office → MINI_OFFICE_DEV_URL`（缺省 `127.0.0.1:1420`）。
生产态由 nginx 同子路径 `location /oa-office/`（`root` + `try_files $uri $uri/index.html =404`，**刻意不回落主应用**）承载，
模板在 `deploy/templates/default.conf.template`。oa-office 侧的接入细节（交递、字段权限、表单契约）见
`D:\dev\oa-office\docs\oa-form.md` 与 `docs/oa-office 启动与认证说明.md`。

### 预览构建产物

```bash
pnpm preview       # 本地预览 dist/ 构建结果
```

### 代码检查与测试

```bash
pnpm lint          # ESLint 自动修复
pnpm typecheck     # vue-tsc 类型检查（`typecheck:full` 走基线门禁）
pnpm test          # Vitest 单元测试
pnpm test:e2e      # Playwright 端到端测试（test:e2e:studio 只跑 Studio 相关用例）
```

提交走两道钩子（`simple-git-hooks`）：`commit-msg` 校验提交信息（`pnpm commit:zh` 出中文格式），
`pre-commit` 跑 `scripts/lint-staged.sh`——只对暂存区源码做增量 lint，外加 blank 布局登记、密钥扫描、
SFC 语法、按钮权限四道门禁（改了 `docs/Studio/*` 或 studio 源码还会跑 `check:studio-docs`）。

常用门禁（CI/发布前建议全跑一遍）：

```bash
pnpm check:secrets        # 全量密钥扫描（--all）
pnpm check:sinks          # 危险 sink 扫描（v-html / innerHTML 等）
pnpm check:named-exports  # 命名导出校验（build 已内置）
pnpm check:blank-layout   # layout.blank 路由登记
pnpm check:import-case    # 导入大小写一致性（Linux 上才炸的坑）
pnpm check:sfc-syntax     # SFC 模板语法（--fix 之后才能查真话）
pnpm check:ai-gate        # AI 改动闸门（check:ai-gate:cached 走缓存）
pnpm check:perms-sync     # 按钮权限码与后端 SQL 一致性（需 ../oa-service/db）
pnpm check:type-baseline  # 类型错误基线（避免存量债掩盖新增）
pnpm check:chunk-cycles   # 分包循环依赖
pnpm check:docker-deploy  # 部署模板与 Docker 一致性
pnpm bench:studio         # Studio 性能预算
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

6. **打开文档白屏 / 保存后文件下载到本地**
   前者多是 oa-office 静态服务器没起（`D:\dev\oa-office` 下 `start.cmd`，8760）或 Vite 代理目标不对；
   后者是**生产产物没同步**——`dist/oa-office/` 缺 `common/oa-bridge.js` 时编辑器会退化成纯本地文件模式，
   重跑 `pnpm sync:oa-office`（它会校验四个必需文件）。

7. **`vue-tsc` 内存不足 / 卡死**
   用 `pnpm typecheck`（脚本已带 `--max-old-space-size=24576`），别直接调 `vue-tsc`；
   存量类型错误用 `pnpm typecheck:full` 看基线增量，而不是要求一次性清零。

## 📜 许可协议（License）

本项目采用 **DDSoft 源码可见许可协议 2.2**（`SPDX-License-Identifier: LicenseRef-DDSoft-2.2`），**并非开源许可证**（Source-Available），由两份文件共同构成：

- **[`LICENSE`](./LICENSE)**（源代码许可 2.2）：约定复制、修改、内部实施、衍生成果归属与授权分级。
- **[`EULA.md`](./EULA.md)**（软件许可及服务协议 3.2）：最终用户**安装、部署、使用即视为同意**（点击/使用即同意 + 按需补签），是约束最终用户的主文件。

简要授权范围：

- **个人用户**：可免费用于个人学习、研究与非营利用途。
- **商业用户（单位内部使用）**：乙方及其**关联主体合并系统用户数少于 1000 人（即不超过 999 人）**时，可在**本单位内部免费商用**；用户数按"集团合并计"——母公司、子公司、分公司、各部门全部账号（含启用、停用、离职、注销）合并计算，**不得拆分主体、一人多号或拆分部署规避**。
- **达到或超过 1000 人**：须另行取得书面授权，按 `COMMERCIAL.md` 价目执行。
- **禁止分发与对外服务**：不得向任何单位分发、不得向第三方提供访问或账号，不得作为对外服务（SaaS / 云平台 / API / 托管 / OEM / 白标）提供。
- **衍生成果**：二次开发产生的衍生成果，其**著作财产权归广东思软信息科技有限公司**，乙方仅保留内部实施许可，并须在投入使用后 30 日内提交源代码（`LICENSE` 第 5 条）。
- **品牌标识**：登录页底部的「技术支持」标识、其弹框与链接、`DDSoft` 商标与标识，不得删除、隐藏、遮挡或改写；移除须取得书面授权（`LICENSE` 第 9.9 条）。
- **第三方组件**：完全按其各自原始许可协议处理，不受本协议关于用户数、内部使用、禁止分发、衍生成果权属与品牌标识的限制（见 `NOTICE`）。

**使用前提与违约后果：**

- 乙方**须同意本协议（LICENSE + EULA）后方可下载、安装、部署、使用、修改本软件**；
  一旦下载 / 安装 / 使用 / 修改即视为同意，未同意而使用者视为侵权。
- 本软件**不做技术性使用限制**，合规依赖用户自觉与备案，并鼓励举报违规使用（查实有奖）。
- **100% 维权**：对发现的违约 / 侵权（含超额度、未提交衍生成果、转售、对外服务），甲方将 100% 依法维权。
- **损害赔偿**：就高取值且**最低人民币 30 万元**——含同类系统招标采购均价、授权费 5–10 倍
  （商业授权参考价 **¥120 元 / 用户 / 年**）、甲方实际损失、乙方获利等；不足 30 万按 30 万计，超过按实际计。
- **维权费用**（诉讼费、律师费、公证费、保全费等）**全部由违约 / 侵权方承担**。
- 作者权利保护：商标 / 标识不予授予、版权声明不得移除、不得反向工程、不得宣称官方 / 合作伙伴、
  不得用于开发竞争产品、甲方保留审计核查权。
- 争议管辖：**甲方所在地有管辖权的人民法院**；授权 / 商务联系：**18826425029@qq.com**。

完整条款以 [`LICENSE`](./LICENSE) 与 [`EULA.md`](./EULA.md) 文件为准。

## 📮 联系与备案

- 项目地址：<https://github.com/llm52283/oa-web>
- 企业备案系统：<http://www.weiteam.cn:8086>（首次使用前自助录入单位信息）
- 问题反馈：<https://github.com/llm52283/oa-web/issues>

---

> 本软件基于 RuoYi-Vue-Plus（MIT, © 2024 xlsea）与 Soybean Admin 构建，
> 其上游部分仍遵循上游 MIT 许可证，详见 [`LICENSE`](./LICENSE) 附录 A。

---
