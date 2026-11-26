/**
 * 看板本地投影类型（20261127-chenweihua）
 * 为什么放这里：pmTaskApi.kanban 契约返回 Q（Record<string, unknown>），
 * 共享 types/api/pm.ts 未定义 KanbanVO，且共享文件禁改——列结构按后端
 * PmTaskApplicationService.kanban 的 out.put("columns", ...) 逐字段对齐。
 */
import type { PmTask } from '@/types/api/pm';

export interface KanbanColumn {
  status: string;
  name: string;
  category: string;
  wipLimit?: number | null;
  count: number;
  cards: PmTask[];
}

export interface KanbanCell {
  status: string;
  cards: PmTask[];
}

export interface KanbanLane {
  key: string;
  name: string;
  cells: KanbanCell[];
}

/** vuedraggable 未随包提供 SortableEvent 类型，这里只声明用得到的 DOM 字段 */
export interface KanbanDragEndEvent {
  item: HTMLElement;
  from: HTMLElement;
  to: HTMLElement;
  oldIndex?: number;
  newIndex?: number;
}

/** 后端业务错误被 createFlatRequest re-throw，原文在 response.data.msg */
export function pmErrText(e: unknown): string {
  const resp = (e as { response?: { data?: { msg?: string } } } | null)?.response;
  if (resp?.data?.msg) return resp.data.msg;
  if (e instanceof Error) return e.message;
  return String(e);
}
