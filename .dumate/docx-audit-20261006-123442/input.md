---
title: studio/editor 迁移组件功能完整性审计报告
author: chenweihua
date: 2026-10-06
docx:
  title: {enabled: false}
  cover: {enabled: true}
  toc: {enabled: true, depth: 2}
  table: {style: grid, cellAlignment: left, headerFill: "E8EEF7", headerColor: "1F2937", headerBold: true}
---

# studio/editor 迁移组件功能完整性审计报告

**审计对象**：老设计器 design/editor 迁移至新设计器 studio/editor 的全部 73 个组件（形状 9 个 + 业务组件 64 个）

**代码位置**：前端 D:\dev\oa-web（src/views/studio）；后端 D:\dev\oa-service（接口直接复用）

**审计日期**：2026-10-06

**审计方法**：源码逐行对比、脚本指纹比对（行数/信号对照）、功能词筛查、重点组件精读、注册表交叉核验（viewerMap / 素材注册 / 枚举 / capabilities / 后端 mapping）

## 一、总览结论

| 审计维度 | 结论 | 说明 |
| --- | --- | --- |
| 组件渲染与交互功能 | 64/73 等价或更优 | 含共享组件抽象（CarouselBase / Avatar / PanelHeader）、竞态防护、确定性数据等 |
| 确定功能缺失 | 8 项 | 形状 5 项（轮播图/应用宫格/文件目录/布局容器/菜单）+ 用户信息系列 3 个组件（含 3 处统计快捷区） |
| 后端接口支持 | 全部齐备 | 3 处运行时显式 API 契约与后端 mapping 完全一致 |
| 素材/注册/枚举/能力位/Viewer 文件 | 73/73 四层全对齐 | BUSINESS_MATERIALS 73、BusinessContentType 73、capabilities 73、viewerMap 72 + 容器自身 |
| 配置面板 | 通用块可用，独有字段编辑缺失 | design 侧 21 个组件配置面板 vs studio 侧 0 个等价实现 |
| 代码缺陷/风险 | 1 项死代码 | useDataSource.ts 引用不存在的导出与方法，未接线 |

**结论：组件「渲染 + 交互」功能未达到 100% 对齐，共 8 项确定缺失；后端支撑完整；素材与注册体系完整；配置面板存在结构性缺口。**

## 二、分层审计结果

### 2.1 素材与工程注册层（73/73 全对齐）

| 检查项 | 数量 | 结果 |
| --- | --- | --- |
| BUSINESS_MATERIALS 素材注册（SHAPE 9 + BIZ 64） | 73 | 通过 |
| BusinessContentType 枚举 | 73 | 通过 |
| core/capabilities.ts 能力注册（biz-*） | 73 | 通过 |
| BusinessContainerViewer viewerMap 动态导入 | 72 | 通过（businessContainer 由容器自身承载，无独立 viewer） |
| Viewer 文件存在性 | 72/72 | 通过 |
| 右侧面板 biz 分区挂载（BizSpecificPanel） | 1 | 通过 |

### 2.2 后端支持层（全部齐备）

| 前端调用 | 后端位置 | 契约核对 | 结果 |
| --- | --- | --- | --- |
| GET /menu/getMenuByMenuType（布局容器菜单加载） | DesignMenuController（@RequestMapping("/menu") + @GetMapping("/getMenuByMenuType")） | 路径完全一致 | 通过 |
| GET /studio/badge/dataset?datasetId=&projectId=（徽章命名数据集） | StudioBadgeDatasetController（@RequestMapping("/studio/badge/dataset")） | mapping 与参数完全一致；含数据集白名单校验、projectId 格式校验，不执行请求内 SQL | 通过 |
| useBanShiTong 动态统计 apiUrl | 可配置项 | 默认空串走 fallback 值，不发起请求 | 通过 |
| /todo、/processing、/done、/pending、/approve、/delegate | — | 属于 OA 前端页面路由（跳转目标），非后端接口依赖 | 通过 |

组件均为 config 静态驱动 + 可选数据源，无未满足的数据表/模型依赖；后端无需新增接口。

### 2.3 配置面板层（结构性缺口）

| 对照项 | design 侧 | studio 侧 |
| --- | --- | --- |
| 组件专有配置面板 | 21 个（AppConfig、CarouselConfig、FolderConfig、MenuConfig 等） | 0 个等价实现 |
| 通用配置块 | 有 | 有（BizSpecificPanel：显示模式/标题/更多按钮/数据源/SQL 数据集） |
| 组件独有内容字段编辑（menuItems/items/apps/stats/tabs 等） | 可编辑 | 无编辑入口，仅能以组件内默认值渲染 |

## 三、确定功能缺失明细（8 项）

