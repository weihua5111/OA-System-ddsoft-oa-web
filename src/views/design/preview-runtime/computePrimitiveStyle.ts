/**
 * 2026-09-15 chenweihua：装饰对象（文字/图/形/线/码）几何 → CSS
 * 按 originX/Y 换算，兼容 left/top/center（BC 为 center，文本多为 left/top）
 * 另提供仿射矩阵，供 Group 子项合成世界变换
 */
export type PrimitiveGeometryInput = {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
  angle?: number;
  skewX?: number;
  skewY?: number;
  flipX?: boolean;
  flipY?: boolean;
  originX?: string;
  originY?: string;
  opacity?: number;
};

/** Fabric 二维仿射 [a, b, c, d, e, f] → CSS matrix(a,b,c,d,e,f) */
export type AffineMatrix = [number, number, number, number, number, number];

function originOffset(origin: string | undefined, size: number, axis: 'x' | 'y'): number {
  const o = String(origin || (axis === 'x' ? 'left' : 'top')).toLowerCase();
  if (o === 'center') return size / 2;
  if (axis === 'x' && o === 'right') return size;
  if (axis === 'y' && o === 'bottom') return size;
  return 0;
}

/** 矩阵乘：先应用 m2，再 m1（与 CSS 从右到左一致） */
export function multiplyAffine(m1: AffineMatrix, m2: AffineMatrix): AffineMatrix {
  const [a1, b1, c1, d1, e1, f1] = m1;
  const [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1
  ];
}

function matTranslate(tx: number, ty: number): AffineMatrix {
  return [1, 0, 0, 1, tx, ty];
}

function matRotate(deg: number): AffineMatrix {
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return [cos, sin, -sin, cos, 0, 0];
}

function matScale(sx: number, sy: number): AffineMatrix {
  return [sx, 0, 0, sy, 0, 0];
}

function matSkewX(deg: number): AffineMatrix {
  if (!deg) return [1, 0, 0, 1, 0, 0];
  const t = Math.tan((deg * Math.PI) / 180);
  return [1, 0, t, 1, 0, 0];
}

/** 2026-09-16 chenweihua：skewY 矩阵，与 CSS skewY / Fabric 倾斜一致 */
function matSkewY(deg: number): AffineMatrix {
  if (!deg) return [1, 0, 0, 1, 0, 0];
  const t = Math.tan((deg * Math.PI) / 180);
  return [1, t, 0, 1, 0, 0];
}

/**
 * 单对象局部矩阵：T(left,top) · R · S · skew · T(-ox,-oy)
 * 与 computePrimitiveStyle 的 CSS 顺序一致
 */
export function localAffineMatrix(obj: PrimitiveGeometryInput): AffineMatrix {
  const width = Math.abs(Number(obj.width) || 0);
  const height = Math.abs(Number(obj.height) || 0);
  const left = Number(obj.left) || 0;
  const top = Number(obj.top) || 0;
  let scaleX = obj.scaleX == null ? 1 : Number(obj.scaleX);
  let scaleY = obj.scaleY == null ? 1 : Number(obj.scaleY);
  if (obj.flipX) scaleX = -scaleX;
  if (obj.flipY) scaleY = -scaleY;
  const angle = Number(obj.angle) || 0;
  const skewX = Number(obj.skewX) || 0;
  const skewY = Number(obj.skewY) || 0;
  const ox = originOffset(obj.originX, width, 'x');
  const oy = originOffset(obj.originY, height, 'y');

  let m = matTranslate(left, top);
  m = multiplyAffine(m, matRotate(angle));
  m = multiplyAffine(m, matScale(scaleX, scaleY));
  // 2026-09-16 chenweihua：先 skewX 再 skewY，与 CSS transform 书写顺序一致
  if (skewX) m = multiplyAffine(m, matSkewX(skewX));
  if (skewY) m = multiplyAffine(m, matSkewY(skewY));
  m = multiplyAffine(m, matTranslate(-ox, -oy));
  return m;
}

/**
 * Fabric：left/top 是 origin 锚点；CSS 用 translate(锚点) → rotate/scale → translate(-ox,-oy)
 */
export function computePrimitiveStyle(
  obj: PrimitiveGeometryInput,
  workSpaceLeft = 0,
  workSpaceTop = 0,
  pointerEvents: 'auto' | 'none' = 'auto'
): Record<string, string> {
  const width = Math.abs(Number(obj.width) || 0);
  const height = Math.abs(Number(obj.height) || 0);
  const translateX = (Number(obj.left) || 0) - workSpaceLeft;
  const translateY = (Number(obj.top) || 0) - workSpaceTop;
  let scaleX = obj.scaleX == null ? 1 : Number(obj.scaleX);
  let scaleY = obj.scaleY == null ? 1 : Number(obj.scaleY);
  if (obj.flipX) scaleX = -scaleX;
  if (obj.flipY) scaleY = -scaleY;
  const angle = Number(obj.angle) || 0;
  const skewX = Number(obj.skewX) || 0;
  const skewY = Number(obj.skewY) || 0;
  const ox = originOffset(obj.originX, width, 'x');
  const oy = originOffset(obj.originY, height, 'y');

  // 2026-09-16 chenweihua：补 skewY，与编辑器 Fabric 倾斜一致
  const skewPart = (skewX ? ` skewX(${skewX}deg)` : '') + (skewY ? ` skewY(${skewY}deg)` : '');
  const transformStr =
    `translate(${translateX}px, ${translateY}px) rotate(${angle}deg) ` +
    `scale(${scaleX}, ${scaleY})${skewPart} translate(${-ox}px, ${-oy}px)`;

  const style: Record<string, string> = {
    position: 'absolute',
    left: '0px',
    top: '0px',
    width: `${width}px`,
    height: `${height}px`,
    transformOrigin: '0 0',
    transform: transformStr,
    pointerEvents,
    boxSizing: 'border-box'
  };

  if (obj.opacity != null && Number(obj.opacity) !== 1) {
    style.opacity = String(obj.opacity);
  }

  return style;
}

/** Fabric path 命令数组 → SVG d（不依赖 fabric 包） */
export function pathArrayToSvgD(path: unknown): string {
  if (typeof path === 'string') return path;
  if (!Array.isArray(path)) return '';
  return path
    .map((cmd: any) => {
      if (!Array.isArray(cmd) || cmd.length === 0) return '';
      return cmd.join(' ');
    })
    .filter(Boolean)
    .join(' ');
}

/** Polyline points + pathOffset → SVG 坐标串 */
export function polylinePointsToSvg(
  points: Array<{ x?: number; y?: number }> | undefined,
  pathOffset: { x?: number; y?: number } | undefined,
  width: number,
  height: number
): string {
  if (!Array.isArray(points) || points.length === 0) return '';
  const ox = Number(pathOffset?.x) || 0;
  const oy = Number(pathOffset?.y) || 0;
  const cx = width / 2;
  const cy = height / 2;
  return points
    .map(p => {
      const x = (Number(p.x) || 0) - ox + cx;
      const y = (Number(p.y) || 0) - oy + cy;
      return `${x},${y}`;
    })
    .join(' ');
}
