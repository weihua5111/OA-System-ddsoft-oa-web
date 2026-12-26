# UI Schema 契约前端对照表（W0-09 E-CONTRACT / E-PARITY）

数据来源：后端仓库 `ddsoft-oa-service/spec/ui/*.json`（共 32 份，只读引用，未修改后端契约与 spec）。
前端仓库：`ddsoft-oa-web`。结构化逐条数据见同目录 `ui-schema-parity.json`；5 个切片的基线见 `slice-parity-baseline.json`。

## 结论（前端真实等价页解析后）

- 契约总数：32
- 后端原始声明的 `fallback.component` 在前端真实存在：1 / 32（仅 `collab-task-workbench`）
- 后端原始声明的 `fallback.classicRoute` 在前端真实路由表存在：6 / 32
- 前端解析后的降级目标（经典页路由 + 页面组件均真实存在且通过导航守卫）：**30 / 32**
- 无经典降级路径（`fallbackStatus = missing`，需人工补）：**2 / 32**：`d3-desktop-sync`、`d3-form-perm`

> 初始基线（直接照抄后端声明）：组件存在 1/32、经典路由存在 6/32；逐条核对前端真实路由表与 `src/views` 文件后，30 条改写为前端真实等价经典页，2 条明确标记缺失，不伪造路径。

## 覆盖与降级口径

- 前端渲染器：`src/views/_business/ai/ui-schema/UiSchemaRenderer.vue`；契约运行时：`src/views/_business/ai/ui-schema/runtime.ts`；宿主：`UiSchemaHost.vue`。
- 渲染前校验：组件类型白名单 + 属性白名单（仅渲染器实际消费字段）+ 禁止字段（`on*`、`v-*`、`href/src/style/class/formaction/html/innerHTML/srcDoc/srcdoc/iframe` 等）+ 递归扫描嵌套字符串（`<script`、`javascript:`、`vbscript:`、`data:text/html`、`http(s)://`、协议相对 `//`、`onerror=` 等）。任一失败、视图缺失、未发布或无权限，一律降级到 fallback，不渲染未知组件/HTML/脚本/外链。
- 降级解析规则：`fallbackClassicRoute` / `fallbackComponent` 只有在 `router.getRoutes()` 命中且 `src/views` 文件真实存在时才写入；后端原始声明保留在 `declaredFallbackClassicRoute` / `declaredFallbackComponent`。无等价页的条目路由与组件均为 `null`，宿主只展示「无经典降级路径，需人工补」的原因提示卡片。
- 跳转守卫：`src/views/_business/ai/embed/navigateGuard.ts`；目标路径需通过真实路由表白名单 + `meta.roles` / `meta.permissions` / `meta.perms` + AI 管理域列表权限校验。

## 无经典降级路径清单（2 条，需人工补）

| uiSchemaId | 后端声明 | 缺失原因 | 处理 |
| --- | --- | --- | --- |
| `d3-desktop-sync` | `/d3/desktop-sync` · `src/views/d3/index.vue` | 后端声明的路径与组件在前端均不存在；前端没有「桌面端与 Web 核心一致」的独立页面/路由（桌面端属独立客户端，Web 侧无对应经典页），无法映射到等价页 | 标记 `missing`，不伪造路径；渲染失败时展示显式提示卡片；需补齐前端页面/路由或由后端修订契约 fallback |
| `d3-form-perm` | `/d3/form-perm` · `src/views/d3/index.vue` | 后端声明的路径与组件在前端均不存在；前端仅有 `/formdesign`（表单列表）与 `/form-create/designer`（表单设计器），均无表单字段权限 / 导入导出列白名单配置页，不构成等价经典页 | 标记 `missing`，不伪造路径；渲染失败时展示显式提示卡片；需补齐前端页面/路由或由后端修订契约 fallback |

## 逐条对照表（32 条）

