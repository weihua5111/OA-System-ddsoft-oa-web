/**
 * 布局回流：签名短路 + 整页单遍求解写回（文档 07 §2.3 / M8）。
 *
 * 依赖：core/layout/solver、core/constraints/solver、core/text/wrapCached
 * 被依赖：stores/document
 * 约束：纯函数写回普通对象；调用方负责一次 markStruct。
 * 20260918-chenweihua / 20260919 文本量测按需
 */

import type { ComponentSchema } from '../../types/schema';
import { applyConstraints } from '../constraints/solver';
import { textBaselineOnly, wrapCached } from '../text/wrapCached';
import { type LayoutNodeInput, type LayoutPatch, solveAllLayouts } from './solver';
import { defaultConstraints, isAutoLayoutActive } from './types';

/** 几何签名：不变则跳过 markStruct（文档 07 §2.3.2） */
export function geometrySignature(
  nodes: readonly { id: string; left: number; top: number; width: number; height: number }[]
): string {
  let out = '';
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    if (i) out += '|';
    out += `${n.id}:${n.left},${n.top},${n.width},${n.height}`;
  }
  return out;
}

/** 哪些父需要子项 baseline（自身 cross=baseline） */
function parentsNeedingBaseline(components: readonly ComponentSchema[]): Set<string> {
  const set = new Set<string>();
  for (const c of components) {
    if (isAutoLayoutActive(c.autoLayout) && c.autoLayout!.cross === 'baseline') {
      set.add(c.id);
    }
  }
  return set;
}

/**
 * 文本固有尺寸：仅 hug 做完整 wrap；仅 baseline 父下的固定文本只取基线。
 * 20260919-chenweihua
 */
function textIntrinsicOf(
  c: ComponentSchema,
  baselineParents: Set<string>
): LayoutNodeInput['textIntrinsic'] | undefined {
  if (c.type !== 'text') return undefined;
  const hugH = c.sizeH === 'hug';
  const hugV = c.sizeV === 'hug';
  const needBaseline = Boolean(c.parentId && baselineParents.has(c.parentId));
  if (!hugH && !hugV && !needBaseline) return undefined;

  const style = c.style ?? {};
  const textStyle = {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing
  };

  if (!hugH && !hugV && needBaseline) {
    const baseline = textBaselineOnly(textStyle);
    return { width: c.width, height: c.height, baseline };
  }

  const text = typeof c.props?.text === 'string' ? c.props.text : '';
  const maxWidth = hugH ? undefined : c.width;
  const result = wrapCached({ text, style: textStyle, maxWidth });
  return {
    width: hugH ? result.width : c.width,
    height: hugV ? result.height : c.height,
    baseline: result.baseline
  };
}

/** ComponentSchema → 求解输入（缺省字段在 solver 内补齐） */
export function toLayoutInputs(components: readonly ComponentSchema[]): LayoutNodeInput[] {
  const baselineParents = parentsNeedingBaseline(components);
  const out: LayoutNodeInput[] = Array.from({ length: components.length });
  for (let i = 0; i < components.length; i += 1) {
    const c = components[i];
    const intrinsic = textIntrinsicOf(c, baselineParents);
    out[i] = {
      id: c.id,
      left: c.left,
      top: c.top,
      width: c.width,
      height: c.height,
      hidden: c.hidden,
      parentId: c.parentId,
      zIndex: c.zIndex,
      autoLayout: c.autoLayout,
      sizeH: c.sizeH,
      sizeV: c.sizeV,
      absolute: c.absolute,
      layoutOrder: c.layoutOrder,
      isText: c.type === 'text',
      textIntrinsic: intrinsic
    };
  }
  return out;
}

/** 把补丁写回节点；有任一几何变化返回 true */
export function applyLayoutPatches(components: ComponentSchema[], patches: readonly LayoutPatch[]): boolean {
  if (patches.length === 0) return false;
  const byId = new Map<string, ComponentSchema>();
  for (const c of components) byId.set(c.id, c);
  let changed = false;
  for (const p of patches) {
    const node = byId.get(p.id);
    if (!node) continue;
    if (node.left !== p.left || node.top !== p.top || node.width !== p.width || node.height !== p.height) {
      node.left = p.left;
      node.top = p.top;
      node.width = p.width;
      node.height = p.height;
      changed = true;
    }
  }
  return changed;
}

/**
 * 脏子树（文档 07 §2.3.1）：
 * - 种子始终入集（文本 hug 自解）
 * - 向上只冒泡经 active autoLayout 的祖先；遇非布局父即停（不牵连兄弟布局树）
 * - 对脏布局容器展开其全部子孙再求解
 * 20260919-chenweihua
 */
