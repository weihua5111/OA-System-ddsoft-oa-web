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

/** 一次几何写回的记录：节点本身 + 写回前的盒子，调用方据此比对变更字段 */
export type AppliedPatch = { node: ComponentSchema; old: { left: number; top: number; width: number; height: number } };

/**
 * 把补丁写回节点，同时把「祖先被搬走的位移」逐层补给每个子孙。
 *
 * 为什么必须补：solver 是自底向上递归的（先进子树定尺寸，再在父层写子项坐标 L306-312），
 * 子项坐标用的是父层**求解前**的位置。父层随后才被它自己的父层发牌搬走，这份坐标就整体偏了 ——
 * 表现为「嵌套自动布局的容器一换位，里面的内容原地不动」。
 * 另一批节点（absolute 子项、非自动布局容器里的子项）solver 压根不出补丁，靠同一趟遍历平移。
 * 两类共用一条规则：自上而下走图层树，每个节点的位移 = 自己的补丁位移 + 祖先累计位移，
 * 子孙继承的是这个累计值，所以一层嵌套也只补一次，不会重复叠加。
 * 20261216-chenweihua
 */
export function applyLayoutPatches(components: ComponentSchema[], patches: readonly LayoutPatch[]): AppliedPatch[] {
  if (patches.length === 0) return [];
  const byId = new Map<string, ComponentSchema>();
  for (const c of components) byId.set(c.id, c);
  const patchById = new Map<string, LayoutPatch>();
  for (const p of patches) {
    if (byId.has(p.id)) patchById.set(p.id, p);
  }
  if (patchById.size === 0) return [];

  const childrenOf = buildChildrenIndex(components);
  const applied: AppliedPatch[] = [];
  // seen 兼当防环 + 防重复平移：图层树是 DAG，正常只会被访问一次
  const seen = new Set<string>();

  const visit = (node: ComponentSchema, dx: number, dy: number): void => {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    const patch = patchById.get(node.id);
    const old = { left: node.left, top: node.top, width: node.width, height: node.height };
    const left = (patch ? patch.left : old.left) + dx;
    const top = (patch ? patch.top : old.top) + dy;
    const width = patch ? patch.width : old.width;
    const height = patch ? patch.height : old.height;
    if (left !== old.left || top !== old.top || width !== old.width || height !== old.height) {
      applied.push({ node, old });
      node.left = left;
      node.top = top;
      node.width = width;
      node.height = height;
    }
    const kids = childrenOf.get(node.id);
    if (!kids) return;
    // 传给子孙的只算「本层被求解器搬走的那一段」：
    // 子项补丁是按父层求解前的位置算出来的，补的差值 = 新父位 - 旧父位；
    // dx 是更上层已经补过的量，子孙同样继承一份，两者相加即子孙的总位移。
    // 注意不能用 left - old.left（那会把 dx 计两次，无补丁的节点也照样翻倍）。
    const shiftX = patch ? patch.left - old.left : 0;
    const shiftY = patch ? patch.top - old.top : 0;
    for (const kid of kids) visit(kid, dx + shiftX, dy + shiftY);
  };

  for (const node of components) {
    if (!node.parentId || !byId.has(node.parentId)) visit(node, 0, 0);
  }
  return applied;
}

/** 父 id → 直接子节点，顺序跟 components（渲染序）一致；只在确实要下探子树时才建 */
function buildChildrenIndex(components: readonly ComponentSchema[]): Map<string, ComponentSchema[]> {
  const childrenOf = new Map<string, ComponentSchema[]>();
  for (const c of components) {
    if (!c.parentId) continue;
    const list = childrenOf.get(c.parentId);
    if (list) list.push(c);
    else childrenOf.set(c.parentId, [c]);
  }
  return childrenOf;
}

/**
 * 把 rootId 的整棵子树按 (dx,dy) 平移。
 * 供「调用方直接把容器写到新位置、布局不会再给它发牌」的路子用（如拖出自动布局转 absolute）：
 * 那条路上 solver 不出补丁，applyLayoutPatches 的容器跟随也就够不着它，只能显式带一次。
 * 整体平移不改变相对排布，所以布局内成员一起搬也是对的，随后 reflow 会按新父位重算。
 * 20261216-chenweihua
 */
export function translateDescendants(
  components: readonly ComponentSchema[],
  rootId: string,
  dx: number,
  dy: number
): void {
  if (dx === 0 && dy === 0) return;
  const childrenOf = buildChildrenIndex(components);
  if (!childrenOf.has(rootId)) return;
  const queue: string[] = [rootId];
  const seen = new Set<string>([rootId]);
  while (queue.length > 0) {
    const kids = childrenOf.get(queue.pop() as string);
    if (!kids) continue;
    for (const child of kids) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      child.left += dx;
      child.top += dy;
      if (childrenOf.has(child.id)) queue.push(child.id);
    }
  }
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

  const patches = solveAllLayouts(toLayoutInputs(slice));
  if (patches.length === 0) return false;
  // 容器被布局搬走时，不受发牌的自由子孙也一起平移，而那些节点可能不在 slice 里，
  // 所以「有没有变」看写回记录，不能再拿 slice 的签名比。20261216-chenweihua
  return applyLayoutPatches(components, patches).length > 0;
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