| uiSchemaId | 后端声明 classicRoute / component | 前端解析 classicRoute | 前端解析 component | 状态 |
| --- | --- | --- | --- | --- |
| `collab-task-workbench` | `/collab-task/workbench` · `src/views/collab-task/workbench/index.vue` | `/collab-task/workbench` | `src/views/collab-task/workbench/index.vue` | ready（声明与前端一致） |
| `d2-collab-task-lifecycle` | `/d2/collab-task-lifecycle` · `src/views/d2/index.vue` | `/collab-task/lifecycle/create` | `src/views/collab-task/lifecycle/create/index.vue` | ready（等价页） |
| `d2-exam-learning` | `/d2/exam-learning` · `src/views/d2/index.vue` | `/exam` | `src/views/exam/exam-shell.vue` | ready（等价页） |
| `d2-file-asset` | `/d2/file-asset` · `src/views/d2/index.vue` | `/filemanager/filemanager` | `src/views/_business/filemanager/filemanager/index.vue` | ready（等价页） |
| `d2-im` | `/d2/im` · `src/views/d2/index.vue` | `/wecom` | `src/views/wecom/index.vue` | ready（等价页，旧 `/im/im` 已下线重定向到 `/wecom`） |
| `d2-info-content` | `/d2/info-content` · `src/views/d2/index.vue` | `/info` | `src/views/info/info-shell.vue` | ready（等价页） |
| `d2-meeting` | `/d2/meeting` · `src/views/d2/index.vue` | `/meeting-center/meeting` | `src/views/meeting-center/meeting.vue` | ready（等价页） |
| `d2-notice` | `/d2/notice` · `src/views/d2/index.vue` | `/info/system/notice` | `src/views/info/system/notice.vue` | ready（等价页） |
| `d2-personal-space` | `/d2/personal-space` · `src/views/d2/index.vue` | `/ai/personal` | `src/views/_business/ai/personal/index.vue` | ready（等价页） |
| `d2-qa-community` | `/d2/qa-community` · `src/views/d2/index.vue` | `/answer` | `src/views/_business/answer/index.vue` | ready（等价页） |
| `d2-room-booking` | `/d2/room-booking` · `src/views/d2/index.vue` | `/meeting-center/reservation` | `src/views/meeting-center/reservation.vue` | ready（等价页） |
| `d2-schedule` | `/d2/schedule` · `src/views/d2/index.vue` | `/rili-calendar` | `src/views/_business/rili-calendar/index.vue` | ready（等价页） |
| `d2-workbench-dual-track` | `/fe/home/panel/user` · `src/views/home/index.vue` | `/wecom/workbench` | `src/views/wecom/workbench/index.vue` | ready（等价页） |
| `d3-avue-config` | `/d3/avue-config` · `src/views/d3/index.vue` | `/avue-config` | `src/views/avue-config/index.vue` | ready（等价页） |
| `d3-desktop-sync` | `/d3/desktop-sync` · `src/views/d3/index.vue` | — | — | **missing：无经典降级路径，需人工补** |
| `d3-form-design` | `/d3/form-design` · `src/views/d3/index.vue` | `/formdesign` | `src/views/formDesign/index.vue` | ready（等价页） |
| `d3-form-perm` | `/d3/form-perm` · `src/views/d3/index.vue` | — | — | **missing：无经典降级路径，需人工补** |
| `d3-office-doc` | `/d3/office-doc` · `src/views/d3/index.vue` | `/filemanager/filemanager` | `src/views/_business/filemanager/filemanager/index.vue` | ready（等价页，支持 Office 文档新建/预览/编辑/历史版本） |
| `d3-query-def` | `/d3/query-def` · `src/views/d3/index.vue` | `/data-query/list` | `src/views/dataquery/list.vue` | ready（等价页） |
| `d3-studio-ai` | `/d3/studio-ai` · `src/views/d3/index.vue` | `/studio` | `src/views/studio/index.vue` | ready（等价页） |
| `d3-studio-project` | `/d3/studio-project` · `src/views/d3/index.vue` | `/studio` | `src/views/studio/index.vue` | ready（等价页） |
| `d3-superform` | `/d3/superform` · `src/views/d3/index.vue` | `/super-form` | `src/views/super-form/index.vue` | ready（等价页） |
| `d3-teable-app` | `/d3/teable-app` · `src/views/d3/index.vue` | `/teable/workspace` | `src/views/_business/teable/teable/index.vue` | ready（等价页） |
| `d3-wf-ai-orch` | `/d3/wf-ai-orch` · `src/views/d3/index.vue` | `/ai/workflow` | `src/views/_business/ai/workflow/index.vue` | ready（等价页） |
| `d3-workflow-instance` | `/d3/workflow-instance` · `src/views/d3/index.vue` | `/workflow/workflow/task` | `src/views/_business/workflow/workflow/task/index.vue` | ready（等价页） |
| `d3-workflow-model` | `/d3/workflow-model` · `src/views/d3/index.vue` | `/workflow/workflow/definition` | `src/views/_business/workflow/workflow/definition/index.vue` | ready（等价页） |
| `d8-community-moderation` | `/community` · `src/views/community/index.vue` | `/community/community/article` | `src/views/_business/community/community/article/index.vue` | ready（声明路由存在但组件缺失，解析到实际文章子页） |
| `d8-content-center` | `/info` · `src/views/info/index.vue` | `/info` | `src/views/info/info-shell.vue` | ready（声明路由存在但组件缺失，解析到真实外壳页） |
| `d8-exam-learning` | `/exam` · `src/views/exam/index.vue` | `/exam` | `src/views/exam/exam-shell.vue` | ready（声明路由存在但组件缺失，解析到真实外壳页） |
| `d8-knowledge-policy` | `/ai/knowledge` · `src/views/ai/knowledge/index.vue` | `/ai/knowledge` | `src/views/_business/ai/knowledge/index.vue` | ready（声明路由存在，组件修正为真实文件） |
| `d8-qa-bounty` | `/answer` · `src/views/answer/index.vue` | `/answer` | `src/views/_business/answer/index.vue` | ready（声明路由存在，组件修正为真实文件） |
| `platform-tenant-governance` | `/system/tenant` · `src/views/system/tenant/index.vue` | `/system/system/temp/migrate/tenant` | `src/views/_common/system/system_temp_migrate/tenant/index.vue` | ready（等价页） |

