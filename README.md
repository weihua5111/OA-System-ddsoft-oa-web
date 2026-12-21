# DDSoft-OA-Web

> DDSoft综合OA办公系统 · 前端

**许可**：本项目采用《思软开放许可协议 1.0》（`SPDX-License-Identifier: LicenseRef-SiRuan-Open-1.0`）授权。其授权范围以 **MIT 许可证为蓝本**，附加一项「技术支持」入口保留条件，整合为一份综合许可 —— 可自由使用、修改、分发与商业利用，**唯一条件是保留界面上的「技术支持」入口及其说明对话框**。全文见 [LICENSE](LICENSE)，英文参考译本见 [LICENSE.en.md](LICENSE.en.md)。

> **「技术支持」入口不可移除（如需移除须另行取得书面授权并支付授权费用）**：登录页面页脚、登录后首页右上角用户头像下拉菜单，两处都必须可见、可点击；点击后弹出的说明框内须包含著作权人、本许可说明与源码仓库地址（https://gitcode.com/chen-weihua/oa-web）。任一入口缺失、被隐藏、被置空、链接被改写的，视为未取得授权，不构成合法使用。

DDSoft Web 是一套基于 **Vue 3 + Vite + TypeScript** 构建的企业级 OA办公自动化的前端项目，配套后端服务 `oa-service`（Spring Boot 4.x + Flowable 流程引擎，独立仓库）。

功能结构：即时通讯、流程审批、0代码设计平台、通知公告、信息管理、文件管理、人事管理、文库管理、ERM伙伴关系管理、报表管理、项目管理、任务管理、OKR管理、考试系统、指标系统、CRM客户管理、CRM客户中台、智能办公workAI、办平服务平台、移动办公、桌面客户端等综合OA办公系统专业级功能

本仓库仅包含前端部分。同级还有两个**内嵌编辑器**静态站，由本仓通过同源 iframe 挂载（见「Office 文档预览与在线编辑」）：

- `oa-office` —— Quire / Ledger / Lectern（文档、表格、演示）三应用，含表单填写
- `mini-office` —— 轻量办公套件(后续会下线)

