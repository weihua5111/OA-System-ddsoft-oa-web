/**
 * 上次变换记录（文档 11 §7.1 2.30）。
 *
 * 意图：Ctrl+Shift+D 再应用最近一次移动/旋转/翻转，便于阵列排版。
 * 模块级单例：编辑器会话内有效，不入文档。20260924-chenweihua
 * 旋转/翻转尊重自定义原点（D2.29）。20260924-chenweihua
 */

import { applyRotateKeepingOrigin, resolveOrigin } from './transformOrigin';

export type LastTransform =
  | { kind: 'move'; dx: number; dy: number }
  | { kind: 'rotate'; delta: number }
  | { kind: 'flip-h' }
  | { kind: 'flip-v' };

let last: LastTransform | null = null;

export function getLastTransform(): LastTransform | null {
  return last;
}

export function clearLastTransform(): void {
  last = null;
}

export function rememberMove(dx: number, dy: number): void {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  if (dx === 0 && dy === 0) return;
  last = { kind: 'move', dx, dy };
}

export function rememberRotate(delta: number): void {
  if (!Number.isFinite(delta) || delta === 0) return;
  last = { kind: 'rotate', delta };
}

export function rememberFlip(axis: 'horizontal' | 'vertical'): void {
  last = axis === 'horizontal' ? { kind: 'flip-h' } : { kind: 'flip-v' };
}

export interface GeomSeed {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate: number;
  transformOriginX?: number;
  transformOriginY?: number;
}

function withRotate(n: GeomSeed, newAngle: number) {
  const applied = applyRotateKeepingOrigin(
    { left: n.left, top: n.top, width: n.width, height: n.height, rotate: n.rotate },
    resolveOrigin(n),
    newAngle
  );
  return {
    id: n.id,
    left: applied.left,
    top: applied.top,
    width: n.width,
    height: n.height,
    rotate: applied.rotate
  };
}

/** 由上次变换算出新几何列表；无变换或空选返回 [] */
export function planApplyLastTransform(
  nodes: readonly GeomSeed[],
  transform: LastTransform | null = last
): { id: string; left: number; top: number; width: number; height: number; rotate: number }[] {
  if (!transform || nodes.length === 0) return [];
  if (transform.kind === 'move') {
    return nodes.map(n => ({
      id: n.id,
      left: n.left + transform.dx,
      top: n.top + transform.dy,
      width: n.width,
      height: n.height,
      rotate: n.rotate
    }));
  }
  if (transform.kind === 'rotate') {
    return nodes.map(n => withRotate(n, n.rotate + transform.delta));
  }
  if (transform.kind === 'flip-h') {
    return nodes.map(n => withRotate(n, -(n.rotate ?? 0)));
  }
  return nodes.map(n => withRotate(n, (n.rotate ?? 0) + 180));
}