## 切片 ui-parity 基线（5 个切片 / 52 个能力码）

数据来源：后端 `spec/slices/slices.json`；详细条目见 `slice-parity-baseline.json`。共覆盖 12 个 uiSchemaId、11 个经典页；W0-09 已为其中 10 个经典业务页接入页面动作桥（`/ai/knowledge` + 9 个切片经典页），`/info` 是信息平台外壳页、无可暴露业务动作，已在基线如实标注原因（不伪造动作码）。

| 切片 | 名称 | 能力码数 | 涉及 uiSchemaId | 经典页数 | 页面动作桥已注册 | 主要缺口 |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | 待办与审批 | 10 | `d3-workflow-instance`、`d2-notice` | 2 | 2（`/info/system/notice`、`/workflow/workflow/task`） | `workflow.task.approve/reject` 本页无审批按钮；`withdraw/transfer/back/add_sign` 属 L3 保留人工确认；`notice.unread.list` 未注册 |
| S2 | 任务协作 | 16 | `d2-collab-task-lifecycle`、`collab-task-workbench` | 2 | 2（`/collab-task/workbench`、`/collab-task/lifecycle/create`） | `task.delete` 属 L4 未暴露页面动作；成员/检查项/评论能力在任务详情页，不在本基线经典页 |
| S3 | 会议与日程 | 8 | `d2-meeting`、`d2-room-booking`、`d2-schedule` | 3 | 3（`/meeting-center/meeting`、`/meeting-center/reservation`、`/rili-calendar`） | `meeting.cancel` 属 L3 保留二次确认；`meeting.create` / `room_booking.open_add` 只打开表单弹层 |
| S4 | 表单与流程发起 | 14 | `d3-form-design`、`d3-form-perm`、`d3-superform` | 2 | 2（`/formdesign`、`/super-form`） | `d3-form-perm` 无经典降级路径；`form.design.publish` 本页无入口；`form.design.delete` 属 L4 未暴露 |
| S5 | 内容与知识运营 | 4 | `d8-content-center`、`d8-knowledge-policy` | 2 | 1（`/ai/knowledge`） | `/info` 外壳页无可暴露业务动作（原因见基线）；`d8.knowledge.register/expire` 尚未绑定执行器 |

## 自动化验证（E-SEC / E-CONTRACT / E-PARITY）

- `src/views/_business/ai/embed/__tests__/navigateGuard.spec.ts`（真实 vue-router）：外链、`//evil.com`、`javascript:`、`data:`、`vbscript:`、反斜杠/控制字符/空串拒绝；白名单外与动态参数路由拒绝；登录/403/iframe 路由拒绝；`meta.roles`、`meta.permissions`、`meta.perms` 不满足拒绝；AI 管理域列表权限二次校验；合法路径与 query/hash/尾斜杠规范化放行。
- `src/views/_business/ai/embed/__tests__/actionWhitelist.spec.ts`：命名空间内动作码放行；未登记命名空间/格式非法动作码拒绝；`registerAiPageAction` 拒绝白名单外动作码；`useAiPageBridge` 在 effectScope 内注册、销毁后自动清理。
- `src/views/_business/ai/embed/__tests__/pageBridgeSlices.spec.ts`：切片经典页源码均调用 `useAiPageBridge` 且动作码与基线一致、全部动作码在白名单内可注册且 effectScope 销毁后自动清理、白名单外动作码仍被拒绝；`/info` 外壳页在基线中如实标注无可暴露动作。
- `src/views/_business/ai/ui-schema/__tests__/runtime.spec.ts`：组件/属性白名单，禁止字段与危险字符串拦截（含 payload/options/items 嵌套），动作白名单，fallback 解析，32 份契约与 JSON 对照表一致性。
- `src/views/_business/ai/ui-parity/__tests__/uiSchemaParity.spec.ts`：用真实路由装配（builtin + `createStaticRoutes` 合并后的 `getAuthVueRoutes`）实例的 `router.getRoutes()` 逐条核对 30 条 ready 路由存在、组件文件存在、通过真实 `guardAiNavigate`；missing 条目无伪造路由/组件；summary 与逐条数据一致（组件存在 1 → 30，路由存在 6 → 30）；5 个切片 52 个能力码基线一致。
