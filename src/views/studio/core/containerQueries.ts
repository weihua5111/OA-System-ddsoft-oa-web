/**
 * 容器查询求值与多设备画板组过滤（P3-T39-08）。
 *
 * 意图：把响应式规则保持在纯数据层，渲染器只接收已经过滤的节点；
 * 这样断点画板组仍由 designBreakpoints 管理，容器查询不会引入第二套视口状态。
 * 20260923-chenweihua
 */

import type { ContainerQuery } from '../types/breakpoints';
import type { ComponentSchema } from '../types/schema';

function finite(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** 非法范围回 null；上下界相反时交换，避免脏数据导致整棵树消失。 */
export function normalizeContainerQuery(raw: unknown): ContainerQuery | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const min = finite(value.minWidth);
  const max = finite(value.maxWidth);
  if (min === undefined && max === undefined) return null;
  if (min !== undefined && max !== undefined && min > max) {
    return { minWidth: Math.max(0, Math.round(max)), maxWidth: Math.max(0, Math.round(min)) };
  }
  return {
    ...(min === undefined ? {} : { minWidth: Math.max(0, Math.round(min)) }),
    ...(max === undefined ? {} : { maxWidth: Math.max(0, Math.round(max)) })
  };
}

export function matchesContainerQuery(query: ContainerQuery | null | undefined, width: number): boolean {
  const normalized = normalizeContainerQuery(query);
  if (!normalized || !Number.isFinite(width)) return true;
  if (normalized.minWidth !== undefined && width < normalized.minWidth) return false;
  if (normalized.maxWidth !== undefined && width > normalized.maxWidth) return false;
  return true;
}

/** 查找节点最近的父容器；父节点缺失时返回 null，由调用方保持可见。 */
export function resolveContainerWidth(
  node: ComponentSchema,
  byId: ReadonlyMap<string, ComponentSchema>
): number | null {
  const parent = node.parentId ? byId.get(node.parentId) : undefined;
  return parent?.width ?? null;
}

/**
 * 按节点最近父容器宽度过滤；根节点没有容器上下文，因此保持可见。
 * O(n)，Map 只建立一次，适合画布每次结构变更后的计算路径。
 */
export function filterContainerQueryNodes(nodes: readonly ComponentSchema[]): ComponentSchema[] {
  const byId = new Map(nodes.map(node => [node.id, node]));
  return nodes.filter(node => {
    const query = normalizeContainerQuery(node.containerQuery);
    if (!query) return true;
    const width = resolveContainerWidth(node, byId);
    return width === null || matchesContainerQuery(query, width);
  });
}
