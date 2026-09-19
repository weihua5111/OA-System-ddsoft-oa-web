/**
 * SubPath → SVG path d（文档 07 / M9 渲染出口）。
 * 20260918-chenweihua
 */

import type { PathAnchor, SubPath } from '../../types/schema';

function handleAbs(anchor: PathAnchor, h: { x: number; y: number } | null): { x: number; y: number } {
  if (!h) return { x: anchor.x, y: anchor.y };
  return { x: anchor.x + h.x, y: anchor.y + h.y };
}

/**
 * 单条子路径转 d。锚点坐标为节点局部坐标。
 * 直线段（两侧手柄 null）用 L；否则用 C。
 */
export function subPathToD(sub: SubPath): string {
  const anchors = sub.anchors;
  if (anchors.length === 0) return '';
  const parts: string[] = [`M${anchors[0].x} ${anchors[0].y}`];
  const n = anchors.length;
  const segCount = sub.closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const a = anchors[i];
    const b = anchors[(i + 1) % n];
    const c1 = handleAbs(a, a.hOut);
    const c2 = handleAbs(b, b.hIn);
    const straight = a.hOut == null && b.hIn == null;
    if (straight) {
      parts.push(`L${b.x} ${b.y}`);
    } else {
      parts.push(`C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`);
    }
  }
  if (sub.closed) parts.push('Z');
  return parts.join(' ');
}

/** 多子路径拼接 */
export function subPathsToD(subPaths: SubPath[]): string {
  return subPaths.map(subPathToD).filter(Boolean).join(' ');
}
