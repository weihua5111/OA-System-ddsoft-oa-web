/**
 * 吸附滞回（sticky snap）：进出用不同阈值，避免阈值边缘抖动。
 *
 * 20261006-chenweihua
 *
 * 问题：单阈值下，恰好停在阈值附近的对象会反复「吸上→ 滑开 → 吸上」，
 * 视觉上就是抖动。根因是「进入」与「退出」用了同一个判定线，而人手在
 * 阈值附近有微小抖动是常态。
 *
 * 做法：借鉴 design 的 snapPolicy（src/views/design/app/snapPolicy.ts:11-15），
 * 拆成两个阈值 —— 吸上要跨 SNAP_TOLERANCE_SCREEN，松开要超出 SNAP_RELEASE_SCREEN。
 * 于是「已吸附」的状态本身形成一条更宽的滞回带，只有明确拉开才松手。
 * 与音频推子（推上去容易、推下来略难才回到原位）是同一个道理。
 *
 * 为什么不改 core/snap.ts：它是**无状态纯决议层**（见其文件头约束 3），
 * 阈值是单值传入。滞回要跨帧记忆「上一帧吸上了没有」，塞进去会破坏它的纯度，
 * 也就没法单测。放独立模块，由调用方（useSnapEngine）持有状态。
 *
 * 依赖：core/constants（阈值常量）
 * 被依赖：composables/useSnapEngine.ts
 * 约束：纯函数、无 Vue、无 store —— 状态由调用方以普通对象传入并自行持有。
 */

import { SNAP_RELEASE_SCREEN, SNAP_THRESHOLD_SCREEN } from './constants';

/**
 * 跨帧的吸附粘滞状态。调用方每帧读、每帧写，**不要每帧新建**。
 *
 * x/y 分轴记录：两个轴可能一个吸住一个没吸住（Figma 的行为），
 * 用一个布尔会把「吸住了 X」误判成「两个都吸住了」。
 */
export interface SnapStickyState {
  x: boolean;
  y: boolean;
}

export function createSnapSticky(): SnapStickyState {
  return { x: false, y: false };
}

/**
 * 按当前是否已吸附，选用本次判定该用的阈值。
 *
 * @param sticky 该轴上一帧是否处于吸附中；true 表示放宽阈值，优先保持粘住
 * @returns 世界坐标阈值（已按 zoom 换算）
 */
export function axisThreshold(sticky: boolean, zoom: number): number {
  return (sticky ? SNAP_RELEASE_SCREEN : SNAP_THRESHOLD_SCREEN) / (zoom || 1);
}

/**
 * 判定本次吸附结果，并更新粘滞状态。
 *
 * 规则（按轴独立）：
 *   本帧吸上 → sticky = true
 *   本帧没吸上 → sticky = false
 *
 * 注意这里「没吸上就立刻清 false」是有意的：滞回带的作用体现在 **axisThreshold()**
 * 取到更大的释放阈值上 —— 只要还在滞回带内，本次依然会吸上、sticky 保持 true；
 * 一旦滑出释放阈值才真的断开并清 false。两个函数配合才构成完整滞回，
 * 单独改 sticky 的更新时机是无效的。
 *
 * @param decision 本帧吸附决议。读它的 heldX/heldY 而**不是** dx/dy ——
 *   dx 是 align.dx + spacing.dx 的和，混了等间距的修正量。拿 dx 是否非零来判断，
 *   「只发生了等间距吸附」的那一帧会被误判成参考线吸住，下一帧就把该轴的参考线
 *   阈值放宽了 —— 而用户根本没有对齐参考线的意图。
 *   heldX/heldY 缺失时才退回 dx/dy（兼容直接构造 decision 的测试）。20261006-chenweihua
 * @param sticky 粘滞状态，**原地更新**并返回同一引用，方便调用方直接存回
 */
export function updateSticky(
  decision: { dx: number; dy: number; heldX?: boolean; heldY?: boolean },
  sticky: SnapStickyState
): SnapStickyState {
  sticky.x = decision.heldX ?? decision.dx !== 0;
  sticky.y = decision.heldY ?? decision.dy !== 0;
  return sticky;
}