**在线试用**：[http://oa.weiteam.cn:9527](http://oa.weiteam.cn:9527/)—— 浏览器直接打开即可体验完整 OA（工作台、日程、即时通讯、流程审批、文件管理、文库、考试等），无需安装。桌面端绿色版可直接下载：`ddsoft-oa-desktop` 仓库的 `dist/DDSOFT办公.exe`。

---

## 项目导航

DDSOFT 办公是一套企业级「OA + 工作流 + 业务中台」产品族，由下面五个仓库组成，代码在 GitCode、GitHub、Gitee 三处同步托管，本仓库是其中之一。

| 仓库                     | 定位                                                                                | 技术栈                                                             | 代码托管                                                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ddsoft-oa-web**（本仓库） | OA 前端管理后台：工作台、日程、即时通讯、流程审批、文件管理、文库、考试等                                            | Vue 3 + Vite + TypeScript + Naive UI                            | [GitHub](https://github.com/weihua5111/OA-System-ddsoft-oa-web) · [GitCode](https://gitcode.com/chen-weihua/oa-web) · [Gitee](https://gitee.com/6436456/ddsoft-oa-web)                |
| **ddsoft-oa-service**  | OA 后端服务：综合 OA + 工作流 + 业务中台，DDD / Clean / Hexagonal 分层                             | JDK 25 + Spring Boot 4.1 + Flowable 8 + MyBatis-Plus + Sa-Token | [GitHub](https://github.com/weihua5111/OA-System-ddsoft-oa-service) · [GitCode](https://gitcode.com/chen-weihua/oa-service) · [Gitee](https://gitee.com/6436456/ddsoft-oa-service)    |
| **ddsoft-oa-electron** | Electron 桌面客户端：多标签浏览器外壳、免登录内嵌后台、消息中心、系统设置                                         | Electron 45 + Vue 3 + TypeScript + Vite 8                       | [GitHub](https://github.com/llm52283/ddsoft-oa-electron) · [GitCode](https://gitcode.com/chen-weihua/oa-electron) |
| **ddsoft-oa-office**   | 同源内嵌 Office 编辑器静态站：Quire 文字 / Ledger 表格 / Lectern 演示，直接读写 `.docx / .xlsx / .pptx` | 纯静态站点 + iframe（源自 VibeOffice，Apache-2.0）                        | [GitHub](https://github.com/llm52283/ddsoft-oa-office) · [GitCode](https://gitcode.com/chen-weihua/oa-office) · [Gitee](https://gitee.com/6436456/ddsoft-oa-office)       |
| **ddsoft-oa-desktop**  | Tauri 2 桌面客户端：浏览器式多标签、页签右键菜单、主页下拉、托盘常驻、开机自启                                       | Tauri 2 + Rust + WebView2                                       | [GitHub](https://github.com/weihua5111/OA-System-ddsoft-oa-desktop) · [GitCode](https://gitcode.com/chen-weihua/oa-desktop)    |

各仓库的调用关系：

```text
ddsoft-oa-web（前端后台）── iframe ──▶ ddsoft-oa-office / mini-office（文档预览与在线编辑）
   │
   └── REST + WebSocket ──▶ ddsoft-oa-service（Spring Boot + Flowable + PostgreSQL）

ddsoft-oa-desktop / ddsoft-oa-electron（桌面外壳）── 加载 ──▶ ddsoft-oa-web 页面
```

> 以上仓库在 GitHub、GitCode、Gitee 上有对应镜像（Gitee 暂未覆盖 ddsoft-oa-electron / ddsoft-oa-desktop）；

### 工作台与入口

**企业工作台**：待办 / 已办 / 抄送 / 消息四项统计，日程与待办列表、通知公告、系统应用、常用入口一屏排开。

![企业工作台](public/demo/1.png)

**应用市场**：全部应用按行政管理 / 业务管理 / 人事管理 / 财务管理等分组，共 24 个应用入口。

![应用市场](public/demo/4.png)

**WorkAi 智能体**：对话式智能办公入口，支持定时任务、智能审核、自动执行任务、总结与汇报、整理数据。

![WorkAi 智能体](public/demo/3.png)

**政务办事大厅模板**：一网通办门户样式，含办件统计与高频事项入口，可作对外服务门户模板。

![政务办事大厅模板](public/demo/14.png)

### 流程与审批

**业务流程（在线办事）**：流程卡片列表，可查看流程图或直接在线办理。

![业务流程](public/demo/2.png)

**流程审批**：待我办理 / 我已办理 / 我的申请 / 抄送我的 / 全部，支持加签、委托、收回、催办。

![流程审批](public/demo/9.png)

**流程节点配置**：意见框、样式、可见性、限时与超时提醒逐项配置。

![流程节点配置](public/demo/11.png)

**流程图编辑器**：开始事件 → 申请 → 部门审核 → 分管领导 → 总经理 → 人事归档 → 结束，支持导入 / 导出 XML。

![流程图编辑器](public/demo/12.png)

**审批业务报表**：发起量、办结量、办结率、平均办结时长、超时率、当前积压，含流程 / 部门维度 Top10 与办结时长分布。

![审批业务报表](public/demo/10.png)

### 协同与文档

**文件管理**：文件夹树、文件列表、下载 / 分享 / 回收站与完整性检查。

![文件管理](public/demo/5.png)

**文库系统**：业务资料、规章制度、行政办公、合同模板、职场办公分类，支持文档与思维导图在线预览。

![文库系统](public/demo/7.png)

**ERM 伙伴管理**：伙伴总数、待审核准入、资质临期预警、年度合作额、角色结构与分级分布。

![ERM 伙伴管理](public/demo/6.png)

### 专业应用

**OKR 目标管理**：五维健康雷达（达成率 / 进度率 / 健康率 / 打卡率 / 无阻塞率）与跨周期趋势。

![OKR 目标管理](public/demo/15.png)

**指标监测**：平台指标总数、接入率、关键指标趋势、主题场景与运营监控。

![指标监测](public/demo/16.png)

**信息平台**：通知公告、内部新闻、公司新闻、人事信息与工单管理聚合首页。

![信息平台](public/demo/17.png)

**考试管理**：考试全生命周期（题库 → 组卷 → 考试 → 阅卷 → 成绩 → 证书）工作台。

![考试管理](public/demo/18.png)

### 桌面客户端内效果

**企业工作台（客户端内）**：顶部为客户端自绘的工具栏与标签条，图中展开的是页签右键菜单。

![企业工作台（客户端内）](public/demo/workbench.png)

**日程管理（客户端内）**：月视图日历，个人日程 / 流程实例 / 节假日分别用绿 / 黄 / 红标出；图中展开的是主页 `⌂` 下拉的「后退 / 前进 / 刷新 / 清理全部缓存」。

![日程管理（客户端内）](public/demo/calendar.png)

**即时通讯（客户端内）**：消息 / 通讯录 / 待办 / 工作台四个分区，右侧为成员资料卡、工作动态与本月任务类别占比。

![即时通讯（客户端内）](public/demo/im.png)

---

## 目录

- [项目定位](#项目定位)
- [许可与使用规范](#许可与使用规范)
- [快速开始](#快速开始)
- [架构与目录](#架构与目录)
- [配置说明](#配置说明)
- [构建与部署](#构建与部署)
- [质量门禁](#质量门禁)
- [Office 文档预览与在线编辑](#office-文档预览与在线编辑)
- [连接后端](#连接后端)
- [常见问题](#常见问题)
- [贡献](#贡献)
- [安全披露](#安全披露)
- [相关文档](#相关文档)

---

## 项目定位

### 模块一览

业务模块按 `src/views` 的目录组织，下表是当前实际在跑的模块（括号内为 `src/views` 下的目录）：

| 板块    | 模块                                                                                                                                                                                                                                                                                                                                                                                      |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 办公与协同 | 工作流 `_business/workflow`（流程定义、步骤配置 13 Tab、待办已办、我的申请、流程详情）、表单设计器 `formDesign` `super-form`、表单市场/模板 `_business/form-market` `form-template`、文件管理 `_business/filemanager` `file-library` `file`、知识库 `_business/wiki` `help-docs`、协同任务 `collab-task`、任务 `workbuddy`、日程会议 `_business/calendar` `meeting` `rili-calendar`、通知公告 `_business/notice` `notification`、通讯录 `_business/address-book` |
| 人事与考勤 | 人事管理 `hr` `_business/personnelManagement`、考勤 `_business/attendance`、招聘 `_business/recruit`                                                                                                                                                                                                                                                                                              |
| 业务中台  | CRM `crm`（扁平版）/ `crms`（完整版：客户·线索·商机·订单·财务·工单·营销）、合同 `_business/contract`、项目 `_business/project`、伙伴关系 `partner`、商品与价格 `_business/product` `price`、服务大厅 `_business/service-center` `service-items` `service`、预约 `_business/reservation`、采购门户 `_business/customer-portal` `portal`                                                                                                         |
| 组织与目标 | OKR `okr`、指标在线监测 `indicator`、考试 `exam`、社区 `_business/community`                                                                                                                                                                                                                                                                                                                         |
| 内容与设计 | Studio 综合设计工具 `studio`、设计编辑器 `design` `design-entry` `design-template`、AI 设计项目 `ai-project`、信息文章平台 `info`、CMS 内容 `_business/community` 等                                                                                                                                                                                                                                                |
| 平台能力  | 应用管理 `_business/app-admin`、可视化配置 `avue-config`（含 `avue-config-list` / `avue-config-preview`）、多维表格 `_business/teable`、IM `_business/im`、企业微信 `wecom`、数据库管理 `_business/database`、监控中心 `_business/monitor`、主题与外观 `_business/theme`、图标 `_business/icon` `icon-generator`、系统与工具 `_business/system-design` `tool` `tools`                                                                     |

模块路由与页面清单以仓库内两处为准：`src/router/elegant/routes.ts`（elegant-router 生成）与 `src/router/routes/index.ts`（手工登记与覆盖）。

### 特性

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

### 技术栈

| 分类    | 技术                                              |
| ----- | ----------------------------------------------- |
| 框架    | Vue 3.5                                         |
| 构建    | Vite 7.3                                        |
| 语言    | TypeScript 5.9                                  |
| 状态管理  | Pinia 4                                         |
| 路由    | Vue Router 4.6                                  |
| UI 组件 | Naive UI 2.45 / Element Plus 2.14               |
| 样式    | UnoCSS 66                                       |
| 工作流   | bpmn-js 18 / Flowable                           |
| 富文本   | Tiptap 3 / Umo Editor 11                        |
| 图表    | ECharts 6.1                                     |
| 多维表格  | Teable（服务端代理集成）                                 |
| 表单    | FormCreate 3 / Avue 3.9 / 自研表单设计器               |
| 文件预览  | @file-viewer/vue3 3.3 / OnlyOffice / kkfileview |
| 设计画布  | fabric 6 / simple-mind-map 0.14 / rbush 4       |
| HTTP  | Axios 1.21                                      |
| 包管理   | pnpm 10                                         |
| 质量    | ESLint 9 / Vitest 5 / Playwright 1.65           |

---

## 许可与使用规范

本项目采用**《思软开放许可协议 1.0》**（`SPDX-License-Identifier: LicenseRef-SiRuan-Open-1.0`）：**授权范围以 MIT 许可证为蓝本，附加界面标识保留条件，整合为一份综合许可**。就使用、复制、修改、合并、发布、分发、再许可与商业利用这些行为而言，均被允许，无需付费、无需登记、无需另行取得书面许可。

<font color="#c00000"><strong>但「移除界面标识」不属于上述行为，不在免费范围内——确需移除的，须依第 2.6 条另行取得书面授权并支付授权费用（一般纳税人 2,400 元／被授权主体／年，小规模纳税人 1,900 元／被授权主体／年）。</strong></font>

正文见 [`LICENSE`](./LICENSE)，英文参考译本见 [`LICENSE.en.md`](./LICENSE.en.md)。

> **口径提醒**：本协议整体**不是 MIT 许可证**，不得标注为 MIT / MIT License 或任何 OSI 认证许可。SPDX 只能写 `LicenseRef-SiRuan-Open-1.0`。仅上游组件（RuoYi-Vue-Plus、Soybean Admin 等）仍依原始 MIT 许可。

### 唯一条件：「技术支持」入口必须保留

1. **位置一：登录页面**。页脚区域的「技术支持」文字入口，须可见、可点击。
2. **位置二：登录后首页**。顶部导航右侧用户头像下拉菜单内的「技术支持」菜单项，须可见、可点击。
3. **弹框**。点击上述任一入口，须弹出说明对话框，框内至少包含著作权人、本许可说明与源码仓库地址（https://gitcode.com/chen-weihua/oa-web）。

<font color="#c00000"><strong>不得删除、隐藏、置空、改写链接。</strong></font> 以下行为均属不合规：

- 删除代码、注释掉模板、条件编译排除、移除词条；
- 用 CSS 隐藏、移出可视区域、缩小到看不清、设成透明或与背景同色；
- 把配置项置空、关掉展示开关，让入口不渲染或弹框不弹；
- 改文案、换图标、换弹框内容；
- 改写、跳转、截断或替换入口链接与弹框里的仓库地址；
- 构建脚本、反向代理、注入脚本在运行时剔除或覆盖；
- 反编译、重打包后抹掉该标识。

**若你所获得的分发版本本就没有该入口，或入口不能正常显示与点击，请主动按官方规范补齐**，或从官方仓库重新获取合规版本。任何形式的不显示，都不构成合法使用。

<font color="#c00000"><strong>确需移除该标识的，须事先取得著作权人书面授权</strong></font>（第 2.6 条）。取得授权后即可在授权范围内移除，第 2 条不再适用；<font color="#c00000"><strong>未取得授权即移除、隐藏或改写的，本协议授予的全部权利自动终止，相关使用属未经许可使用</strong></font>（第 4.1 条）。

<font color="#c00000"><strong>移除授权标准价（每个被授权主体每年）：一般纳税人 2,400 元，小规模纳税人 1,900 元。</strong></font> 一个独立法人或其他组织计一个主体，其分公司视为同一主体；母公司、子公司、兄弟公司及其他关联法人分别计费。纳税人类别以签约时有效的税务登记身份为准。授权期限两年及以上可享优惠，具体以授权书为准。申请与咨询：`czyweihua@vip.qq.com`。

### 授权范围

- **商业使用**：允许。
- **修改与二次开发**：允许，且不要求公开你的修改。
- **分发与闭源再分发**：允许。
- **对外提供服务**：允许。

### 文件索引

| 文件 | 内容 |
| --- | --- |
| [`LICENSE`](./LICENSE) | 许可正文（中文，为准） |
| [`LICENSE.en.md`](./LICENSE.en.md) | 英文参考译本 |
| [`NOTICE`](./NOTICE) | 第三方组件声明 |
| [`TRADEMARK.md`](./TRADEMARK.md) | 名称与标识使用说明（标识定义与保留条件见 `LICENSE` §1.2 / §2） |
| [`THIRD_PARTY_LICENSES.md`](./THIRD_PARTY_LICENSES.md) | 第三方组件许可清单 |
| [`CLA.md`](./CLA.md) | 贡献者许可协议 |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | 贡献流程与提交规范 |
| [`SECURITY.md`](./SECURITY.md) | 漏洞披露渠道与威胁模型 |
| [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) | 社区行为准则 |
| [`COMMERCIAL.md`](./COMMERCIAL.md) | 商业授权；3.x 终端许可已废止（内部归档，不随仓库发布） |

> 本软件基于 RuoYi-Vue-Plus（MIT, © 2024 xlsea）与 Soybean Admin 构建，其上游部分仍遵循上游 MIT 许可证；第三方组件按其各自原始许可处理，不受本协议约束（见 [`NOTICE`](./NOTICE)）。

---

## 快速开始

### 环境要求

- Node.js **&gt;= 20.19.0**
- pnpm **&gt;= 10.5.0**
- 后端 `oa-service` 已启动（默认 `http://localhost:8083`）

### 安装与启动

```bash
# 1. 安装依赖（要求 pnpm >= 10.5.0）
pnpm install

# 2. 生成 .env（本仓库不入库 .env，缺了 `pnpm dev` / `pnpm build` 会在配置加载阶段直接报错）
cp .env.example .env                  # Windows: copy .env.example .env
cp .env.prod.example .env.prod        # 仅 pnpm build 需要；随后按需改后端地址（见「配置说明」）

# 3. 启动开发服务器（默认 http://localhost:9527）
pnpm dev

# 4. 构建生产包
pnpm build          # 生产环境（prod，含命名导出与 blank 布局两道前置校验）
pnpm build:test     # 测试环境
pnpm build:dev      # 开发环境
```

`pnpm dev` 实际走 `scripts/dev-run.mjs`：先跑 `ensure-port-free` 腾出 9527，再起 Vite，避免重启后 `EADDRINUSE`。不想让它动端口就用 `pnpm dev:prod` / `pnpm dev:test` 直接调 `vite`。

开发模式默认使用**静态路由**（`VITE_AUTH_ROUTE_MODE=static`），无需后端返回菜单即可本地调试页面。  
所有 `/dev-api`、`/admin`、`/api`、`/oauth`、`/flowhost`、`/config`、`/resource`、`/sso` 请求由 Vite 代理转发到 `VITE_SERVICE_BASE_URL` / `VITE_SSO_URL`。

### 依赖服务（按需启动，缺了对应功能会降级或报错）

| 服务                        | 默认地址                              | 影响的功能                             |
| ------------------------- | --------------------------------- | --------------------------------- |
| 后端 `oa-service`           | `http://localhost:8083`           | 一切接口                              |
| SSO 统一登录中心                | `http://localhost:9000`           | 走 SSO 时；本地登录可不开                   |
| oa-office（`start.cmd`）    | `http://127.0.0.1:8760`           | 文档编辑 / 表单填写（Vite 代理 `/oa-office`） |
| mini-office               | `http://127.0.0.1:1420`           | 轻量办公套件（Vite 代理 `/mini-office`）    |
| OnlyOffice DocumentServer | `http://localhost:8078`           | 引擎裁决为 `onlyoffice` 时              |
| kkfileview                | `http://localhost:8012`           | 预览兜底（非 Office 格式）                 |
| Teable（前端 / API）          | `http://localhost:3000` / `:3001` | 多维表格                              |

两个内嵌站的开发地址可用 `OA_OFFICE_DEV_URL` / `MINI_OFFICE_DEV_URL` 环境变量覆盖，  
这两个变量读的是**进程环境**（不是 `.env` 里的 `VITE_*`），所以启动时要写在命令前。

---

## 架构与目录

```
ddsoft-web/
├── packages/          # 工作区子包（axios / utils / hooks / color / materials / uno-preset / scripts）
├── src/               # 前端源码（views 业务模块、components、store、router、service 服务层）
├── build/             # 构建与代理配置
├── public/            # 静态资源
├── scripts/           # 构建与质量门禁脚本（含 sync-oa-office.mjs / sync-mini-office.mjs）
├── deploy/            # 部署模板（nginx default.conf.template 等）
├── tests/             # Vitest 单测（*_business 同行）与 Playwright E2E（tests/e2e）
├── docs/              # 开发过程记录与模块方案（本地工作目录，未随仓库发布）
├── doc/               # 技术手册（本地工作目录，未随仓库发布）
├── .env               # 运行环境变量（不入库，clone 后由 .env.example / .env.prod.example 复制）
├── vite.config.mts    # Vite 配置（ESM）
└── package.json
```

`src/views` 的目录约定：`_business/<module>` 放业务模块页面，`_builtin` / `_common` 放框架自带页，  
其余顶层目录（`studio`、`okr`、`hr`、`crm`、`partner`、`indicator`、`exam`、`info`、`design`…）是独立大模块。

---

## 配置说明

运行前请编辑仓库根目录的 `.env`（开发环境也可使用 `.env.development`）。常用配置项：

| 变量                                                                      | 说明                                                       | 默认值                                        |
| ----------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------ |
| `VITE_SERVICE_BASE_URL`                                                 | 后端 `oa-service` 服务地址                                     | `http://localhost:8083`                    |
| `VITE_APP_BASE_API`                                                     | 前端 API 前缀（经 Vite 代理转发到后端）                                | `/dev-api`                                 |
| `VITE_SSO_URL`                                                          | SSO 统一登录中心地址                                             | `http://localhost:9000`                    |
| `VITE_SSO_API_BASE`                                                     | SSO 接口前缀（代理到 `VITE_SSO_URL`）                             | `/sso/api`                                 |
| `VITE_SSO_AUTO_REDIRECT`                                                | 登录页是否自动跳转 SSO（`N`=本地登录）                                  | `N`                                        |
| `VITE_APP_ID`                                                           | 应用标识（须唯一，区分接入应用）                                         | `ddsoft-web`                               |
| `VITE_APP_TITLE`                                                        | 浏览器标题                                                    | `DDSoft`                                   |
| `VITE_APP_CLIENT_ID`                                                    | OAuth 客户端 ID（须与后端 `sys_client.client_id` 一致）             | 见 `.env`                                   |
| `VITE_APP_ENCRYPT`                                                      | 已退役：接口 RSA 加解密链路已移除，传输安全交由 TLS（HTTPS）。旧 `.env` 中此项可删除    | —                                          |
| `VITE_AUTH_ROUTE_MODE`                                                  | 路由模式（`static`=静态 / `dynamic`=动态）                         | `static`                                   |
| `VITE_HTTP_PROXY`                                                       | 是否启用 Vite 代理访问后端（`Y`/`N`）                                | `Y`                                        |
| `VITE_WEBSOCKET_URL`                                                    | WebSocket 服务地址                                           | `http://localhost:8083`                    |
| `VITE_APP_WEBSOCKET`                                                    | 是否启用 `/dev-api` 的 WebSocket 代理                           | `Y`                                        |
| `VITE_SSO_ALLOWED_REDIRECT_ORIGINS`                                     | SSO 回跳白名单（防开放重定向）；空 = 只允许本站                              | 空                                          |
| `VITE_SSO_LEGACY_URL_TOKEN`                                             | 是否接受旧版 URL 携带 token（**默认关闭**，安全审计要求）                     | `N`                                        |
| `VITE_CSP_CONNECT_EXTRA` / `VITE_CSP_FRAME_EXTRA` / `VITE_CSP_WS_EXTRA` | CSP 额外放行的连接 / iframe / WebSocket 来源（内嵌编辑站就靠 `frame-src`） | 空                                          |
| `VITE_CSP_UNSAFE_EVAL`                                                  | 是否放行 `unsafe-eval`（默认关；设计器等需要时单独评估）                      | 空                                          |
| `VITE_FILE_VIEWER_ENABLED`                                              | 是否启用文件预览/在线编辑入口                                          | `Y`                                        |
| `VITE_FILE_PREVIEW_MAX_MB`                                              | 预览文件大小上限（与后端 `kkfileview.preview.max-file-size` 对齐）      | `50`                                       |
| `VITE_KKFILEVIEW_SERVER_URL`                                            | kkfileview 服务地址（预览兜底）                                    | `http://localhost:8012`                    |
| `VITE_ONLYOFFICE_URL` / `VITE_ONLYOFFICE_SDK_PATH`                      | OnlyOffice 服务地址与 SDK 路径                                  | `http://localhost:8078` / `/onlyofficeds/` |
| `VITE_TEABLE_URL` / `VITE_TEABLE_API_URL`                               | Teable 前端与 API 地址                                        | `http://localhost:3000` / `:3001`          |
| `VITE_TEABLE_SYNC_ENABLED` / `VITE_TEABLE_SYNC_INTERVAL`                | 多维表格同步开关与间隔（毫秒）                                          | `true` / `300000`                          |
| `VITE_COLLAB_TASK_DEMO`                                                 | 协同任务模块是否用演示数据                                            | `N`                                        |

> 改 `.env` 后需重启 `pnpm dev` 才能生效。  
> 多后台（老系统 Jeespring / 新系统 RuoYi）通过 `VITE_BACKEND_*` 系列变量切换，一般无需改动。  
> 生产环境变量在 `.env.prod`（模板 `.env.prod.example`）里。**`.env` 本身不入库**，`pnpm check:secrets` 会拦。

---

## 构建与部署

```bash
pnpm build              # 生产环境（--mode prod），先跑 check-named-exports + check-blank-layout，产物 dist/
pnpm build:dev          # 开发环境（--mode dev）
pnpm build:test         # 测试环境（--mode test）

pnpm build:with-oa      # 主应用 + 把 ../oa-office/public 并进 dist/oa-office/
pnpm build:with-mini    # 主应用 + 把 mini-office 产物并进 dist/mini-office/
pnpm sync:oa-office     # 只做 oa-office 合并（可单独重跑）
pnpm build:release      # 发布组合：build → sync-mini-office

pnpm preview            # 本地预览 dist/ 构建结果
```

- 产物输出到 `dist/`，部署到任意静态服务器（Nginx / 对象存储 / 静态托管）即可。
- **`build:release` 不含 oa-office 合并**：发布若走它，需额外跑 `pnpm sync:oa-office`，否则线上 `/oa-office/` 整段 404。
- `sync-oa-office.mjs` 会在复制前强校验 `quire/index.html`、`ledger/index.html`、`lectern/index.html`、  
  `common/oa-bridge.js` 四个文件，缺一即失败退出（避免「能打开但保存下载到本地」的半截状态）。
- 部署入口随仓库分发：`Dockerfile`（源码构建）、`Dockerfile.prebuilt`（装载已构建的 `dist`）、`docker-compose.yml`、  
  `deploy/entrypoint.sh`、`deploy/templates/*.conf.template`，网关安全响应头见 `deploy/nginx/security-headers.conf`。

---

## 质量门禁

```bash
pnpm lint          # ESLint 自动修复
pnpm typecheck     # vue-tsc 类型检查（`typecheck:full` 走基线门禁）
pnpm test          # Vitest 单元测试
pnpm test:e2e      # Playwright 端到端测试（test:e2e:studio 只跑 Studio 相关用例）
```

提交走两道钩子（`simple-git-hooks`）：`commit-msg` 校验提交信息（`pnpm commit:zh` 出中文格式），  
`pre-commit` 跑 `scripts/lint-staged.sh`——只对暂存区源码做增量 lint，外加 blank 布局登记、密钥扫描、  
SFC 语法、按钮权限四道门禁。另有一条 `check:studio-docs` 会在 studio 变更后执行，但其台账用例已因  
`docs/` 移出版本库而处于 `describe.skip`（见 `src/views/studio/core/docCodeSync.spec.ts`），当前不产生拦截。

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

## 连接后端

前端通过 `VITE_SERVICE_BASE_URL` 访问后端 `oa-service`，开发环境下由 Vite 代理转发。  
`VITE_APP_CLIENT_ID` 必须与后端 `sys_client` 表中的 `client_id` 保持一致，否则登录会失败。

后端 `oa-service` 启动要点（独立仓库）：

- 依赖 JDK 25 与 Maven；主类 `org.flowengine.DromaraApplication`（模块 `flowengine-server`）。
- 默认端口 `8083`（与前端的 `VITE_SERVICE_BASE_URL` 对应）。
- 数据库为 PostgreSQL，需先导入初始化 SQL 并配置数据源。
- 如需 SSO，另启动统一登录中心（默认 `9000`）。

---

## 常见问题

1. **`pnpm dev` 启动白屏 / 接口 404**  
    确认后端 `oa-service` 已启动且端口与 `VITE_SERVICE_BASE_URL` 一致；  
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
    前者多是 oa-office 静态服务器没起（`start.cmd`，8760）或 Vite 代理目标不对；  
    后者是**生产产物没同步**——`dist/oa-office/` 缺 `common/oa-bridge.js` 时编辑器会退化成纯本地文件模式，  
    重跑 `pnpm sync:oa-office`（它会校验四个必需文件）。
7. **`vue-tsc` 内存不足 / 卡死**  
    用 `pnpm typecheck`（脚本已带 `--max-old-space-size=24576`），别直接调 `vue-tsc`；  
    存量类型错误用 `pnpm typecheck:full` 看基线增量，而不是要求一次性清零。

---

## 贡献

贡献流程与开发环境约定见 [`CONTRIBUTING.md`](./CONTRIBUTING.md)。

问题与功能建议请通过 GitHub Issues 提交：[https://github.com/weihua5111/OA-System-ddsoft-oa-web/issues](https://github.com/weihua5111/OA-System-ddsoft-oa-web/issues)

---

## 安全披露

请勿通过公开 Issue 报告安全漏洞。私有披露渠道与项目威胁模型见 [`SECURITY.md`](./SECURITY.md)。

> 纯前端产物的任何内容都可被访问者读取。前端校验只是交互约束，不是安全边界；  
> 身份、租户、权限必须以服务端验签后的 token 为唯一依据，密钥一律不得进入 `VITE_*` 变量。

---

## 相关文档

- 容器化部署：`Dockerfile`、`Dockerfile.prebuilt`、`docker-compose.yml`、`deploy/`
- 贡献流程：[`CONTRIBUTING.md`](./CONTRIBUTING.md)、[`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- 第三方许可清单：[`THIRD_PARTY_LICENSES.md`](./THIRD_PARTY_LICENSES.md)
- 商业授权：[`COMMERCIAL.md`](./COMMERCIAL.md)（3.x 终端许可已废止，内部归档）
- E2E 测试说明：[`tests/e2e/README.md`](./tests/e2e/README.md)
- 文件预览组件：`src/components/file-viewer/README.md`
- 许可与授权：`LICENSE`、`LICENSE.en.md`、`NOTICE`、`TRADEMARK.md`、`CLA.md`

---

## 交流群

QQ 群扫码加入。**每人最多加 2 个群，多加会被移出**，请按需选择；二维码如遇过期，在 Issue 里提醒一声即可更新。

| 群                                          | 加入                                                                    | 群                                    | 加入                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------- |
| **用户交流群**<br>使用答疑、需求建议、经验分享                | <img src="public/qr/group-user.jpg" alt="用户交流群" width="200" />        | **产品功能发布群**<br>新版本与功能上线通知            | <img src="public/qr/group-release.jpg" alt="产品功能发布群" width="200" />  |
| **体验频道功能预览群**<br>抢先体验未发布功能                 | <img src="public/qr/group-preview.jpg" alt="体验频道功能预览群" width="200" /> | **前端开发群**<br>Vue / 前端实现交流            | <img src="public/qr/group-frontend.jpg" alt="前端开发群" width="200" />   |
| **后端开发群**<br>Spring Boot / Flowable / 部署交流 | <img src="public/qr/group-backend.jpg" alt="后端开发群" width="200" />     | **桌面客户端开发群**<br>Tauri / Electron 客户端 | <img src="public/qr/group-desktop.jpg" alt="桌面客户端开发群" width="200" /> |
| **测试频道交流群**<br>缺陷反馈、测试版本                   | <img src="public/qr/group-testing.jpg" alt="测试频道交流群" width="200" />   |                                      |                                                                      |

## 请作者喝茶

如果这套系统帮你省了时间，可以扫码请作者喝杯茶，金额随意，纯属心意，赞助自愿原则。

| 微信支付                                                             | 支付宝                                                             |
| ---------------------------------------------------------------- | --------------------------------------------------------------- |
| <img src="public/qr/tip-wechat.png" alt="微信支付赞赏码" width="240" /> | <img src="public/qr/tip-alipay.png" alt="支付宝赞赏码" width="240" /> |

本页面所有解释权归作者所有


