/**
 * 锁定/隐藏层级传播（文档 11 P1-T26-04 / §7.1 2.32）。
 *
 * 隐藏：祖先 hidden → 子树不渲染、不命中、不对齐（不改写子节点 hidden 字段）。
 * 锁定：祖先 locked → 子树画布不可选但仍可见；自身 locked → 可选中、不可拖放缩。
 *
 * 一次 O(n) 建表，命中/渲染/进退共用。20260922-chenweihua
 */

import type { ComponentSchema } from '../types/schema';

export interface InheritState {
  /** 自身或祖先 hidden */
  effectiveHidden: boolean;
  /** 因祖先 locked 而不可画布选中（不含自身 locked） */
  selectBlocked: boolean;
  /** 自身或祖先 locked → 不可拖/缩放/旋转/就地编辑 */
  dragBlocked: boolean;
}

const ROOT: InheritState = {
  effectiveHidden: false,
  selectBlocked: false,
  dragBlocked: false
};

/**
 * 按 parentId 树计算每节点继承态。缺父或环时按根处理，避免死循环。
 */
export function buildInheritMap(nodes: readonly ComponentSchema[]): Map<string, InheritState> {
  const byId = new Map<string, ComponentSchema>();
  for (const node of nodes) byId.set(node.id, node);

  const out = new Map<string, InheritState>();
  const visiting = new Set<string>();

  function resolve(id: string): InheritState {
    const cached = out.get(id);
    if (cached) return cached;
    if (visiting.has(id)) return ROOT;
    visiting.add(id);

    const node = byId.get(id);
    if (!node) {
      visiting.delete(id);
      out.set(id, ROOT);
      return ROOT;
    }

    const parentId = node.parentId;
    const parent = parentId && byId.has(parentId) ? resolve(parentId) : ROOT;
    const parentNode = parentId ? byId.get(parentId) : undefined;

    const selectBlocked = parent.selectBlocked || Boolean(parentNode?.locked);
    const state: InheritState = {
      effectiveHidden: Boolean(node.hidden) || parent.effectiveHidden,
      selectBlocked,
      // 父 dragBlocked 已含祖先 locked；selectBlocked 再兜一层
      dragBlocked: Boolean(node.locked) || parent.dragBlocked || selectBlocked
    };

    visiting.delete(id);
    out.set(id, state);
    return state;
  }

  for (const node of nodes) resolve(node.id);
  return out;
}

export function inheritOf(
  map: Map<string, InheritState>,
  id: string
): InheritState {
  return map.get(id) ?? ROOT;
}
