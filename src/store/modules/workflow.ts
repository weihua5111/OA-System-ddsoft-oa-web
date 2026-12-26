/**
 * 工作流 Store - 向后兼容更名
 * @deprecated 请使用 @/store/modules/workflow/index 中的 useWorkflowStore
 * @date 2026-04-09
 *
 * 【迁移说明】
 * 此文件仅为向后兼容，请尽快迁移到统一的 useWorkflowStore
 *
 * // 旧写法
 * import { useWorkflowStore } from '@/store/modules/workflow';
 * import { useTaskStore } from '@/store/modules/task';
 *
 * // 新写法（统一使用 useWorkflowStore）
 * import { useWorkflowStore } from '@/store/modules/workflow';
 *
 * // 从 useTaskStore 的 todoTasks/doneTasks/myProcess/currentTask/taskCounts 等
 * // 已全部合并到 useWorkflowStore 中
 */
// 本文件是 modules/workflow.ts，'./index' 会解析到 modules/index.ts（不存在）；
// 目录实现位于 modules/workflow/index.ts，必须显式写 './workflow/index'。
import { useWorkflowStore as _useWorkflowStore } from './workflow/index';

export const useWorkflowStore = _useWorkflowStore;
export const useTaskStore = _useWorkflowStore;