| # | 组件 | 缺失功能 | 证据 |
| --- | --- | --- | --- |
| 1 | 轮播图（carousel） | 缺少 style4 版式 | design 侧 4 套 style，studio 侧仅 3 套 |
| 2 | 应用宫格（app） | 缺少分类 Tab 切换与样式 2 | design 侧含分类 Tab + 双样式，studio 侧仅单样式单形态 |
| 3 | 文件目录（folder） | 缺少二级文件夹、分页、扩展名图标映射、文件打开行为 | design 侧支持目录树/分页/图标映射/打开，studio 侧仅平铺列表 |
| 4 | 布局容器（layoutContainer） | 缺少 Element Menu 子组件、子级菜单展开、用户信息区 | design 侧布局含用户区与多级菜单结构 |
| 5 | 菜单（menu） | 缺少多级菜单树、API 加载（/menu/getMenuByMenuType 未接线）、用户区、退出按钮 | studio 侧 MenuViewer 仅按 config.items 平铺渲染，无 API 通道 |
| 6 | 用户信息1（userInfoOne） | 缺少标题栏、未读 Bell 徽标、在线状态、3 项统计（待办/待审批/未读）、3 个快捷操作按钮（发起流程/消息中心/个人设置）、渐变紫背景 | design 224 行 vs studio 101 行，studio 仅头像+姓名+部门+角色 |
| 7 | 用户信息2（userInfoTwo） | 形态完全变样：design 为快捷工作台（按时段问候语+实时时钟+日期+天气+6 宫格快捷入口带计数徽标），studio 为横向信息条（头像+姓名+职位+邮箱+电话） | design 259 行 vs studio 96 行 |
| 8 | 用户信息3（userInfoThree） | 缺少右侧统计三格（待办/在办/已完成）；studio 实现改为完整档案卡，思路偏离 design | design 91 行 vs studio 155 行 |

## 四、等价或更优实现清单（节选）

以下组件经逐行比对判定为「等价实现」或「更优实现」，不属于缺失：

- **checkIn / checkIn2 / checkIn3 / checkIn4 / checkInPanel1**：原生 CRUD + 确定性打卡数据（design 侧 Math.random() 伪随机已改为固定数据字段 map）
- **carouselBanner / noticeColumn**：共享 CarouselBase，支持 interval 自动轮播（默认 3000ms）、箭头、指示器、缩略图、懒加载
- **banShiTong**：拆分 6 个子组件（BstNavBar/BstHero/BstHotCards/BstTrackBar/BstFooter）+ useFetchGuard 竞态防护 + 统一 request 拉取动态统计，优于 design 直接 fetch
- **fliePanel**：全部/文档/图片/视频/压缩包 5 个 Tab + 搜索 + 上传 + 预览 + 下载/分享/删除 + 分页
- **backlogPanel**：六宫格入口 + 最近待办勾选/编辑 + 本周统计
- **mealPanel**：本周/下周 + 历史记录 + 已选套餐 + 合计 + 确认订餐 + 备注信息（比 design 多备注）
- **dutyManagement**：申请调班弹窗（调班日期/目标班次/白班/夜班/休息/调班原因/取消/提交）
- **comment / weather / rankingList / tableComponent / addressBook 系列**：交互与design 对齐，数据确定性优于占位
- **dataCenter / statistical / slideshow / carouselPanel / mindmap / noticePanel2 / newsPanel2 / quickApp2**：纯 CSS/SVG 等价或交互更完整（design 侧部分 Tab/按钮仅为 console.log 占位）

完整对照请回看迁移计划 docs/design-to-studio-migration-plan.md 各组件小节。

## 五、风险项

### 5.1 useDataSource.ts 死代码缺陷

**位置**：D:\dev\oa-web\src\views\studio\composables\biz\useDataSource.ts

**问题**：
1. 第 9 行 `import { useFetchGuard }` 引用了不存在的导出（useFetchGuard.ts 实际导出 useGuard / useRequestGuard / openLink / resolveImStaticUrl 四个符号）
2. 第 104 行调用 `guard.fetch(...)`，而 useRequestGuard 只有 `request` 方法，无 `fetch`

**影响**：全局 grep 确认无任何组件 import useDataSource，属未接线的死代码，不触发运行时错误；但与迁移计划 4.2「52 个硬编码组件统一走 dataSource 三通道（config 静态 / API 远程 / 全局 store）」的承诺脱节，清理或接线二选一。

## 六、修复建议

| 优先级 | 事项 | 建议方案 |
| --- | --- | --- |
| P0 | userInfo 三兄弟功能对齐 | 按 design 原版补齐：One 加统计/快捷操作/徽标/渐变背景；Two 重构为快捷工作台（问候+时钟+天气+6 宫格）；Three 改为统计三格横条 |
| P0 | 形状 5 项缺失补齐 | 轮播图补 style4；应用宫格补分类 Tab 与样式 2；文件目录补二级/分页/图标映射/打开；布局容器补 Menu 子组件/子级展开/用户区；菜单补多级树/API 加载/用户区/退出（后端接口已具备，仅需接线） |
| P1 | 组件独有字段配置面板 | 在 studio 侧按 design 的 21 个 Config 面板等价实现，或扩展 BizSpecificPanel 增加按 type 分发的独有字段区（items/menuItems/apps/stats/tabs 等） |
| P1 | useDataSource 死代码 | 二选一：按 4.2 约定接入 52 个组件（修正导入与方法契约）；或确认不再使用后删除该文件 |
| P2 | 菜单 API 接线 | MenuViewer 增加 menuType 配置与 /menu/getMenuByMenuType 拉取（后端已存在），并补多级渲染 |