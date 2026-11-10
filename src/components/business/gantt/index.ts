/**
 * 甘特图业务组件统一导出
 * @description 供任务、项目、日程、OKR 等模块复用
 *
 * 使用方式：
 * import { GanttChart } from '@/components/business/gantt';
 * import type { GanttTask, GanttLink } from '@/components/business/gantt';
 */
export { default as GanttChart } from './GanttChart.vue';
export * from './types';
