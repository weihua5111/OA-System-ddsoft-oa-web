/**
 * 实例 override 合并 / 清理（文档 07 §3.2 / P2-T32-01）。
 *
 * 依赖：types/schema、model（虚子路径）
 * 被依赖：expand（白名单）、stores/document（写路径）
 * 约束：只认 OVERRIDE_KEYS；style/props 浅合并；空路径删掉。
 * 20260923-chenweihua
 */

import type { ComponentSchema } from '../../types/schema';
import { instanceIdFromVirtual, isVirtualInstanceChildId, pathFromVirtualId } from './model';

/** 允许写入 override 的字段（文档 07 §3.2） */
export const OVERRIDE_KEYS = new Set([
  'width',
  'height',
  'radius',
  'opacity',
  'hidden',
  'name',
  'style',
  'props',
  'componentId'
]);

export function isOverrideKey(key: string): boolean {
  return OVERRIDE_KEYS.has(key);
}

/** 写入目标：实例某路径，或普通实节点 */
export type OverrideWriteTarget =
  { kind: 'override'; instance: ComponentSchema; path: string } | { kind: 'plain'; node: ComponentSchema };

/**
 * 解析选中 id 的写入目标。
 * 虚子 → 实例壳 + 路径；实例根 → 壳 + ''；普通节点 → plain。
 * 20260923-chenweihua
 */
export function resolveOverrideWriteTarget(
  id: string,
  pageComponents: readonly ComponentSchema[]
): OverrideWriteTarget | null {
  if (isVirtualInstanceChildId(id)) {
    const { instanceId, path } = pathFromVirtualId(id);
    const instance = pageComponents.find(n => n.id === instanceId);
    if (!instance?.componentId) return null;
    return { kind: 'override', instance, path };
  }
  const node = pageComponents.find(n => n.id === id);
  if (!node) return null;
  if (node.componentId) return { kind: 'override', instance: node, path: '' };
  return { kind: 'plain', node };
}

/**
 * 合并实例某路径的 override 字段。
 * style / props 与已有 diff 浅合并；其余键覆盖。
 * @returns 是否写入了有效字段
 */
export function mergeInstanceOverride(
  instance: ComponentSchema,
  path: string,
  patch: Record<string, unknown>
): boolean {
  if (!instance.componentId) return false;
  const incoming: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (!OVERRIDE_KEYS.has(key) || value === undefined) continue;
    incoming[key] = value;
  }
  if (Object.keys(incoming).length === 0) return false;

  const overrides: Record<string, Record<string, unknown>> = { ...(instance.overrides ?? {}) };
  const prev: Record<string, unknown> = { ...(overrides[path] ?? {}) };

  if (incoming.style && typeof incoming.style === 'object' && !Array.isArray(incoming.style)) {
    const prevStyle =
      prev.style && typeof prev.style === 'object' && !Array.isArray(prev.style)
        ? (prev.style as Record<string, unknown>)
        : {};
    prev.style = { ...prevStyle, ...(incoming.style as Record<string, unknown>) };
    delete incoming.style;
  }
  if (incoming.props && typeof incoming.props === 'object' && !Array.isArray(incoming.props)) {
    const prevProps =
      prev.props && typeof prev.props === 'object' && !Array.isArray(prev.props)
        ? (prev.props as Record<string, unknown>)
        : {};
    prev.props = { ...prevProps, ...(incoming.props as Record<string, unknown>) };
    delete incoming.props;
  }
  Object.assign(prev, incoming);

  if (Object.keys(prev).length === 0) {
    Reflect.deleteProperty(overrides, path);
  } else {
    overrides[path] = prev;
  }
  instance.overrides = overrides;
  return true;
}

/** 删掉某路径全部 override；无则 false */
export function clearOverridePath(instance: ComponentSchema, path: string): boolean {
  if (!instance.overrides || !(path in instance.overrides)) return false;
  const next = { ...instance.overrides };
  Reflect.deleteProperty(next, path);
  instance.overrides = next;
  return true;
}

/**
 * 删掉某路径上的指定顶层字段（style/opacity 等整键）。
 * styleKeys 非空时只剥 style 内子键；否则删整个 style。20260923-chenweihua
 */
export function clearOverrideFields(
  instance: ComponentSchema,
  path: string,
  keys: readonly string[],
  styleKeys?: readonly string[]
): boolean {
  const cur = instance.overrides?.[path];
  if (!cur || keys.length === 0) return false;
  const next: Record<string, unknown> = { ...cur };
  let changed = false;

  for (const key of keys) {
    if (key === 'style' && styleKeys && styleKeys.length > 0) {
      const st = next.style;
      if (!st || typeof st !== 'object' || Array.isArray(st)) continue;
      const styleNext = { ...(st as Record<string, unknown>) };
      let styleChanged = false;
      for (const sk of styleKeys) {
        if (sk in styleNext) {
          Reflect.deleteProperty(styleNext, sk);
          styleChanged = true;
        }
      }
      if (!styleChanged) continue;
      changed = true;
      if (Object.keys(styleNext).length === 0) delete next.style;
      else next.style = styleNext;
      continue;
    }
    if (key in next) {
      Reflect.deleteProperty(next, key);
      changed = true;
    }
  }

  if (!changed) return false;
  if (Object.keys(next).length === 0) return clearOverridePath(instance, path);
  instance.overrides = { ...instance.overrides!, [path]: next };
  return true;
}

/** 实例是否有任何覆盖（复位按钮可用性） */
export function instanceHasOverrides(instance: ComponentSchema): boolean {
  const ov = instance.overrides;
  if (!ov) return false;
  for (const key of Object.keys(ov)) {
    const fields = ov[key];
    if (fields && Object.keys(fields).length > 0) return true;
  }
  return false;
}

/** 某路径是否有覆盖 */
export function pathHasOverrides(instance: ComponentSchema, path: string): boolean {
  const fields = instance.overrides?.[path];
  return Boolean(fields && Object.keys(fields).length > 0);
}

/** 从选中 id 列表抽出涉及的实例壳 id（虚子归根）。20260923-chenweihua */
export function shellIdsFromSelection(ids: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const shellId = isVirtualInstanceChildId(id) ? instanceIdFromVirtual(id) : id;
    if (seen.has(shellId)) continue;
    seen.add(shellId);
    out.push(shellId);
  }
  return out;
}