export function dirtySubtreeIds(components: readonly ComponentSchema[], seedIds: readonly string[]): Set<string> {
  const byId = new Map<string, ComponentSchema>();
  const parentOf = new Map<string, string | null>();
  const childrenOf = new Map<string, string[]>();
  for (const c of components) {
    byId.set(c.id, c);
    parentOf.set(c.id, c.parentId);
    if (!c.parentId) continue;
    const list = childrenOf.get(c.parentId);
    if (list) list.push(c.id);
    else childrenOf.set(c.parentId, [c.id]);
  }

  const dirty = new Set<string>();
  for (const seed of seedIds) {
    if (!parentOf.has(seed)) continue;
    dirty.add(seed);
    let cur: string | null | undefined = parentOf.get(seed) ?? null;
    let guard = 0;
    while (cur && parentOf.has(cur) && guard < 10000) {
      if (dirty.has(cur)) break;
      const node = byId.get(cur);
      if (!node || !isAutoLayoutActive(node.autoLayout)) break;
      dirty.add(cur);
      cur = parentOf.get(cur) ?? null;
      guard += 1;
    }
  }

  const subtree = new Set<string>();
  const stack: string[] = [];
  for (const id of dirty) {
    const node = byId.get(id);
    if (node && isAutoLayoutActive(node.autoLayout)) stack.push(id);
    else subtree.add(id);
  }
  while (stack.length > 0) {
    const id = stack.pop() as string;
    if (subtree.has(id)) continue;
    subtree.add(id);
    const kids = childrenOf.get(id);
    if (kids) {
      for (const kid of kids) stack.push(kid);
    }
  }
  return subtree;
}

/**
 * 从种子回流：只冒泡 autoLayout 祖先并解其脏子树。签名不变返回 false。
 * 删节点前须把其 parentId 放进种子（节点已不在数组里）。
 */
export function reflowFromIds(components: ComponentSchema[], seedIds: readonly string[]): boolean {
  if (components.length === 0 || seedIds.length === 0) return false;
  const subtree = dirtySubtreeIds(components, seedIds);
  if (subtree.size === 0) return false;

  const slice: ComponentSchema[] = [];
  for (const c of components) {
    if (subtree.has(c.id)) slice.push(c);
  }
  if (slice.length === 0) return false;

  const before = geometrySignature(slice);
  const patches = solveAllLayouts(toLayoutInputs(slice));
  if (patches.length === 0) return false;
  applyLayoutPatches(components, patches);
  return geometrySignature(slice) !== before;
}

/**
 * 整页回流（种子=全部节点）。新写入应走 reflowFromIds。
 */
export function reflowPage(components: ComponentSchema[]): boolean {
  if (components.length === 0) return false;
  const ids = Array.from({ length: components.length });
  for (let i = 0; i < components.length; i += 1) ids[i] = components[i].id;
  return reflowFromIds(components, ids);
}

/**
 * 父容器尺寸变化时，对非 autoLayout 容器的子项应用约束。
 * 子项几何按世界坐标存；先转本地再解，再写回世界坐标。
 * 仅宽高变化触发；纯平移跳过。调用前勿改写子项；oldBox 必须是改几何前的父盒子。
 */
export function applyParentResizeConstraints(
  parentAutoLayout: ComponentSchema['autoLayout'],
  children: readonly ComponentSchema[],
  oldBox: { left: number; top: number; width: number; height: number },
  newBox: { left: number; top: number; width: number; height: number }
): boolean {
  if (isAutoLayoutActive(parentAutoLayout)) return false;
  if (oldBox.width === newBox.width && oldBox.height === newBox.height) return false;
  if (children.length === 0) return false;

  let changed = false;
  for (const child of children) {
    if (child.hidden) continue;
    const local = {
      left: child.left - oldBox.left,
      top: child.top - oldBox.top,
      width: child.width,
      height: child.height
    };
    const next = applyConstraints(
      local,
      child.constraints ?? defaultConstraints(),
      { width: oldBox.width, height: oldBox.height },
      { width: newBox.width, height: newBox.height }
    );
    const worldLeft = newBox.left + next.left;
    const worldTop = newBox.top + next.top;
    if (
      child.left !== worldLeft ||
      child.top !== worldTop ||
      child.width !== next.width ||
      child.height !== next.height
    ) {
      child.left = worldLeft;
      child.top = worldTop;
      child.width = next.width;
      child.height = next.height;
      changed = true;
    }
  }
  return changed;
}

/** 收集直接子节点（O(n)，一页一次） */
export function listDirectChildren(components: readonly ComponentSchema[], parentId: string): ComponentSchema[] {
  const out: ComponentSchema[] = [];
  for (const c of components) {
    if (c.parentId === parentId) out.push(c);
  }
  return out;
}

/** 外观 patch 是否影响文本量测 / baseline（仅这些才应触发 reflow） */
export function stylePatchNeedsLayoutReflow(patch: Record<string, unknown>): boolean {
  return (
    'fontFamily' in patch ||
    'fontSize' in patch ||
    'fontWeight' in patch ||
    'fontStyle' in patch ||
    'lineHeight' in patch ||
    'letterSpacing' in patch ||
    'textCase' in patch ||
    'paragraphSpacing' in patch
  );
}
