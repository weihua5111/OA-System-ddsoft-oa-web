/**
 * 2026-09-15 chenweihua：装饰对象（文字/图/形/线/码）几何 → CSS
 * 按 originX/Y 换算，兼容 left/top/center（BC 为 center，文本多为 left/top）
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

function originOffset(origin: string | undefined, size: number, axis: 'x' | 'y'): number {
  const o = String(origin || (axis === 'x' ? 'left' : 'top')).toLowerCase();
  if (o === 'center') return size / 2;
  if (axis === 'x' && o === 'right') return size;
  if (axis === 'y' && o === 'bottom') return size;
  return 0;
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
  const ox = originOffset(obj.originX, width, 'x');
  const oy = originOffset(obj.originY, height, 'y');

  const skewPart = skewX ? ` skewX(${skewX}deg)` : '';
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
