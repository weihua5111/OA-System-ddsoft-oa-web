/**
 * 组件循环引用检测（文档 11 §7.65 / P2-T32-03）。
 *
 * 依赖：model、variant
 * 被依赖：stores/document（嵌套/交换拦截）、expand（安全网已有 visiting）
 * 约束：纯函数；嵌套 B 进 A 的主树会成环，当且仅当 B≡A 或从 B 沿实例边能到达 A。
 * 20260923-chenweihua
 */

import type { ComponentDef, ComponentLibrary } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';
import { collectSubtree, findDef, findDefByMain } from './model';
import { resolveVariantDef } from './variant';

export type MainPageResolver = (def: ComponentDef) => readonly ComponentSchema[];

const REACH_MAX = 64;

/**
 * 从 nodeId 向上找所属主组件定义（含自身是主根）。
 * 20260923-chenweihua
 */
export function findOwningDef(
  library: ComponentLibrary,
  components: readonly ComponentSchema[],
  nodeId: string
): ComponentDef | undefined {
  const byId = new Map<string, ComponentSchema>();
  for (let i = 0; i < components.length; i += 1) byId.set(components[i]!.id, components[i]!);
  let cur: string | null | undefined = nodeId;
  let guard = 0;
  while (cur && guard < 10_000) {
    const hit = findDefByMain(library, cur);
    if (hit) return hit;
    cur = byId.get(cur)?.parentId ?? null;
    guard += 1;
  }
  return undefined;
}

/**
 * 从 fromDefId 沿「主树内实例 → 目标 def」边能否到达 targetDefId。
 */
export function canReachDef(
  library: ComponentLibrary,
  fromDefId: string,
  targetDefId: string,
  resolveMainPage: MainPageResolver,
  visiting: Set<string> = new Set(),
  depth = 0
): boolean {
  if (fromDefId === targetDefId) return true;
  if (depth >= REACH_MAX || visiting.has(fromDefId)) return false;
  visiting.add(fromDefId);
  const def = findDef(library, fromDefId);
  if (!def) return false;
  const resolved = resolveVariantDef(library, def, undefined);
  const host = resolveMainPage(resolved);
  const tree = collectSubtree(host, resolved.mainNodeId);
  for (let i = 0; i < tree.length; i += 1) {
    const node = tree[i]!;
    if (!node.componentId) continue;
    const childDef = findDef(library, node.componentId);
    if (!childDef) continue;
    const childResolved = resolveVariantDef(library, childDef, node.variantValues);
    if (canReachDef(library, childResolved.id, targetDefId, resolveMainPage, visiting, depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * 把 nestedDefId 的实例放进 hostDefId 的主树，是否形成环。
 */
export function wouldCreateCycle(
  library: ComponentLibrary,
  hostDefId: string,
  nestedDefId: string,
  resolveMainPage: MainPageResolver
): boolean {
  if (hostDefId === nestedDefId) return true;
  return canReachDef(library, nestedDefId, hostDefId, resolveMainPage);
}

/**
 * 环路径（def id 列表，含首尾 host）。无环返回 null。
 */
export function findCyclePath(
  library: ComponentLibrary,
  hostDefId: string,
  nestedDefId: string,
  resolveMainPage: MainPageResolver
): string[] | null {
  if (hostDefId === nestedDefId) return [hostDefId, hostDefId];
  if (!canReachDef(library, nestedDefId, hostDefId, resolveMainPage)) return null;
  const path: string[] = [hostDefId, nestedDefId];
  const visiting = new Set<string>([nestedDefId]);
  let cur = nestedDefId;
  for (let depth = 0; depth < REACH_MAX; depth += 1) {
    if (cur === hostDefId) {
      path.push(hostDefId);
      return path;
    }
    const def = findDef(library, cur);
    if (!def) break;
    const resolved = resolveVariantDef(library, def, undefined);
    const host = resolveMainPage(resolved);
    let next: string | null = null;
    for (const node of collectSubtree(host, resolved.mainNodeId)) {
      if (!node.componentId) continue;
      const childDef = findDef(library, node.componentId);
      if (!childDef) continue;
      const childId = resolveVariantDef(library, childDef, node.variantValues).id;
      if (visiting.has(childId) && childId !== hostDefId) continue;
      if (childId === hostDefId || canReachDef(library, childId, hostDefId, resolveMainPage, new Set(visiting))) {
        next = childId;
        break;
      }
    }
    if (!next) break;
    path.push(next);
    visiting.add(next);
    cur = next;
  }
  if (path[path.length - 1] !== hostDefId) path.push(hostDefId);
  return path;
}

/** 人类可读环描述 */
export function formatCycleMessage(
  library: ComponentLibrary,
  hostDefId: string,
  nestedDefId: string,
  resolveMainPage: MainPageResolver
): string {
  const path = findCyclePath(library, hostDefId, nestedDefId, resolveMainPage);
  if (!path || path.length === 0) return '检测到组件循环引用';
  const names = path.map(id => findDef(library, id)?.name ?? id);
  return `循环引用：${names.join(' → ')}`;
}

/**
 * 若将 child（实例）挂到 newParentId 下会成环，返回提示文案；否则 null。
 */
export function nestCycleMessage(
  library: ComponentLibrary,
  components: readonly ComponentSchema[],
  child: ComponentSchema,
  newParentId: string | null | undefined,
  resolveMainPage: MainPageResolver
): string | null {
  if (!child.componentId || !newParentId) return null;
  const hostDef = findOwningDef(library, components, newParentId);
  if (!hostDef) return null;
  const nested = findDef(library, child.componentId);
  if (!nested) return null;
  const nestedId = resolveVariantDef(library, nested, child.variantValues).id;
  if (!wouldCreateCycle(library, hostDef.id, nestedId, resolveMainPage)) return null;
  return formatCycleMessage(library, hostDef.id, nestedId, resolveMainPage);
}
