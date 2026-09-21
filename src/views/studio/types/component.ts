/**
 * 组件 / 变体数据模型（文档 07 §3.1 / M10）。
 *
 * 依赖：types/token.ts
 * 被依赖：core/component/*、types/schema、stores/document
 * 约束：定义存文档级；实例只存 diff，展开不写回 schema。
 * 20260919-chenweihua
 */

import type { TokenCollection } from './token';

/** 主组件定义（文档级，不是画布节点） */
export interface ComponentDef {
  id: string;
  name: string;
  /** 画布上主组件根节点 id */
  mainNodeId: string;
  /** 所属组件集；无变体时 null */
  setId: string | null;
  properties: ComponentProp[];
  description?: string;
  createdAt: number;
  updatedAt: number;
  /**
   * 主树结构版本：主节点或其子孙几何/外观/结构变更时 +1。
   * 实例展开缓存的一部分。
   */
  structureVersion: number;
}

/** 组件集（变体矩阵容器；二期填满） */
export interface ComponentSetDef {
  id: string;
  name: string;
  variantAxes: Record<string, string[]>;
  layout: { gap: number; pad: number };
}

/** 暴露给实例的属性定义 */
export type ComponentProp =
  | { id: string; name: string; type: 'boolean'; default: boolean; targetPath?: string }
  | { id: string; name: string; type: 'text'; default: string; targetPath?: string }
  | { id: string; name: string; type: 'swap'; default: string | null; targetPath?: string }
  | { id: string; name: string; type: 'variant'; axis: string; default: string };

/** 实例节点上的字段（叠在 ComponentSchema） */
export interface InstanceFields {
  componentId?: string;
  variantValues?: Record<string, string>;
  propValues?: Record<string, unknown>;
  /** 路径 → 字段 diff；路径见 expand 子序 */
  overrides?: Record<string, Record<string, unknown>>;
}

/** 项目级组件库（落 libraryJson） */
export interface ComponentLibrary {
  defs: ComponentDef[];
  sets: ComponentSetDef[];
  /** Design Token 集合；缺省按 [] */
  tokens: TokenCollection[];
}

export function emptyComponentLibrary(): ComponentLibrary {
  return { defs: [], sets: [], tokens: [] };
}
