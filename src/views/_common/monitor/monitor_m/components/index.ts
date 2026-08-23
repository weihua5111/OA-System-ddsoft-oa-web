/**
 * Monitor 模块组件索引
 *
 * 统一导出所有 Monitor 相关组件，方便统一导入使用
 */

// 独立组件
export { default as WebSocketMonitor } from './WebSocketMonitor.vue';
export { default as LogViewer } from './LogViewer.vue';
export { default as AlertPanel } from './AlertPanel.vue';
export { default as TrendChart } from './TrendChart.vue';
export { default as MemoryDetailModal } from './MemoryDetailModal.vue';

// 复用 alert 模块的组件
// 这些组件已迁移到 alert/components/ 目录
export { default as LeakRecords } from '@/views/monitor/alert/components/LeakRecords.vue';
export { default as StatusCards } from '@/views/monitor/alert/components/StatusCards.vue';
export { default as CleanupHistory } from '@/views/monitor/alert/components/CleanupHistory.vue';
export { default as ConnectionPoolMonitor } from '@/views/monitor/alert/components/ConnectionPoolMonitor.vue';
export { default as ThreadAnalysis } from '@/views/monitor/alert/components/ThreadAnalysis.vue';
