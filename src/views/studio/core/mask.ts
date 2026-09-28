/**
 * 蒙版几何与同级裁切决议（P3-T39-01 / Figma Use as Mask）。
 *
 * 依赖：geom/toVector、geom/pathSvg、geom/bool 坐标变换
 * 被依赖：document、DomNode、canvas2d/draw、图层树
 * 约束：纯函数；无 Vue；蒙版只裁「同 parent + 更高 zIndex」兄弟，不改 parentId。
 * 20260923-chenweihua
 */

import type { ComponentSchema, PathAnchor, SubPath, VectorNode } from '../types/schema';
import { canConvertToVector, toVector } from './geom/toVector';
import { localToWorld, worldToLocalPoint } from './geom/bool';
import { subPathsToD } from './geom/pathSvg';

/** 子节点几何壳：只做坐标变换，不进 store */
export interface MaskChildBox {
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
}

/** 可设为蒙版：能转曲的闭合轮廓类节点 */
export function canUseAsMask(node: ComponentSchema): boolean {
  return canConvertToVector(node);
}

/** 节点是否当前作为有效蒙版（标记 + 可转曲 + 未隐藏） */
export function isActiveMask(node: ComponentSchema): boolean {
  return Boolean(node.isMask) && !node.hidden && canUseAsMask(node);
}

function sameParent(a: ComponentSchema, b: ComponentSchema): boolean {
  return (a.parentId ?? null) === (b.parentId ?? null);
}

/**
 * 为 target 找生效蒙版：同 parent、未隐藏、isMask、zIndex 严格更低，取 z 最高者。
 * 自身是蒙版时返回 null（蒙版层不被自己裁）。
 */
export function findMaskFor(
  target: ComponentSchema,
  siblings: readonly ComponentSchema[]
): ComponentSchema | null {
  if (isActiveMask(target)) return null;
  let best: ComponentSchema | null = null;
  let bestZ = -Infinity;
  for (let i = 0; i < siblings.length; i++) {
    const n = siblings[i]!;
    if (n.id === target.id) continue;
    if (!sameParent(n, target)) continue;
    if (!isActiveMask(n)) continue;
    if (n.zIndex >= target.zIndex) continue;
    if (n.zIndex > bestZ) {
      bestZ = n.zIndex;
      best = n;
    }
  }
  return best;
}

/**
 * 批量决议：id → 蒙版节点。
 * 按 parent 分组后对组内 z 升序扫一遍，O(n log n)，避免逐目标 O(n²)。
 */
export function maskByTargetId(nodes: readonly ComponentSchema[]): Map<string, ComponentSchema> {
  const out = new Map<string, ComponentSchema>();
  const groups = new Map<string | null, ComponentSchema[]>();
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    const key = n.parentId ?? null;
    let list = groups.get(key);
    if (!list) {
      list = [];
      groups.set(key, list);
    }
    list.push(n);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => a.zIndex - b.zIndex);
    let currentMask: ComponentSchema | null = null;
    for (let i = 0; i < list.length; i++) {
      const n = list[i]!;
      if (isActiveMask(n)) {
        currentMask = n;
        continue;
      }
      if (currentMask && !n.hidden) {
        out.set(n.id, currentMask);
      }
    }
  }
  return out;
}

function mapAnchor(mask: ComponentSchema, child: ComponentSchema, a: PathAnchor): PathAnchor {
  const w = localToWorld(a.x, a.y, mask);
  const local = worldToLocalPoint(w, child);
  let hIn: { x: number; y: number } | null = null;
  let hOut: { x: number; y: number } | null = null;
  if (a.hIn) {
    const wi = localToWorld(a.x + a.hIn.x, a.y + a.hIn.y, mask);
    const li = worldToLocalPoint(wi, child);
    hIn = { x: li.x - local.x, y: li.y - local.y };
  }
  if (a.hOut) {
    const wo = localToWorld(a.x + a.hOut.x, a.y + a.hOut.y, mask);
    const lo = worldToLocalPoint(wo, child);
    hOut = { x: lo.x - local.x, y: lo.y - local.y };
  }
  return {
    id: a.id,
    x: local.x,
    y: local.y,
    hIn,
    hOut,
    smooth: a.smooth,
    ...(a.symmetric ? { symmetric: true } : {})
  };
}

function mapSubPaths(mask: VectorNode, child: ComponentSchema): SubPath[] {
  return (mask.subPaths ?? []).map(sub => ({
    id: sub.id,
    closed: sub.closed,
    anchors: sub.anchors.map(a => mapAnchor(mask, child, a))
  }));
}

/** 仅坐标变换用的轻量壳（不拷贝 props/style） */
function childShell(box: MaskChildBox): ComponentSchema {
  return {
    id: '_mask_child',
    type: 'rect',
    left: box.left,
    top: box.top,
    width: Math.max(1, box.width),
    height: Math.max(1, box.height),
    rotate: box.rotate ?? 0,
    name: '',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {}
  };
}

/**
 * 蒙版轮廓相对 child 边框盒的 SVG path d（child 局部坐标）。
 * 失败返回 null（无轮廓 / 不可转曲）。
 */
export function maskPathDRelativeTo(mask: ComponentSchema, child: MaskChildBox): string | null {
  const v = toVector(mask);
  if (!v || !v.subPaths?.length) return null;
  const d = subPathsToD(mapSubPaths(v, childShell(child)));
  return d || null;
}

/**
 * CSS clip-path：path() 使用 child 边框盒坐标系。
 * fill-rule 跟蒙版 vector 的 fillRule（参数化默认 nonzero）。
 */
export function maskClipPathCss(mask: ComponentSchema, child: MaskChildBox): string | null {
  const d = maskPathDRelativeTo(mask, child);
  if (!d) return null;
  const v = mask.type === 'vector' ? (mask as VectorNode) : null;
  const rule = v?.fillRule === 'evenodd' ? 'evenodd' : 'nonzero';
  return `path(${rule}, "${d}")`;
}

/**
 * Canvas2D：在已 translate 到 child 局部原点后，用蒙版 path clip。
 * 调用方负责 save/clip/restore。
 */
export function maskPath2DForChild(mask: ComponentSchema, child: MaskChildBox): Path2D | null {
  const d = maskPathDRelativeTo(mask, child);
  if (!d || typeof Path2D === 'undefined') return null;
  try {
    return new Path2D(d);
  } catch {
    return null;
  }
}
