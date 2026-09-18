/**
 * 画布剪贴板纯函数：序列化选中、重映射 id 引用、几何偏移（文档 18 §4）。
 *
 * 依赖：types、core/historySnapshot.cloneValue、core/id、core/arrange.unionRect
 * 被依赖：stores/clipboard、editor 粘贴分发
 * 约束：无 Vue / store；剪贴板内存变更不进撤销历史。
 *
 * 20260918-chenweihua
 */

import type { ComponentSchema } from '../types';
import { unionRect } from './arrange';
import { cloneValue } from './historySnapshot';
import { nextId } from './id';

/** 默认粘贴相对原包围盒的偏移（世界 px） */
export const PASTE_OFFSET = 10;

/** 进程内剪贴板载荷：节点深拷贝 + 拷贝时包围盒（粘贴锚点用） */
export interface ClipboardPayload {
  nodes: ComponentSchema[];
  bounds: { left: number; top: number; width: number; height: number };
}

/** 从 id 抽出业务前缀（`txt_xxx` → `txt`）；无下划线时退回 n */
export function idPrefix(id: string): string {
  const i = id.indexOf('_');
  return i > 0 ? id.slice(0, i) : 'n';
}

/**
 * 序列化选中节点：深拷贝，与页内源脱钩；空选返回 null。
 */
export function serializeSelection(nodes: ComponentSchema[]): ClipboardPayload | null {
  if (nodes.length === 0) return null;
  const cloned = cloneValue(nodes);
  const bounds = unionRect(cloned.map(n => ({ left: n.left, top: n.top, width: n.width, height: n.height })));
  if (!bounds) return null;
  return {
    nodes: cloned,
    bounds: { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }
  };
}

/**
 * 为粘贴生成新 id，并重写 parentId / groupId / 连线端点 / boolFrom，避免撞车与断链。
 * 不在本批内的 parent 引用清为 null；连线端点 id 不在本批则去掉 id（保留自由坐标）。
 */
export function remapClipboardNodes(nodes: ComponentSchema[]): ComponentSchema[] {
  const cloned = cloneValue(nodes);
  const idMap = new Map<string, string>();
  for (const node of cloned) {
    idMap.set(node.id, nextId(idPrefix(node.id)));
  }

  const groupMap = new Map<string, string>();
  for (const node of cloned) {
    if (node.groupId && !groupMap.has(node.groupId)) {
      groupMap.set(node.groupId, nextId('gp'));
    }
  }

  for (const node of cloned) {
    node.id = idMap.get(node.id) as string;
    if (node.groupId) {
      node.groupId = groupMap.get(node.groupId) ?? null;
    }
    if (node.parentId) {
      node.parentId = idMap.get(node.parentId) ?? null;
    }
    remapEndpoint(node.from, idMap);
    remapEndpoint(node.to, idMap);
    remapBoolFrom(node, idMap);
  }
  return cloned;
}

function remapEndpoint(endpoint: ComponentSchema['from'] | ComponentSchema['to'], idMap: Map<string, string>): void {
  if (!endpoint || typeof endpoint.id !== 'string') return;
  const next = idMap.get(endpoint.id);
  if (next) {
    endpoint.id = next;
  } else {
    delete endpoint.id;
  }
}

function remapBoolFrom(node: ComponentSchema, idMap: Map<string, string>): void {
  const vector = node as ComponentSchema & { boolFrom?: { op: string; nodeIds: string[] } };
  if (!vector.boolFrom?.nodeIds?.length) return;
  vector.boolFrom = {
    ...vector.boolFrom,
    nodeIds: vector.boolFrom.nodeIds.map(id => idMap.get(id) ?? id)
  };
}

/**
 * 整批平移几何。画笔 points 为局部坐标不改；连线 from/to 的自由坐标同理。
 */
export function offsetNodes(nodes: ComponentSchema[], dx: number, dy: number): ComponentSchema[] {
  if (dx === 0 && dy === 0) return nodes;
  for (const node of nodes) {
    node.left += dx;
    node.top += dy;
  }
  return nodes;
}

/**
 * 算粘贴位移：有世界锚点时把包围盒左上角对到锚点；否则用默认 +PASTE_OFFSET。
 */
export function pasteDelta(
  bounds: ClipboardPayload['bounds'],
  anchor: { x: number; y: number } | null
): { dx: number; dy: number } {
  if (anchor) {
    return { dx: anchor.x - bounds.left, dy: anchor.y - bounds.top };
  }
  return { dx: PASTE_OFFSET, dy: PASTE_OFFSET };
}
