/**
 * 图片裁剪（D3-3.18）核心纯函数：归一化裁剪矩形的读取、钳制、拖拽换算与 object-view-box 转换。
 *
 * 与 UI 解耦：CropOverlay 只做视图与事件，DomNode 只消费样式串，
 * 本模块保证「矩形永远合法」——0~1 范围内、最小尺寸、不越右下边界。
 * 裁剪是非破坏式的：只存「相对原图的取景框」，不修改图片源。
 *
 * 约定：props.crops 为「图索引 → 归一化矩形」映射（轮播每张图各自独立），
 * 索引与 props.sources 对齐；缺省或非法 = 该图不裁剪。
 * 20260929-chenweihua
 */

/** 归一化裁剪矩形（0~1，相对原图）。x/y 为左上角，w/h 为宽高。 */
export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 最小可裁剪比例（手拖过小会趋近于 0，画布上几乎不可见，故留下限）。 */
export const CROP_MIN_FRACTION = 0.02;

export type CropHandle = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

/** 从宽度可变的 key 集合里容错取值：数字 key 与字符串 key 混存时都命中。 */
function cropsMap(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function isFiniteNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** 校验一个矩形是否在合法区间内（可含浮点余差，如 1.0000000001 视为 1）。 */
function isValidRect(value: unknown): value is CropRect {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const rect = value as Record<string, unknown>;
  const { x, y, w, h } = rect;
  if (!isFiniteNum(x) || !isFiniteNum(y) || !isFiniteNum(w) || !isFiniteNum(h)) return false;
  if (x < 0 || y < 0 || w <= 0 || h <= 0) return false;
  if (x + w > 1 + 1e-6 || y + h > 1 + 1e-6) return false;
  return true;
}

/** 钳制矩形：最小尺寸、位置不越界。拖拽换算的最后一道保险。 */
export function clampRect(x: number, y: number, w: number, h: number): CropRect {
  const cw = Math.min(Math.max(w, CROP_MIN_FRACTION), 1);
  const ch = Math.min(Math.max(h, CROP_MIN_FRACTION), 1);
  const cx = Math.min(Math.max(x, 0), 1 - cw);
  const cy = Math.min(Math.max(y, 0), 1 - ch);
  return { x: cx, y: cy, w: cw, h: ch };
}

/** 读取某张图（按 sources 索引）的裁剪矩形；缺省 / 非法返回 null = 不裁剪。 */
export function readImageCrop(props: Record<string, unknown> | undefined, index: number): CropRect | null {
  const crops = cropsMap(props?.crops);
  if (!crops) return null;
  const rect = crops[String(index)];
  return isValidRect(rect) ? rect : null;
}

/** 生成写入 patch：在保持其它索引不变的前提下，写入 index 对应图的裁剪矩形。 */
export function writeImageCrop(
  props: Record<string, unknown> | undefined,
  index: number,
  rect: CropRect
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  const crops = cropsMap(props?.crops);
  if (crops) {
    for (const key of Object.keys(crops)) {
      if (isValidRect(crops[key])) next[key] = { ...(crops[key] as CropRect) };
    }
  }
  next[String(index)] = clampRect(rect.x, rect.y, rect.w, rect.h);
  return { crops: next };
}

/**
 * 手柄拖拽换算：把手柄的归一化增量作用到矩形上，返回新矩形（始终合法）。
 * dx/dy 为「相对原图的归一化位移」：屏幕位移 / (节点尺寸 * zoom)。
 */
export function dragCropRect(rect: CropRect, handle: CropHandle, dx: number, dy: number): CropRect {
  let { x, y, w, h } = rect;
  switch (handle) {
    case 'move':
      x += dx;
      y += dy;
      break;
    case 'n':
      y += dy;
      h -= dy;
      break;
    case 's':
      h += dy;
      break;
    case 'w':
      x += dx;
      w -= dx;
      break;
    case 'e':
      w += dx;
      break;
    case 'nw':
      x += dx;
      y += dy;
      w -= dx;
      h -= dy;
      break;
    case 'ne':
      y += dy;
      w += dx;
      h -= dy;
      break;
    case 'sw':
      x += dx;
      w -= dx;
      h += dy;
      break;
    case 'se':
      w += dx;
      h += dy;
      break;
    default:
      return clampRect(x, y, w, h);
  }
  return clampRect(x, y, w, h);
}

/**
 * 归一化矩形 → CSS object-view-box 的 inset() 字符串。
 * 百分比语义是「相对对象自身（原图）」，与归一化坐标天然对应：
 * top=y*100, right=(1-x-w)*100, bottom=(1-y-h)*100, left=x*100。
 */
export function cropToObjectViewBox(rect: CropRect): string {
  return `inset(${rect.y * 100}% ${(1 - rect.x - rect.w) * 100}% ${(1 - rect.y - rect.h) * 100}% ${rect.x * 100}%)`;
}

/** 默认裁剪框 = 全图（进入编辑时初始草稿）。 */
export function fullCropRect(): CropRect {
  return { x: 0, y: 0, w: 1, h: 1 };
}

/**
 * 世界坐标增量 → 节点局部归一化增量。
 * 节点带旋转时，世界增量先经 R(-θ) 还原为局部系，再除以节点宽高归一化
 * （裁剪矩形是相对节点的 0~1 坐标，与 .studio-crop 层的百分比定位同口径）。
 * 数学依据：局部轴 x=(cosθ,sinθ)、y=(-sinθ,cosθ)，解线性方程求逆即 R(-θ)。
 * 20260929-chenweihua
 */
export function worldDeltaToLocal(
  dxWorld: number,
  dyWorld: number,
  rotateDeg: number,
  nodeWidth: number,
  nodeHeight: number
): { dx: number; dy: number } {
  if (nodeWidth <= 0 || nodeHeight <= 0) return { dx: 0, dy: 0 };
  const rad = (rotateDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const dxLocal = dxWorld * cosA + dyWorld * sinA;
  const dyLocal = -dxWorld * sinA + dyWorld * cosA;
  return { dx: dxLocal / nodeWidth, dy: dyLocal / nodeHeight };
}
