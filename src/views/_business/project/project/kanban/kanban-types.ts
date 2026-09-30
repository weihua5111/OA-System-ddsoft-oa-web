/**
 * 看板模块的共享类型定义
 */

/** 优先级：高 / 中 / 低 */
export type Priority = 'high' | 'medium' | 'low';

/** 看板列标识：固定三列 */
export type ColumnId = 'todo' | 'in-progress' | 'done';

/** 负责人（头像以姓名首字 + 主题色渲染，后续可扩展为头像地址） */
export interface Assignee {
  name: string;
  color: string;
}

/** 卡片 */
export interface KanbanCard {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  assignee: Assignee | null;
  createdAt: number;
}

/** 看板数据：按列存放卡片数组 */
export type KanbanBoard = Record<ColumnId, KanbanCard[]>;

/** 列定义 */
export interface ColumnDef {
  id: ColumnId;
  title: string;
}
