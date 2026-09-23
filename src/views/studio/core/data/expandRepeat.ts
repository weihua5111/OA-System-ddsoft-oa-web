/**
 * 预览态列表渲染展开（文档 10 §8.5 / P2-T33-01）。
 * 编辑器不调用；结果不写回 schema。id 后缀 #r{i} 与组件虚子 :: 隔离。
 * 20260923-chenweihua
 */

import { clampRepeatLimit, type RepeatConfig } from '../../types/datasource';
import type { ComponentSchema } from '../../types/schema';
import { cloneValue } from '../historySnapshot';
import { collectSubtree } from '../component/model';
import { type DataRoots, evalDataExpression } from './expression';
import { resolveNodeBindings } from './resolveBinding';

const REPEAT_GAP = 8;

/** 预览循环克隆 id：base#r0 / base#r1… */
export function repeatCloneId(baseId: string, index: number): string {
  return `${baseId}#r${index}`;
}

export function isRepeatCloneId(id: string): boolean {
  return /#r\d+$/.test(id);
}

/** 从克隆 id 还原模板 id。20260923-chenweihua */
export function templateIdFromRepeatClone(id: string): string {
  const m = /^(.*)#r\d+$/.exec(id);
  return m ? m[1]! : id;
}

function bakeBindings(node: ComponentSchema, roots: DataRoots): void {
  if (!node.bindings?.length) return;
  const { override, props } = resolveNodeBindings(node, roots);
  if (override.text !== undefined) {
    node.props = { ...node.props, text: override.text };
  }
  if (override.imageUrl !== undefined) {
    node.props = { ...node.props, src: override.imageUrl, url: override.imageUrl };
  }
  if (Object.keys(props).length) {
    node.props = { ...node.props, ...props };
  }
  // 已烘焙，避免二次覆写串味
  delete node.bindings;
}

/**
 * 把带 repeat 的子树展开为 N 份克隆（纵向堆叠）。
 * 无 repeat / 源非数组 / 空数组 → 去掉该子树（不渲染模板本体）。
 * 20260923-chenweihua
 */
export function expandRepeatsForPreview(
  nodes: readonly ComponentSchema[],
  roots: DataRoots
): ComponentSchema[] {
  const byId = new Map(nodes.map(n => [n.id, n]));
  const consumed = new Set<string>();
  const out: ComponentSchema[] = [];

  for (const node of nodes) {
    if (consumed.has(node.id)) continue;
    const cfg = node.repeat;
    if (!cfg?.source?.trim()) {
      out.push(node);
      continue;
    }
    const subtree = collectSubtree(nodes, node.id);
    for (const n of subtree) consumed.add(n.id);

    const clones = expandOneRepeat(subtree, node, cfg, roots);
    for (const c of clones) out.push(c);
  }

  // 保持相对 z 序：按原 zIndex，同批克隆递增
  out.sort((a, b) => a.zIndex - b.zIndex || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  void byId;
  return out;
}

function expandOneRepeat(
  subtree: readonly ComponentSchema[],
  root: ComponentSchema,
  cfg: RepeatConfig,
  roots: DataRoots
): ComponentSchema[] {
  const evaluated = evalDataExpression(cfg.source, roots);
  if (!evaluated.ok || !Array.isArray(evaluated.value)) return [];
  const list = evaluated.value as unknown[];
  const limit = clampRepeatLimit(cfg.limit);
  const count = Math.min(list.length, limit);
  if (count === 0) return [];

  const itemName = cfg.itemName.trim() || 'item';
  const indexName = cfg.indexName.trim() || 'index';
  const stride = Math.max(1, root.height) + REPEAT_GAP;
  const result: ComponentSchema[] = [];

  for (let i = 0; i < count; i += 1) {
    const idMap = new Map<string, string>();
    for (const n of subtree) idMap.set(n.id, repeatCloneId(n.id, i));

    const dy = i * stride;
    const itemRoots: Record<string, unknown> = {
      ...roots,
      [itemName]: list[i],
      [indexName]: i
    };

    for (const src of subtree) {
      const clone = cloneValue(src) as ComponentSchema;
      clone.id = idMap.get(src.id)!;
      if (src.parentId && idMap.has(src.parentId)) {
        clone.parentId = idMap.get(src.parentId)!;
      }
      clone.top = src.top + dy;
      clone.zIndex = src.zIndex + i;
      // 克隆不再带循环，避免二次展开
      delete clone.repeat;
      bakeBindings(clone, itemRoots);
      result.push(clone);
    }
  }
  return result;
}
