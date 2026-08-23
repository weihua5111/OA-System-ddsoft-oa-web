/**
 * 任务 Store - 向后兼容更名
 * @deprecated 请使用 @/store/modules/workflow/index 中的 useWorkflowStore
 * @date 2026-04-09
 *
 * 【迁移说明】
 * 此文件仅为向后兼容，请尽快迁移到统一的 useWorkflowStore
 * useTaskStore 和 useWorkflowStore 指向同一个 store 实例
 */
import { useWorkflowStore as _useTaskStore } from './workflow';

export const useTaskStore = _useTaskStore;
