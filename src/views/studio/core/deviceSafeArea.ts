/**
 * 设备安全区几何（文档 11 D17.2 / P2-T34-02）。
 * 帧本地 insets → 世界矩形边线；不进 page.guides。
 * 20260923-chenweihua
 */

import type { ComponentSchema } from '../types';
import { type SafeAreaInsets, matchFramePresetOriented, resolveSafeAreaInsets } from './framePresets';

export interface SafeAreaGuideLine {
  axis: 'x' | 'y';
  pos: number;
  from: number;
  to: number;
}

/** 单帧全页安全区线段上限，防超大页拖垮覆盖层。20260923-chenweihua */
export const SAFE_AREA_LINE_CAP = 64;

const SAFE_AREA_COLOR = 'rgb(52 199 89 / 55%)';

/** 线段对象池：overlay 热路径零分配。20260923-chenweihua */
const LINE_POOL: SafeAreaGuideLine[] = [];
let poolUsed = 0;

export function safeAreaGuideColor(): string {
  return SAFE_AREA_COLOR;
}

/** 开始一轮收集前调用，复用池内线段对象。20260923-chenweihua */
export function beginSafeAreaCollect(): void {
  poolUsed = 0;
}

function pushLine(
  out: SafeAreaGuideLine[],
  axis: 'x' | 'y',
  pos: number,
  from: number,
  to: number,
  cap: number
): boolean {
  if (out.length >= cap) return false;
  let line = LINE_POOL[poolUsed];
  if (!line) {
    line = { axis, pos, from, to };
    LINE_POOL[poolUsed] = line;
  } else {
    line.axis = axis;
    line.pos = pos;
    line.from = from;
    line.to = to;
  }
  poolUsed += 1;
  out.push(line);
  return out.length < cap;
}

/**
 * 由画板盒子 + insets 写入四边引导线（世界坐标）。
 * inset=0 的边跳过；满 cap 提前停。20260923-chenweihua
 */
export function appendInsetsGuideLines(
  box: { left: number; top: number; width: number; height: number },
  insets: SafeAreaInsets,
  out: SafeAreaGuideLine[],
  cap = SAFE_AREA_LINE_CAP
): void {
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  if (insets.top > 0 && !pushLine(out, 'y', box.top + insets.top, box.left, right, cap)) return;
  if (insets.bottom > 0 && !pushLine(out, 'y', bottom - insets.bottom, box.left, right, cap)) return;
  if (insets.left > 0 && !pushLine(out, 'x', box.left + insets.left, box.top, bottom, cap)) return;
  if (insets.right > 0) pushLine(out, 'x', right - insets.right, box.top, bottom, cap);
}

/**
 * 由画板盒子 + insets 生成四边引导线（世界坐标）。
 * 一次性/测试用；不碰热路径对象池。20260923-chenweihua
 */
export function insetsToGuideLines(
  box: { left: number; top: number; width: number; height: number },
  insets: SafeAreaInsets
): SafeAreaGuideLine[] {
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  const lines: SafeAreaGuideLine[] = [];
  if (insets.top > 0) {
    lines.push({ axis: 'y', pos: box.top + insets.top, from: box.left, to: right });
  }
  if (insets.bottom > 0) {
    lines.push({ axis: 'y', pos: bottom - insets.bottom, from: box.left, to: right });
  }
  if (insets.left > 0) {
    lines.push({ axis: 'x', pos: box.left + insets.left, from: box.top, to: bottom });
  }
  if (insets.right > 0) {
    lines.push({ axis: 'x', pos: right - insets.right, from: box.top, to: bottom });
  }
  return lines;
}

/**
 * 收集页内命中设备预设的画板安全区线。
 * 可见性（effectiveHidden / 视口）由 skip 统一裁剪，收集侧只认顶层画板。20260923-chenweihua
 */
export function collectSafeAreaGuideLines(
  components: readonly ComponentSchema[],
  out: SafeAreaGuideLine[],
  cap = SAFE_AREA_LINE_CAP,
  skip?: (node: ComponentSchema) => boolean
): void {
  for (const node of components) {
    if (out.length >= cap) return;
    // 先类型/层级，再 skip，避免非画板白跑 inherit/视口。20260923-chenweihua
    if (node.parentId) continue;
    if (node.type !== 'frame' && node.type !== 'frameBoard') continue;
    if (skip?.(node)) continue;
    const hit = matchFramePresetOriented(node.width, node.height);
    if (!hit) continue;
    const insets = resolveSafeAreaInsets(hit.preset, hit.landscape);
    if (!insets) continue;
    appendInsetsGuideLines(
      { left: node.left, top: node.top, width: node.width, height: node.height },
      insets,
      out,
      cap
    );
  }
}
