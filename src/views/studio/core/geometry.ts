/**
 * 几何基元（纯函数，不依赖 Vue 与 DOM）
 *
 * 坐标约定：画布上所有坐标都是世界坐标（未缩放的页面坐标），
 * 节点的 left/top/width/height 存的都是世界坐标，缩放只发生在渲染与指针换算环节。
 * 这条约定是参考线、等间距、框选能对齐的前提 —— 一旦混入屏幕坐标，
 * 所有比较都要带 zoom 因子，且四舍五入误差会在不同缩放下产生不同的吸附结果。
 *
 * 20260916-chenweihua: 矩形字段沿用 `Rect` 的 `left/top`（而不是 x/y）。
 * 这与 `ComponentSchema` 的字段语义一致，节点可以直接当矩形参与计算，
 * 不必在每次调用处做一次 x↔left 的心智转换。
 */

import type { Point, Rect } from '../types/geometry';

/** 只要求位置尺寸的最小形状：几何工具不应该反过来依赖完整的节点模型 */
export type BoxLike = Pick<Rect, 'left' | 'top' | 'width' | 'height'>;

/** 旋转角度单位说明：全项目 rotation 一律用「度」，与设计稿标注一致，不做弧度互转散落各处 */
export const DEG_TO_RAD = Math.PI / 180;

/** 由节点位置尺寸取出矩形（返回新对象，避免调用方误改画布上的真实节点） */
export function boxRect(box: BoxLike): Rect {
  return { left: box.left, top: box.top, width: box.width, height: box.height };
}

/**
 * 由任意两个对角点构造规范矩形（宽高恒为正）
 *
 * 框选时起点与终点谁大谁小不确定，若不归一化，后续的相交判断会因为负宽高全部失配。
 * 入参用点对象而不是四个数：调用点几乎总是已有两个点（指针按下点与当前点），
 * 传四个数会让调用方多写四次取值，也容易把 x/y 顺序写反。
 */
export function normalizeRect(a: Point, b: Point): Rect {
  return {
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y)
  };
}

/** 矩形是否包含点（边界算包含，避免指针恰好压在边缘时选择状态闪烁） */
export function rectContainsPoint(rect: Rect, point: Point): boolean {
  return (
    point.x >= rect.left &&
    point.x <= rect.left + rect.width &&
    point.y >= rect.top &&
    point.y <= rect.top + rect.height
  );
}

/** 两个矩形是否相交（框选「碰到即选中」用） */
export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
}

/**
 * outer 是否完整包含 inner（框选「完全包住才选中」用）
 *
 * 20260916-chenweihua: 与 rectsIntersect 分开实现而不是合成一个带开关的函数 ——
 * 两者语义相反，合并后调用点读不出用的是哪种规则，而这两条规则会直接改变框选结果。
 */
export function rectContainsRect(outer: Rect, inner: Rect): boolean {
  return (
    inner.left >= outer.left &&
    inner.top >= outer.top &&
    inner.left + inner.width <= outer.left + outer.width &&
    inner.top + inner.height <= outer.top + outer.height
  );
}

/**
 * 求若干矩形的并集（多选外框、缩放选框的包围盒）
 *
 * @returns 空数组返回 null，调用方必须判空 —— 返回零矩形会让选框缩成原点上的一个点
 */
export function unionRects(rects: Rect[]): Rect | null {
  if (rects.length === 0) {
    return null;
  }
  let minLeft = Infinity;
  let minTop = Infinity;
  let maxRight = -Infinity;
  let maxBottom = -Infinity;
  for (const rect of rects) {
    if (rect.left < minLeft) minLeft = rect.left;
    if (rect.top < minTop) minTop = rect.top;
    const right = rect.left + rect.width;
    const bottom = rect.top + rect.height;
    if (right > maxRight) maxRight = right;
    if (bottom > maxBottom) maxBottom = bottom;
  }
  return { left: minLeft, top: minTop, width: maxRight - minLeft, height: maxBottom - minTop };
}

/** 数值夹取 */
export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * 按指定小数位四舍五入
 *
 * 拖拽过程会在浮点运算里累积出 1e-13 级别的尾数，若原样写进节点，
 * 属性面板会显示「120.00000000000001」这类值，且每次读写的字符串长度都不一样，
 * 让「内容是否变化」的判断失效。拖拽结束时统一收敛到 2 位小数。
 */
