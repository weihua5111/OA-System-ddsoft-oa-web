/**
 * 20260917-chenweihua
 * 对齐与分布（纯算法，不依赖 Vue 与 DOM）。
 *
 * 依赖：types/geometry.ts（Rect）、core/constants.ts
 * 被依赖：editor/index.vue、（后续）右键菜单与右上属性面板的排列按钮
 * 约束：
 *   1. **基准框由调用方传入**，本文件不猜。多选时基准是选区包围盒，单选时是页面框，
 *      两种语义都在调用侧定，算法只回答「把矩形摆到基准框的哪条边上」。
 *   2. **锁定对象不移动**，与拖拽同一条规则；但锁定对象仍计入基准框 ——
 *      用户眼里高亮的那个框就是它，基准跟着它走才对得上眼睛。
 *   3. **分布需要 ≥3 个可移动对象**。两个对象之间的「等距」没有自由度，
 *      算出来一定原地不动，与其让它静默无效果不如直接不做。
 *   4. 只改 left/top，不碰 width/height —— 对齐与分布都不该改变对象尺寸。
 */

import type { Rect } from '../types/geometry';
import { ARRANGE_EPSILON } from './constants';

/** 对齐方式。命名与工具栏图标的方位一一对应，可直接映射 */
export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';

/** 分布方向。horizontal 均分水平方向的间隙，vertical 均分竖直方向的间隙 */
export type DistributeAxis = 'horizontal' | 'vertical';

/** 参与排列的对象。id 用于回写，locked 决定是否移动它 */
export interface ArrangeItem {
  id: string;
  rect: Rect;
  locked: boolean;
}

/** 需要写回的位置。只有 left/top，见文件头约束 4 */
export interface RectMove {
  id: string;
  left: number;
  top: number;
}

/** 一个矩形在某轴上的起边值 */
function axisStart(rect: Rect, axis: DistributeAxis): number {
  return axis === 'horizontal' ? rect.left : rect.top;
}

/** 一个矩形在某轴上的长度 */
function axisSize(rect: Rect, axis: DistributeAxis): number {
  return axis === 'horizontal' ? rect.width : rect.height;
}

/** 求并集包围盒。空集合返回 null，调用方据此决定「不排列」而不是拿一个零框去对齐 */
export function unionRect(rects: Rect[]): Rect | null {
  const first = rects[0];
  if (!first) return null;
  let left = first.left;
  let top = first.top;
  let right = first.left + first.width;
  let bottom = first.top + first.height;
  for (const rect of rects) {
    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.left + rect.width);
    bottom = Math.max(bottom, rect.top + rect.height);
  }
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * 把单个矩形对齐到基准框的指定边。
 *
 * 居中的两种模式用「基准框尺寸减去对象尺寸的一半」计算，
 * 而不是直接把对象中心对到基准框中心 —— 两者数学上等价，但前者少一次加减，
 * 且对象与基准框同尺寸时结果恒为帧的起边，不产生「-0」这类视觉噪声。
 */
export function alignOne(rect: Rect, mode: AlignMode, frame: Rect): { left: number; top: number } {
  switch (mode) {
    case 'left':
      return { left: frame.left, top: rect.top };
    case 'hcenter':
      return { left: frame.left + (frame.width - rect.width) / 2, top: rect.top };
    case 'right':
      return { left: frame.left + frame.width - rect.width, top: rect.top };
    case 'top':
      return { left: rect.left, top: frame.top };
    case 'vcenter':
      return { left: rect.left, top: frame.top + (frame.height - rect.height) / 2 };
    case 'bottom':
      return { left: rect.left, top: frame.top + frame.height - rect.height };
    default:
      // 枚举已收敛，走到这里说明传入了非法值：保持原位比乱放安全
      return { left: rect.left, top: rect.top };
  }
}

/**
 * 统一收口「跳过锁定项 + 剔除零位移项」。
 *
 * 剔除零位移项不是图省事：选中的对象本来就在目标位置时，回写会凭空制造一次脏标记，
 * 让自动保存反复认为有改动（见 constants 里 ARRANGE_EPSILON 的说明）。
 */
function collectMoves(items: ArrangeItem[], resolve: (item: ArrangeItem) => { left: number; top: number }): RectMove[] {
  const moves: RectMove[] = [];
  for (const item of items) {
    const next = resolve(item);
    const shifted =
      Math.abs(next.left - item.rect.left) > ARRANGE_EPSILON || Math.abs(next.top - item.rect.top) > ARRANGE_EPSILON;
    if (!item.locked && shifted) moves.push({ id: item.id, left: next.left, top: next.top });
  }
  return moves;
}

/** 批量对齐到给定基准框 */
export function alignItems(items: ArrangeItem[], mode: AlignMode, frame: Rect): RectMove[] {
  return collectMoves(items, item => alignOne(item.rect, mode, frame));
}

/**
 * 等间距分布。
 *
 * 两端对象**原地不动**，中间的对象按「间隙均分」重新摆放（Figma distribute spacing 的语义）：
 *
 *   gap = (末端末边 − 首端起边 − Σ宽度) / (n − 1)
 *
 * 均分的是**间隙**而不是中心距 —— 对象宽度不等时，均分中心距会让视觉上的缝隙一大一小。
 * gap 为负说明对象总宽已经超过两端跨度，此时按负值摆放会出现重叠，
 * 但这仍是最贴近用户意图的结果：两端锚定是硬约束，不能被「别重叠」推翻。
 */
export function distributeItems(items: ArrangeItem[], axis: DistributeAxis): RectMove[] {
  const movable = items.filter(item => !item.locked);
  if (movable.length < 3) return [];

  // 位置相同时用 id 兜底：排序不稳定会让同一批对象每次分布到不同位置
  const sorted = [...movable].sort(
    (a, b) => axisStart(a.rect, axis) - axisStart(b.rect, axis) || a.id.localeCompare(b.id)
  );
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const span = axisStart(last.rect, axis) + axisSize(last.rect, axis) - axisStart(first.rect, axis);
  const occupied = sorted.reduce((acc, item) => acc + axisSize(item.rect, axis), 0);
  const gap = (span - occupied) / (sorted.length - 1);

  const moves: RectMove[] = [];
  let cursor = axisStart(first.rect, axis) + axisSize(first.rect, axis);
  // 首尾不动，只重排中间的
  for (const item of sorted.slice(1, -1)) {
    const next = cursor + gap;
    const left = axis === 'horizontal' ? next : item.rect.left;
    const top = axis === 'horizontal' ? item.rect.top : next;
    if (Math.abs(left - item.rect.left) > ARRANGE_EPSILON || Math.abs(top - item.rect.top) > ARRANGE_EPSILON) {
      moves.push({ id: item.id, left, top });
    }
    cursor = next + axisSize(item.rect, axis);
  }
  return moves;
}
