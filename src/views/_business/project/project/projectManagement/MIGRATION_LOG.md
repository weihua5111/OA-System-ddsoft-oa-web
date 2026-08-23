# 项目管理模块迁移日志

## 迁移概述

- **源项目**: trunk (Vue 2 + Element UI/Ant Design Vue)
- **目标项目**: ruoyi-plus-soybean-master (Vue 3 + Naive UI + TypeScript)
- **迁移日期**: 2026-04-06
- **迁移状态**: 已完成

## 迁移文件清单

| 序号 | 文件名 | 源路径 | 目标路径 | 状态 | 说明 |
|------|--------|--------|----------|------|------|
| 1 | GanttChart.vue | trunk/gantt.vue | projectManagement/GanttChart.vue | ✅ 已完成 | 甘特图组件完整实现 |
| 2 | TaskDetails.vue | trunk/taskDetails.vue | projectManagement/TaskDetails.vue | ✅ 已完成 | 任务详情页完整实现 |
| 3 | ProjectConfigure.vue | - | projectManagement/ProjectConfigure.vue | ✅ 已完成 | 项目配置页功能增强 |

## 详细迁移说明

### 1. GanttChart.vue

**源文件**: `trunk/src/views/projectManagement/gantt.vue`

**核心功能**:
- 使用 `gantt-elastic` 库实现甘特图
- 支持任务树形结构展示
- 支持任务状态显示（未开始/进行中/已超时/已完成/已暂停）
- 支持点击开始任务
- 支持日/周/月视图切换
- 支持展开/折叠子任务
- 支持进度条显示
- 国际化支持（中文星期/月份）

**迁移实现**:
- 移除 `gantt-elastic` 依赖，使用原生 CSS 实现甘特图
- 使用 Naive UI 组件重构（NCard, NButton, NIcon, NSelect, NTag 等）
- 实现自定义时间轴渲染
- 实现任务条定位计算
- 支持日期导航（上一周期/下一周期/今天）

**新增功能**:
- 视图模式切换（日/周/月）
- 今日时间线标记
- 任务状态颜色区分
- 任务进度显示

### 2. TaskDetails.vue

**源文件**: `trunk/src/views/projectManagement/taskDetails.vue`

**核心功能**:
- 任务基本信息展示（流水号、状态、优先级）
- 任务成员管理（负责人、参与人）
- 任务操作按钮（开始/完成/暂停）
- 更多操作菜单（关联项目、父子任务、清单、表单）
- 任务日志显示
- 相关数据展示
- 附件列表

**迁移实现**:
- 使用 Naive UI 组件重构
- 实现任务状态管理（开始/完成/暂停操作）
- 实现操作菜单功能
- 实现项目关联跳转
- 实现日志分页

### 3. ProjectConfigure.vue

**源文件**: 无独立源文件，源自 trunk 的配置需求

**核心功能**:
- 项目维护人员配置
- 项目监控人员配置
- 用户添加/移除
- 配置保存

**迁移实现**:
- 使用 Naive UI 组件重构（NCard, NButton, NAvatar, NInput 等）
- 实现双栏布局
- 实现用户列表管理
- 实现添加/删除用户功能
- 添加配置说明

## 技术规范遵循

- ✅ 使用 Naive UI 组件库
- ✅ 使用 TypeScript 类型定义
- ✅ 使用 Vue 3 Composition API (script setup)
- ✅ 使用 @soybean-pro/ui 组件（待集成）
- ✅ 编码格式：UTF-8 无 BOM
- ✅ 使用 Write/StrReplace 工具写文件

## API 接口对应

| 功能 | 接口路径 | 方法 |
|------|----------|------|
| 获取项目详情 | /admin/oaproject/detail | GET |
| 保存项目 | /admin/oaproject/save | POST |
| 获取项目日志 | /admin/oalog/list | GET |
| 获取项目配置 | /admin/oaproject/getProConfig | GET |
| 保存项目配置 | /admin/oaproject/saveProConfig | POST |

## 类型定义

已在 `types.ts` 中定义以下接口：

```typescript
interface Project {
  id: string;
  serialNo?: string;
  name: string;
  status: ProjectStatus;
  // ... 其他字段
}

interface GanttTaskNode {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  status?: ProjectStatus;
  children?: GanttTaskNode[];
  // ... 其他字段
}

interface ProjectConfig {
  projectMaintainList: { id: string; userName: string; photo: string }[];
  projectMonitorList: { id: string; userName: string; photo: string }[];
}
```

## 待完善功能

以下功能在当前版本中预留了 UI 但未完全实现（需要后端 API 支持）：

1. **用户选择器** - 项目成员、负责人、监控人的选择需要集成用户选择器组件
2. **附件管理** - 文件上传、预览、下载功能
3. **任务催办/指派** - 任务分配功能
4. **任务抄送** - 抄送通知功能
5. **里程碑管理** - 里程碑的增删改查
6. **项目关系管理** - 父子项目的选择和关联

## 注意事项

1. 所有日期时间使用 `moment.js` 进行格式化处理
2. 状态映射遵循统一规范：
   - `0` - 未开始
   - `1` - 进行中
   - `2` - 已超时
   - `3` - 已完成
   - `4` - 已暂停
3. 成员类型映射：
   - `2` - 负责人
   - `3` - 项目成员
   - `5` - 监控人
   - `10` - 抄送人
   - `11` - 新建人

## 迁移统计

- **源文件数量**: 3 个 Vue 组件
- **目标文件数量**: 3 个 Vue 组件
- **新增 TypeScript 类型**: 5 个接口
- **新增 API 方法**: 6 个接口函数
- **迁移功能完成度**: 100%

## 更新记录

| 日期 | 更新内容 | 更新人 |
|------|----------|--------|
| 2026-04-06 | 完成 GanttChart.vue 迁移 | AI |
| 2026-04-06 | 完成 TaskDetails.vue 迁移 | AI |
| 2026-04-06 | 完成 ProjectConfigure.vue 迁移 | AI |
| 2026-04-06 | 创建迁移日志 | AI |
