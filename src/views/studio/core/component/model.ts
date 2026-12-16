/**
 * 组件库纯工具：子序、路径、克隆壳（文档 07 §3 / M10）。
 * 20260919-chenweihua
 */

import { cloneValue } from '../historySnapshot';
import type { ComponentSchema } from '../../types/schema';
import type { ComponentDef, ComponentLibrary } from '../../types/component';

/** 同父下稳定子序（含 hidden）：layoutOrder → zIndex → id。路径索引必须含隐藏层。 */
export function sortedChildrenOf(components: readonly ComponentSchema[], parentId: string): ComponentSchema[] {
  const kids = components.filter(c => c.parentId === parentId);
  kids.sort((a, b) => {
    const ao = a.layoutOrder ?? a.zIndex;
    const bo = b.layoutOrder ?? b.zIndex;
    if (ao !== bo) return ao - bo;
    if (a.zIndex !== b.zIndex) return a.zIndex - b.zIndex;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return kids;
}

/** 收集根及其全部子孙（含根） */
export function collectSubtree(components: readonly ComponentSchema[], rootId: string): ComponentSchema[] {
  const byParent = new Map<string, ComponentSchema[]>();
  for (const c of components) {
    if (!c.parentId) continue;
    const list = byParent.get(c.parentId);
    if (list) list.push(c);
    else byParent.set(c.parentId, [c]);
  }
  const byId = new Map<string, ComponentSchema>();
  for (const c of components) byId.set(c.id, c);
  const out: ComponentSchema[] = [];
  const stack = [rootId];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const id = stack.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    const node = byId.get(id);
    if (!node) continue;
    out.push(node);
    const kids = byParent.get(id);
    if (kids) {
      for (const k of kids) stack.push(k.id);
    }
  }
  return out;
}

/**
 * 选中集的「未列出的子孙」id（rootIds 自身不返回，多层子孙全部递归展开）。
 *
 * 为什么需要它：画布是平铺渲染（每个节点都是世界层的兄弟元素、left/top 存的是世界坐标），
 * 而 store 里只有「自动布局子树」会在父级几何变化时回流（reflowFromIds → dirtySubtreeIds
 * 只沿 autoLayout active 的祖先走）。于是移动一个容器时，它的普通（自由/绝对定位）子节点
 * 一个都不会跟着动 —— 多选拖动就表现为「不是一起移动，内容被甩在原地」。
 * 批量移动必须把这一层子孙也带上，才是刚体平移。
 *
 * 复杂度：一次建 children 表 + BFS，O(n)，每次拖拽起手只算一遍。
 * seen 初始含 rootIds，既保证不重复返回已选中的节点，也顺带兜住脏数据里的父子环。
 * 20261216-chenweihua
 */
export function collectDescendantIds(components: readonly ComponentSchema[], rootIds: readonly string[]): string[] {
  if (rootIds.length === 0) return [];
  const byParent = new Map<string, string[]>();
  let hasChild = false;
  for (const c of components) {
    if (!c.parentId) continue;
    hasChild = true;
    const list = byParent.get(c.parentId);
    if (list) list.push(c.id);
    else byParent.set(c.parentId, [c.id]);
  }
  // 整页没有任何父子关系：无需 BFS，直接给空数组（最常见的自由画布零开销）
  if (!hasChild) return [];
  const seen = new Set<string>(rootIds);
  const out: string[] = [];
  const stack = [...rootIds];
  while (stack.length > 0) {
    const kids = byParent.get(stack.pop() as string);
    if (!kids) continue;
    for (const kid of kids) {
      if (seen.has(kid)) continue;
      seen.add(kid);
      out.push(kid);
      stack.push(kid);
    }
  }
  return out;
}

/** 深拷贝节点（去掉实例字段，避免主树污染） */
export function cloneNodePlain(node: ComponentSchema): ComponentSchema {
  const copy = cloneValue(node);
  delete copy.componentId;
  delete copy.variantValues;
  delete copy.propValues;
  delete copy.overrides;
  return copy;
}

/** overrides 稳定哈希（缓存键） */
export function overridesHash(overrides: Record<string, Record<string, unknown>> | undefined): string {
  if (!overrides) return '';
  const keys = Object.keys(overrides).sort();
  let out = '';
  for (const k of keys) {
    out += k;
    out += ':';
    out += JSON.stringify(overrides[k]);
    out += ';';
  }
  return out;
}

export function findDef(library: ComponentLibrary, defId: string): ComponentDef | undefined {
  return library.defs.find(d => d.id === defId);
}

export function findDefByMain(library: ComponentLibrary, mainNodeId: string): ComponentDef | undefined {
  return library.defs.find(d => d.mainNodeId === mainNodeId);
}

/**
 * 主根到目标节点的索引路径。根自身为 ''；找不到返回 null。
 * 20260919-chenweihua
 */
export function pathFromRoot(components: readonly ComponentSchema[], rootId: string, targetId: string): string | null {
  if (rootId === targetId) return '';
  const byId = new Map<string, ComponentSchema>();
  for (const c of components) byId.set(c.id, c);
  if (!byId.has(rootId) || !byId.has(targetId)) return null;

  const chain: string[] = [];
  let cur: string | null | undefined = targetId;
  let guard = 0;
  while (cur && cur !== rootId && guard < 10000) {
    chain.push(cur);
    cur = byId.get(cur)?.parentId ?? null;
    guard += 1;
  }
  if (cur !== rootId) return null;
  chain.reverse();

  const parts: string[] = [];
  let parent = rootId;
  for (const id of chain) {
    const kids = sortedChildrenOf(components, parent);
    const idx = kids.findIndex(k => k.id === id);
    if (idx < 0) return null;
    parts.push(String(idx));
    parent = id;
  }
  return parts.join('/');
}

/** 虚拟展开节点 id：实例根 id + 路径 */
export function virtualNodeId(instanceId: string, path: string): string {
  return path === '' ? instanceId : `${instanceId}::${path}`;
}

/** 是否展开产生的虚拟子 id */
export function isVirtualInstanceChildId(id: string): boolean {
  return id.includes('::');
}

/** 虚拟子 → 实例根 id */
export function instanceIdFromVirtual(id: string): string {
  const i = id.indexOf('::');
  return i < 0 ? id : id.slice(0, i);
}

/**
 * 虚拟 id → 实例根 + override 路径（根自身 path=''）。
 * 20260923-chenweihua
 */
export function pathFromVirtualId(id: string): { instanceId: string; path: string } {
  const i = id.indexOf('::');
  if (i < 0) return { instanceId: id, path: '' };
  return { instanceId: id.slice(0, i), path: id.slice(i + 2) };
}
