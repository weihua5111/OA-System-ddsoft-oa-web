/**
 * 变体命名解析与组件集匹配（文档 07 §3.3 / M10 二期）。
 *
 * 命名：`名称/轴1=值1, 轴2=值2`。解析失败视为无轴。
 * 20260919-chenweihua
 */

import type { ComponentDef, ComponentLibrary, ComponentSetDef } from '../../types/component';

export interface ParsedVariantName {
  base: string;
  axes: Record<string, string>;
}

/** 从组件名拆出基名与轴值。无 `/` 或无 `=` 时 axes 为空。 */
export function parseVariantName(name: string): ParsedVariantName {
  const slash = name.indexOf('/');
  if (slash < 0) return { base: name.trim(), axes: {} };
  const base = name.slice(0, slash).trim();
  const axes: Record<string, string> = {};
  for (const part of name.slice(slash + 1).split(',')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key && value) axes[key] = value;
  }
  return { base, axes };
}

/** 汇总成员轴。值按首次出现顺序，不排序，避免 UI 跳动。 */
export function collectVariantAxes(defs: readonly ComponentDef[]): Record<string, string[]> {
  const order = new Map<string, string[]>();
  for (const def of defs) {
    const { axes } = parseVariantName(def.name);
    for (const [key, value] of Object.entries(axes)) {
      const list = order.get(key) ?? [];
      if (!list.includes(value)) list.push(value);
      order.set(key, list);
    }
  }
  const out: Record<string, string[]> = {};
  for (const [key, list] of order) out[key] = list;
  return out;
}

export function buildComponentSet(id: string, name: string, defs: readonly ComponentDef[]): ComponentSetDef {
  return {
    id,
    name,
    variantAxes: collectVariantAxes(defs),
    layout: { gap: 16, pad: 16 }
  };
}

/**
 * 按实例 variantValues 在同一组件集里找主组件。
 * 未给出的轴沿用当前 def 自己的命名；找不到则回退 def。
 */
export function resolveVariantDef(
  library: ComponentLibrary,
  def: ComponentDef,
  variantValues: Record<string, string> | undefined
): ComponentDef {
  if (!def.setId || !variantValues || Object.keys(variantValues).length === 0) return def;
  const own = parseVariantName(def.name).axes;
  const wanted = { ...own, ...variantValues };
  const members = library.defs.filter(item => item.setId === def.setId);
  const hit = members.find(item => {
    const axes = parseVariantName(item.name).axes;
    return Object.keys(wanted).every(key => axes[key] === wanted[key]);
  });
  return hit ?? def;
}
