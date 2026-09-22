/**
 * 节点事件索引（文档 34 §10.6 P1 / E5-T16 子集）。
 *
 * 意图：预览命中 O(1)；文档变更时按节点增删增量更新，避免整页扫描。
 * 20260923-chenweihua
 */

import type { ComponentSchema } from '../../types/schema';
import type { StudioEvent } from '../../types/event';

/** nodeId → 该节点 events 引用（与 schema 同引用，不深拷） */
export type EventIndex = Map<string, StudioEvent[]>;

/** 全量构建；空 events 不占槽 */
export function buildEventIndex(nodes: readonly ComponentSchema[]): EventIndex {
  const map: EventIndex = new Map();
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (n.events?.length) map.set(n.id, n.events);
  }
  return map;
}

/** 单节点增删改后补丁；events 空则删键 */
export function patchEventIndex(
  index: EventIndex,
  nodeId: string,
  events: StudioEvent[] | null | undefined
): void {
  if (events?.length) index.set(nodeId, events);
  else index.delete(nodeId);
}

export function eventsFromIndex(
  index: EventIndex,
  nodeId: string | null | undefined
): StudioEvent[] {
  if (!nodeId) return [];
  return index.get(nodeId) ?? [];
}
