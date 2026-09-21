/**
 * 组件操作纯函数：创建定义 / 实例壳（文档 07 §3.6 / M10）。
 * 20260919-chenweihua
 */

import type { ComponentDef, ComponentLibrary } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';
import { nextId } from '../id';
import { cloneNodePlain, collectSubtree, findDefByMain } from './model';

export type CreateComponentResult = { ok: true; def: ComponentDef } | { ok: false; reason: string; def?: ComponentDef };

/**
 * 从单根（含子孙）创建主组件定义。不改节点几何。
 */
export function createComponentDef(
  library: ComponentLibrary,
  components: readonly ComponentSchema[],
  rootId: string,
  name?: string
): CreateComponentResult {
  const root = components.find(c => c.id === rootId);
  if (!root) return { ok: false, reason: '节点不存在' };
  if (root.componentId) return { ok: false, reason: '实例不能再创建为组件' };
  const existing = findDefByMain(library, rootId);
  if (existing) return { ok: false, reason: '已是主组件', def: existing };

  const now = Date.now();
  const def: ComponentDef = {
    id: nextId('cmp'),
    name: name?.trim() || root.name || '组件',
    mainNodeId: rootId,
    setId: null,
    properties: [],
    createdAt: now,
    updatedAt: now,
    structureVersion: 1
  };
  return { def, ok: true };
}

/** 多选时是否同一棵子树的唯一根（选中集合恰好覆盖该根子树或仅根） */
export function resolveComponentRoot(
  components: readonly ComponentSchema[],
  selectedIds: readonly string[]
): string | null {
  if (selectedIds.length === 0) return null;
  if (selectedIds.length === 1) return selectedIds[0];

  const idSet = new Set(selectedIds);
  // 候选根：选中且其 parent 不在选中集
  const roots = selectedIds.filter(id => {
    const n = components.find(c => c.id === id);
    return n && (!n.parentId || !idSet.has(n.parentId));
  });
  if (roots.length !== 1) return null;
  const rootId = roots[0];
  const subtree = collectSubtree(components, rootId);
  // 选中必须是子树的子集，且根必选
  if (!idSet.has(rootId)) return null;
  for (const id of selectedIds) {
    if (!subtree.some(n => n.id === id)) return null;
  }
  return rootId;
}

/**
 * 创建实例壳：拷贝主根外观/尺寸，挂 componentId；不含子孙（由展开补）。
 */
export function buildInstanceShell(
  mainRoot: ComponentSchema,
  defId: string,
  at: { left: number; top: number }
): ComponentSchema {
  const shell = cloneNodePlain(mainRoot);
  shell.id = nextId(mainRoot.type.slice(0, 3) || 'n');
  shell.left = at.left;
  shell.top = at.top;
  shell.parentId = null;
  shell.groupId = null;
  shell.componentId = defId;
  shell.overrides = {};
  shell.name = mainRoot.name;
  return shell;
}

export function swapInstanceComponent(instance: ComponentSchema, nextDefId: string): void {
  instance.componentId = nextDefId;
  instance.overrides = {};
  instance.variantValues = undefined;
  instance.propValues = undefined;
}

export function resetInstanceOverrides(instance: ComponentSchema): void {
  instance.overrides = {};
  instance.propValues = undefined;
}
