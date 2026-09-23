/**
 * 节点数据绑定 / 条件渲染解析（文档 10 §8.3–8.4 / P2-T33-01）。
 * 纯函数；预览写 NodeRuntimeOverride，编辑态可算 mock 徽标。
 * 20260923-chenweihua
 */

import type { DataBinding, RenderCondition } from '../../types/datasource';
import type { ComponentSchema } from '../../types/schema';
import type { NodeRuntimeOverride } from '../event/actions';
import { type DataRoots, evalDataBool, evalDataExpression, toDisplayScalar } from './expression';

export interface BindingResolveResult {
  /** 合并进运行期覆写 */
  override: NodeRuntimeOverride;
  /** prop 键 → 求值结果（预览暂只消费 content→text） */
  props: Record<string, unknown>;
  /** style 键 → 求值结果（一期挂结果，渲染层二期消费） */
  style: Record<string, unknown>;
  errors: string[];
}

/**
 * 对单节点求值全部绑定。content 写 override.text（与 setText 动作同通道）。
 * 20260923-chenweihua
 */
export function resolveNodeBindings(
  node: ComponentSchema,
  roots: DataRoots
): BindingResolveResult {
  const override: NodeRuntimeOverride = {};
  const props: Record<string, unknown> = {};
  const style: Record<string, unknown> = {};
  const errors: string[] = [];
  const list = node.bindings;
  if (!list?.length) return { override, props, style, errors };

  for (const binding of list) {
    const r = evalDataExpression(binding.expression, roots);
    if (!r.ok) {
      errors.push(`${binding.key}: ${r.reason}`);
      continue;
    }
    applyBinding(binding, r.value, override, props, style);
  }
  return { override, props, style, errors };
}

function applyBinding(
  binding: DataBinding,
  value: unknown,
  override: NodeRuntimeOverride,
  props: Record<string, unknown>,
  style: Record<string, unknown>
): void {
  if (binding.target === 'content') {
    // 文本内容统一走 text 覆写；key 缺省 text
    const key = binding.key || 'text';
    if (key === 'text' || key === 'content') override.text = toDisplayScalar(value);
    else props[key] = value;
    return;
  }
  if (binding.target === 'prop') {
    props[binding.key] = value;
    if (binding.key === 'text') override.text = toDisplayScalar(value);
    if (binding.key === 'src' || binding.key === 'url') override.imageUrl = toDisplayScalar(value);
    return;
  }
  style[binding.key] = value;
  if (binding.key === 'opacity') {
    const n = typeof value === 'number' ? value : Number(value);
    if (Number.isFinite(n)) override.opacity = Math.max(0, Math.min(1, n));
  }
}

/**
 * 条件渲染效果。满足 = 无动作；不满足按 fallback。
 * remove/hide → hidden；placeholder → 保留可见并写占位文案。
 * 20260923-chenweihua
 */
export function resolveConditionEffect(
  condition: RenderCondition | undefined,
  roots: DataRoots
): { hidden: boolean; placeholderText?: string } {
  if (!condition?.expression?.trim()) return { hidden: false };
  const ok = evalDataBool(condition.expression, roots);
  if (ok) return { hidden: false };
  if (condition.fallback === 'placeholder') {
    return { hidden: false, placeholderText: '—' };
  }
  return { hidden: true };
}

/** @deprecated 用 resolveConditionEffect；保留布尔封装 */
export function resolveConditionHidden(condition: RenderCondition | undefined, roots: DataRoots): boolean {
  return resolveConditionEffect(condition, roots).hidden;
}

/** 批量：为页内节点生成覆写 map（仅有绑定或条件的节点）。20260923-chenweihua */
export function resolvePageDataOverrides(
  nodes: readonly ComponentSchema[],
  roots: DataRoots
): Map<string, NodeRuntimeOverride> {
  const map = new Map<string, NodeRuntimeOverride>();
  for (const node of nodes) {
    const hasBind = Boolean(node.bindings?.length);
    const hasCond = Boolean(node.condition?.expression?.trim());
    if (!hasBind && !hasCond) continue;
    const { override } = resolveNodeBindings(node, roots);
    if (hasCond) {
      const effect = resolveConditionEffect(node.condition, roots);
      if (effect.hidden) override.hidden = true;
      else if (effect.placeholderText !== undefined) {
        override.text = effect.placeholderText;
      }
    }
    if (Object.keys(override).length) map.set(node.id, override);
  }
  return map;
}