export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * 把盒子收成整数像素，且保证 right/bottom 与 left+width / top+height 一致。
 *
 * es-drager 渲染坐标走 `parseInt`（截断而非四舍五入），吸附若留下小数，
 * DOM 边与覆盖层参考线会差 1px，表现为「线变色了却没贴上」。
 * 先 round 四边再反推宽高，避免 left/width 各自 round 后右缘对不齐。
 * 20260918-chenweihua
 */
export function quantizeBoxForDom(box: BoxLike): Rect {
  const left = Math.round(box.left);
  const top = Math.round(box.top);
  const right = Math.round(box.left + box.width);
  const bottom = Math.round(box.top + box.height);
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top)
  };
}

/**
 * resize 专用整数化：锚定边锁在起手盒上，只取整被拖动的边。
 * 若整盒 quantize，拖右边时 left 可能被 round 挪 1px，下一帧 inferResizeSide 会误判成拖角。
 * 20260918-chenweihua
 */
export function quantizeResizeForDom(box: BoxLike, side: string, anchor: BoxLike): Rect {
  const moveLeft = side === 'left' || side.endsWith('-left');
  const moveRight = side === 'right' || side.endsWith('-right');
  const moveTop = side === 'top' || side.startsWith('top-');
  const moveBottom = side === 'bottom' || side.startsWith('bottom');

  const anchorRight = anchor.left + anchor.width;
  const anchorBottom = anchor.top + anchor.height;
  const boxRight = box.left + box.width;
  const boxBottom = box.top + box.height;

  const left = Math.round(moveLeft ? box.left : anchor.left);
  const right = Math.round(moveRight ? boxRight : anchorRight);
  const top = Math.round(moveTop ? box.top : anchor.top);
  const bottom = Math.round(moveBottom ? boxBottom : anchorBottom);

  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top)
  };
}

/**
 * resize 结果的画布边界约束：逐条边独立钳位，锚定边绝不跟着动。
 *
 * 不能复用 clampToCanvas —— 它是「先压尺寸、再按 canvas − size 反推 left/top」的
 * 整盒钳位，用于移动手势没问题（整盒平移），用于缩放就会把对边一起拽走：
 * 拖右边超出画布时 width 被压小、left 被改大，松手后表现为「我只调宽，左边也跳了」。
 * 缩放的语义是「被拖的边贴到画布边界即止，其余边原地不动」，所以这里只把
 * left/right 钳进 [0, canvas.width]、top/bottom 钳进 [0, canvas.height]，
 * 四边互不牵连；只要锚定边本来就在画布内（提交前都过 clampToCanvas，成立），
 * 它就不会被改写。锚定边本来就越界的历史脏数据会被顺带收回画布内，与旧行为一致。
 * 20261216-chenweihua
 */
export function clampResizeToCanvas(box: BoxLike, canvas: { width: number; height: number }): Rect {
  if (!(canvas.width > 0) || !(canvas.height > 0)) {
    return boxRect(box);
  }
  const left = Math.max(0, box.left);
  const top = Math.max(0, box.top);
  const right = Math.min(canvas.width, box.left + box.width);
  const bottom = Math.min(canvas.height, box.top + box.height);
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top)
  };
}

/**
 * 绕指定中心旋转一个点
 *
 * 用于旋转后的节点做命中测试：把指针反向旋转到节点的未旋转坐标系里判断，
 * 这样只需一次旋转，不必构造四条边的斜线方程。
 *
 * @param degrees 旋转角（度），顺时针为正，与 CSS transform: rotate() 一致
 */
export function rotatePoint(point: Point, center: Point, degrees: number): Point {
  if (degrees === 0) {
    return { x: point.x, y: point.y };
  }
  const rad = degrees * DEG_TO_RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos
  };
}

/**
 * 取矩形的四个角点（顺序固定为左上、右上、右下、左下）
 *
 * 顺序固定是有意的：旋转框的把手要按下标对应到四个角，顺序一变把手就全部错位。
 */
export function rectCorners(rect: Rect, degrees = 0): [Point, Point, Point, Point] {
  const { left, top, width, height } = rect;
  const corners: [Point, Point, Point, Point] = [
    { x: left, y: top },
    { x: left + width, y: top },
    { x: left + width, y: top + height },
    { x: left, y: top + height }
  ];
  if (degrees === 0) {
    return corners;
  }
  const center: Point = { x: left + width / 2, y: top + height / 2 };
  return corners.map(corner => rotatePoint(corner, center, degrees)) as [Point, Point, Point, Point];
}
