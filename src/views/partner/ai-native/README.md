# 伙伴域 AI 原生接入规范与骨架

> 依据 `20261006-项目编码规范-定制版.md` §4（AI 原生架构约束）与 §5（UI 规范）；
> 复用底座 `src/views/_business/ai-native-shell/`（白名单校验、双轨投影、人工接手、高风险确认）与 `src/service/api/ui-schema.ts`。

## 定位

伙伴管理是 D4 演示层，数据唯一来源是 `src/views/partner/demo/*`。AI 原生入口的定位是**语义化的只读投影 + 经典页办理路由**，不是第二套业务实现：

- 语义先于智能：意图、指标口径、术语只在各 `intents-*.ts` / `contract.ts` 登记，不在模板或提示词内联第二套口径。
- 能力唯一入口：所有写操作仍走经典页面的既有写路由；投影只产出 `task.query`（查询/导航类白名单 Action），体验层零业务规则、AI 不自发写入。
- 同源双轨：投影指标直接读对应域既有 `*Metrics()` / `stats` / `db`，与经典页指标卡同源；`projectDualTrack` 校验动作与字段一致性。
- UI Schema 白名单驱动：所有 Schema 经底座 `validateShellSchema` 校验，带 `fallback.classicRoute` 回退到经典页。
- 兜底可降级：入口有关闭开关；未匹配意图、校验失败或关闭 AI 时，经典工作台 100% 可办理，并生成携带上下文的人工接手。

## 分层

| 文件 | 职责 |
| --- | --- |
| `types.ts` | 意图接口与 `stat`/`pct` 纯辅助，无业务规则 |
| `contract.ts` | 聚合五批意图、确定性意图解析（加权命中）、白名单 Schema 投影、人工接手上下文 |
| `intents-overview.ts` | 第 1 批：总览域 5 个意图 |
| `intents-admission.ts` | 第 2 批：伙伴档案 / 准入与合规域 6 个意图 |
| `intents-governance.ts` | 第 3 批：治理与风险 / 采购执行与结算域 8 个意图 |
| `intents-channel.ts` | 第 4 批：渠道商务 / 服务赋能 / 分析与平台域 15 个意图 |
| `intents-portal.ts` | 第 5 批：采购门户（招标）与业务协同域 8 个意图 |
| `action-catalog.ts` | v5 §2.7 L5 能力目录与写入分级（L0–L4）；仅 L0 查询/导航前端可执行，L1–L4 交后端 Policy Kernel |
| `task-cards.ts` | v5 A.14 任务卡（对齐侧栏 10 分组）；只做「分组 → 已登记意图 / 已注册 Action / 同源经典路由」确定性映射 |
| `gateway.ts` | v5 §2.1 L5 Interaction Gateway；统一语义解析→v5 Schema→白名单校验→能力分级→降级接手，附一致性自检 |
| `PvAiNativeBar.vue` | 工作台首屏语义入口；经网关投影，唯一渲染接缝是 `AiNativeShell.vue` |
| `PvAiNativeEntry.vue` | 外壳级全局语义入口（顶栏触发的抽屉）；覆盖侧栏全部页面，含任务卡分组、语义查询、降级、人工接手 |
| `__tests__/contract.spec.ts` | 白名单合法性、双轨口径同源、意图确定性、降级接手的机器证据 |
| `__tests__/v5-contract.spec.ts` | v5 §3.8 UI Schema、§2.7 写入分级、A.14 任务卡、L5 网关一致性、回退组件存在性的机器证据 |

## 新增一个语义意图

1. 在对应分组的 `intents-*.ts` 追加一个 `PartnerIntent`：`{ id, label, utterance, keywords, caliber, classicRoute, body }`。
2. `body()` 的指标从对应域既有 `*Metrics()` / `db` 取，明细从数据层实体映射；禁止在 `body()` 内另建统计或复述业务判断。
3. `contract.spec.ts` 的「所有已登记意图」用例自动覆盖新意图（合法白名单、经典路由、指标非空、id 唯一），无需改断言。

## 分批接入进度（5 批全部完成）

按侧栏分组逐批推进，每批只增一个意图注册表，不改既有业务面板：

1. 总览（完成）：`/partner/dashboard` 接入 `PvAiNativeBar`，5 个高频意图。
2. 伙伴档案 / 准入与合规（完成）：档案状态、合同、准入评分卡、邀请、合规 KYB、分层治理，6 个意图。
3. 治理与风险 / 采购执行与结算（完成）：分类分级、黑名单、健康度、寻源、订单履约、发票对账、记分卡、样品验证，8 个意图。
4. 渠道商务 / 服务赋能 / 分析与平台（完成）：价盘、授权、配额、动销、商机、工单、培训、变更、审核、退出、360 分析、审批、通知、集成、驾驶舱，15 个意图。
5. 采购门户（招标）与业务协同（完成）：招标总览、采购风险、激励台账、价保、渠道库存、联合营销、QBR、伙伴门户，8 个意图。

合计 42 个语义意图，覆盖伙伴管理侧栏全部 10 个分组。每批验收：单测通过、白名单校验全绿、§5.9 UI 自检为空、定点类型检查 0 错误、浏览器无运行时报错。

## v5 架构对齐与后端边界

按 v5 §2.1 分层，伙伴域前端已对齐：

- **L6 Experience Plane**：`PvAiNativeBar.vue` / `PvAiNativeEntry.vue` + 复用的 `AiNativeShell.vue`（白名单渲染、高风险确认、降级、人工接手、返回经典页），与经典页同源双轨。
- **L5 Interaction Gateway**：`gateway.ts` 统一入口 + `action-catalog.ts` 能力分级 + `task-cards.ts` 任务卡；所有页面只经网关，不散落取数或解释口径。
- **v5 §3.8 UI Schema**：`buildPartnerUiSchema()` 产出 `uiSchemaId` / `version` / `featureId` / `mode: dynamic` / `semanticRefs` / `fallback.{classicRoute,component}` / `components` / `bindings`；`semanticRefs.metrics` 与统计节点 `name` 一一对应，回退组件指向真实 `.vue` 文件。
- **v5 §2.7 写入分级**：仅 L0 查询与同源导航前端可执行；L1–L4 写入不进入前端投影，一律由经典页走后端 Action Mesh → Domain Service → Repository。

**后端未改前不可闭环的 v5 门禁**（需后端部门同意改造后方可验收）：N-06 Action Mesh / Policy Kernel 决策与幂等、Outbox Event、审计账本；N-08 双轨写入结果一致性（当前仅只读投影同源）；N-09 后端确认单与 HITL 闭环；N-16 语义底座 `spec/**` 登记。当前前端投影为只读降级态，经典工作台 100% 可办理，符合「投影可降级、底座不降级」。

## 定点验证命令

```bash
./node_modules/.bin/vitest run src/views/partner/ai-native/__tests__/
./node_modules/.bin/tsc --noEmit -p tsconfig.ai-native-check.json   # 0 错误；用 tests/typecheck-shims 切断 demo 层传递拉入的全站存量类型图
pnpm check:ai-gate
```
