# Monitor 模块迁移日志

## 迁移概述

**源目录**: `D:\20250122\oa\trunk\src\views\monitor`
**目标目录**: `D:\20250122\oa\flowengine-reborn\ruoyi-plus-soybean-master\src\views\monitor\alert`
**迁移日期**: 2026-04-06
**迁移状态**: 已完成

## 迁移的文件列表

### 1. 状态卡片组件 (StatusCards.vue)

| 属性 | 说明 |
|------|------|
| 源文件 | `trunk/src/views/monitor/components/StatusCards.vue` |
| 目标文件 | `soybean/src/views/monitor/alert/components/StatusCards.vue` |
| 功能 | 显示线程数、内存使用、CPU核心、系统状态等状态卡片 |
| 技术栈 | Vue 3 Composition API + TypeScript + Naive UI |

**已实现功能**:
- 线程数卡片（显示当前/最大线程数）
- 内存使用卡片（可点击查看详情，显示进度条）
- CPU核心卡片
- 系统状态指示卡片

### 2. 趋势图表组件 (TrendChart.vue)

| 属性 | 说明 |
|------|------|
| 源文件 | `trunk/src/views/monitor/components/TrendChart.vue` |
| 目标文件 | `soybean/src/views/monitor/alert/components/TrendChart.vue` |
| 功能 | 显示资源（线程数、内存）趋势图 |
| 技术栈 | Vue 3 Composition API + TypeScript + Naive UI + ECharts |

**已实现功能**:
- 线程数趋势折线图
- 内存使用趋势折线图
- 双Y轴显示
- 实时数据更新

### 3. 清理历史组件 (CleanupHistory.vue)

| 属性 | 说明 |
|------|------|
| 源文件 | `trunk/src/views/monitor/components/CleanupHistory.vue` |
| 目标文件 | `soybean/src/views/monitor/alert/components/CleanupHistory.vue` |
| 功能 | 显示清理记录图表和统计信息 |
| 技术栈 | Vue 3 Composition API + TypeScript + Naive UI + ECharts |

**已实现功能**:
- 清理记录折线图（清理前后对比）
- 清理数量柱状图
- 统计信息（总清理次数、总清理线程、平均清理数）
- localStorage 数据持久化

### 4. 连接池监控组件 (ConnectionPoolMonitor.vue)

| 属性 | 说明 |
|------|------|
| 源文件 | `trunk/src/views/monitor/components/ConnectionPoolMonitor.vue` |
| 目标文件 | `soybean/src/views/monitor/alert/components/ConnectionPoolMonitor.vue` |
| 功能 | 数据库连接池监控和管理 |
| 技术栈 | Vue 3 Composition API + TypeScript + Naive UI + ECharts |

**已实现功能**:
- 连接池概览（活跃/空闲/最大连接数）
- 连接池使用率进度条
- 连接池详细信息表格
- 连接池使用趋势图
- 智能清理功能
- 临时调整连接数弹窗

### 5. 线程分析组件 (ThreadAnalysis.vue)

| 属性 | 说明 |
|------|------|
| 源文件 | `trunk/src/views/monitor/components/ThreadAnalysis.vue` |
| 目标文件 | `soybean/src/views/monitor/alert/components/ThreadAnalysis.vue` |
| 功能 | 显示 Top 10 高 CPU 消耗线程组分析 |
| 技术栈 | Vue 3 Composition API + TypeScript + Naive UI |

**已实现功能**:
- 线程组列表（Top 10）
- 线程组详情弹窗
- CPU时间、阻塞次数、等待时间统计
- 线程列表和堆栈信息

### 6. 主页面整合 (index.vue)

| 属性 | 说明 |
|------|------|
| 源文件 | `trunk/src/views/monitor/ResourceMonitor.vue` |
| 目标文件 | `soybean/src/views/monitor/alert/index.vue` |
| 功能 | 资源监测中心主页面 |
| 技术栈 | Vue 3 Composition API + TypeScript + Naive UI |

**已实现功能**:
- 项目切换（OA主系统/流程服务）
- 自动刷新控制
- 告警管理下拉菜单
- 状态卡片展示
- 趋势图表展示
- 清理历史记录
- 泄漏记录列表
- 线程分析列表
- 连接池监控
- WebSocket连接监控
- 智能清理控制面板

## 技术差异说明

### Ant Design Vue → Naive UI 组件映射

| Ant Design Vue | Naive UI | 说明 |
|---------------|----------|------|
| a-card | NCard | 卡片组件 |
| a-statistic | NStatistic | 统计组件 |
| a-progress | NProgress | 进度条 |
| a-button | NButton | 按钮 |
| a-table | NDataTable | 数据表格 |
| a-modal | NModal | 弹窗 |
| a-descriptions | NDescriptions | 描述列表 |
| a-tag | NTag | 标签 |
| a-switch | NSwitch | 开关 |
| a-select | NSelect | 选择器 |
| a-input-number | NInputNumber | 数字输入 |
| a-alert | NAlert | 警告提示 |
| a-list | NList | 列表 |
| a-spin | NSpin | 加载中 |
| a-space | NSpace | 间距 |
| a-grid / a-row / a-col | NGrid / NGi | 栅格 |
| a-dropdown | NDropdown | 下拉菜单 |
| a-tooltip | NTooltip | 工具提示 |
| a-radio-group | NRadioGroup | 单选组 |
| a-icon | NIcon | 图标 |

### 其他转换

| 原写法 | 新写法 | 说明 |
|--------|--------|------|
| `$message.success()` | `message.success()` | 使用 Naive UI 的 useMessage |
| `$dialog.confirm()` | `dialog.warning()` | 使用 Naive UI 的 useDialog |
| `$notification.error()` | `notification.error()` | 使用 Naive UI 的 useNotification |
| `v-model="xxx"` | `v-model:show="xxx"` | Naive UI 弹窗使用 v-model:show |
| `slot="xxx"` | `template #xxx` | Vue 3 插槽语法 |
| `scopedSlots` | `render` 函数 | 表格列自定义渲染 |

## API 依赖

迁移后的组件依赖以下 API（已在 `@/service/api/monitor/alert` 中定义）:

- `fetchMonitorStatus` - 获取监控状态
- `fetchMonitorReport` - 获取监控报告
- `fetchThreadAnalysis` - 获取线程分析
- `fetchWebSocketStats` - 获取 WebSocket 统计
- `fetchConnectionPoolStats` - 获取连接池统计
- `cleanupThreads` - 清理线程
- `cleanupConnectionPool` - 清理连接池
- `fetchAlertConfig` - 获取告警配置
- `setAutoCleanup` - 设置自动清理
- `triggerDetection` - 触发检测
- `fetchLogFiles` - 获取日志文件列表
- `downloadLogFile` - 下载日志文件

## 未完全迁移的功能

以下功能在 trunk 中存在但未在 soybean 中完整实现:

1. **日志文件目录浏览** - soybean 保留了弹窗样式，但简化了目录浏览功能
2. **智能清理定时器** - soybean 在组件内通过 setInterval 实现简单的自动刷新
3. **Chart.js 图表** - soybean 使用 ECharts（原有技术栈）

## 后续优化建议

1. 统一图表库（建议使用 ECharts 或 VChart）
2. 完善 API 类型定义
3. 添加错误边界和降级处理
4. 增加单元测试
5. 优化移动端适配

## 迁移人员

- 迁移时间: 2026-04-06
- 迁移工具: (已清理)
