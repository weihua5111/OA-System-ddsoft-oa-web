/**
 * 20260918-chenweihua
 * 图层树纯函数：扁平缩进行、循环检测、拖拽落点改父与同级 zIndex（文档 06 §6.2 / 17 N2）。
 *
 * 依赖：types/schema
 * 被依赖：useLayerActions、LayerTree、单测
 * 约束：
 *   1. 树是扁平列表 + depth，不做真嵌套 DOM；
 *   2. UI 自上而下 = 同级 zIndex 从高到低（最上最前）；
 *   3. 禁止把节点挂到自身子孙上。
 */

import type { ComponentSchema, ComponentType } from '../types';

/** 可挂子节点的容器类型（文档 06 / 素材 layout） */
const CONTAINER_TYPES = new Set<ComponentType>(['frame', 'group', 'scroll', 'modal']);

export interface LayerRow {
  id: string;
  depth: number;
  node: ComponentSchema;
}

export interface LayerFlatDragOptions {
  movedId: string;
  /** Alt 拖到上一行容器内部 */
  nestIntoPrev?: boolean;
}

export function isLayerContainer(node: ComponentSchema): boolean {
  return CONTAINER_TYPES.has(node.type);
}

/** parentId → 子节点（同级按 zIndex 降序，与面板展示一致） */
function childrenMap(components: ComponentSchema[]): Map<string | null, ComponentSchema[]> {
  const map = new Map<string | null, ComponentSchema[]>();
  for (const node of components) {
    const key = node.parentId ?? null;
    const list = map.get(key);
    if (list) list.push(node);
    else map.set(key, [node]);
  }
  for (const list of map.values()) {
    list.sort((a, b) => b.zIndex - a.zIndex);
  }
  return map;
}

/**
 * 当前页组件 → 扁平缩进行。
 * 孤儿（parent 不存在）当根处理，避免坏数据整树消失。
 */
export function buildLayerRows(components: ComponentSchema[]): LayerRow[] {
  if (components.length === 0) return [];
  const ids = new Set(components.map(c => c.id));
  const map = childrenMap(components);
  const roots: ComponentSchema[] = [];
  const seenRoot = new Set<string>();
  for (const node of map.get(null) ?? []) {
    roots.push(node);
    seenRoot.add(node.id);
  }
  for (const node of components) {
    if (node.parentId && !ids.has(node.parentId) && !seenRoot.has(node.id)) {
      roots.push(node);
      seenRoot.add(node.id);
    }
  }
  roots.sort((a, b) => b.zIndex - a.zIndex);

  const rows: LayerRow[] = [];
  const walk = (nodes: ComponentSchema[], depth: number) => {
    for (const node of nodes) {
      rows.push({ id: node.id, depth, node });
      const kids = map.get(node.id);
      if (kids && kids.length > 0) walk(kids, depth + 1);
    }
  };
  walk(roots, 0);
  return rows;
}

/** candidateId 是否为 ancestorId 的子孙（含多级） */
export function isLayerDescendant(components: ComponentSchema[], ancestorId: string, candidateId: string): boolean {
  if (ancestorId === candidateId) return true;
  const byId = new Map(components.map(c => [c.id, c]));
  let current = byId.get(candidateId);
  const guard = new Set<string>();
  while (current?.parentId) {
    if (current.parentId === ancestorId) return true;
    if (guard.has(current.parentId)) return false;
    guard.add(current.parentId);
    current = byId.get(current.parentId);
  }
  return false;
}

/** 根据上一行与 Alt 语义解析新 parentId */
export function resolveDragParent(
  components: ComponentSchema[],
  movedId: string,
  opts: { prev?: ComponentSchema; nestIntoPrev: boolean }
): string | null {
  const { prev, nestIntoPrev } = opts;
  if (!prev) return null;
  if (nestIntoPrev && isLayerContainer(prev) && !isLayerDescendant(components, movedId, prev.id)) {
    return prev.id;
  }
  const parent = prev.parentId ?? null;
  if (parent && isLayerDescendant(components, movedId, parent)) return null;
  return parent;
}

/** 按扁平视觉序重刷各同级 zIndex（越前越大） */
function reindexByVisualOrder(components: ComponentSchema[], orderedIds: string[]): boolean {
  const byId = new Map(components.map(c => [c.id, c]));
  const groups = new Map<string | null, ComponentSchema[]>();
  for (const id of orderedIds) {
    const node = byId.get(id);
    if (!node) {
      // 缺 id 时跳过该项，避免坏序拖垮整页
    } else {
      const key = node.parentId ?? null;
      const list = groups.get(key);
      if (list) list.push(node);
      else groups.set(key, [node]);
    }
  }
  let changed = false;
  for (const group of groups.values()) {
    const n = group.length;
    for (let index = 0; index < n; index += 1) {
      const z = n - index;
      if (group[index].zIndex !== z) {
        group[index].zIndex = z;
        changed = true;
      }
    }
  }
  return changed;
}

/**
 * 按扁平拖拽后的 id 序重写 moved 的 parentId，并按视觉序重刷各同级 zIndex。
 * @returns 是否发生结构/顺序变更
 */
export function applyLayerFlatDrag(
  components: ComponentSchema[],
  orderedIds: string[],
  options: LayerFlatDragOptions
): boolean {
  if (components.length === 0 || orderedIds.length !== components.length) return false;
  const byId = new Map(components.map(c => [c.id, c]));
  const moved = byId.get(options.movedId);
  if (!moved) return false;
  const movedIdx = orderedIds.indexOf(options.movedId);
  if (movedIdx < 0) return false;

  const prevId = movedIdx > 0 ? orderedIds[movedIdx - 1] : null;
  const prev = prevId ? byId.get(prevId) : undefined;
  const nextParent = resolveDragParent(components, options.movedId, {
    prev,
    nestIntoPrev: Boolean(options.nestIntoPrev)
  });

  let changed = moved.parentId !== nextParent;
  moved.parentId = nextParent;
  if (reindexByVisualOrder(components, orderedIds)) changed = true;
  return changed;
}
