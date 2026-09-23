/**
 * 设备安全区几何（文档 11 D17.2 / P2-T34-02）。
 * 帧本地 insets → 世界矩形边线；不进 page.guides。
 * 20260923-chenweihua
 */

import type { ComponentSchema } from '../types';
import {
  matchFramePresetOriented,
  resolveSafeAreaInsets,
  type SafeAreaInsets
} from './framePresets';

export interface SafeAreaGuideLine {
  axis: 'x' | 'y';
  pos: number;
  from: number;
  to: number;
}

const SAFE_AREA_COLOR = 'rgb(52 199 89 / 55%)';

export function safeAreaGuideColor(): string {
  return SAFE_AREA_COLOR;
}

/**
 * 由画板盒子 + insets 生成四边引导线（世界坐标）。
 * inset=0 的边跳过。20260923-chenweihua
 */
export function insetsToGuideLines(
  box: { left: number; top: number; width: number; height: number },
  insets: SafeAreaInsets
): SafeAreaGuideLine[] {
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  const lines: SafeAreaGuideLine[] = [];
  if (insets.top > 0) {
    lines.push({
      axis: 'y',
      pos: box.top + insets.top,
      from: box.left,
      to: right
    });
  }
  if (insets.bottom > 0) {
    lines.push({
      axis: 'y',
      pos: bottom - insets.bottom,
      from: box.left,
      to: right
    });
  }
  if (insets.left > 0) {
    lines.push({
      axis: 'x',
      pos: box.left + insets.left,
      from: box.top,
      to: bottom
    });
  }
  if (insets.right > 0) {
    lines.push({
      axis: 'x',
      pos: right - insets.right,
      from: box.top,
      to: bottom
    });
  }
  return lines;
}

/**
 * 收集页内命中设备预设的画板安全区线。
 * 上限 cap 防超大页拖垮覆盖层。20260923-chenweihua
 */
export function collectSafeAreaGuideLines(
  components: readonly ComponentSchema[],
  out: SafeAreaGuideLine[],
  cap = 64
): void {
  for (const node of components) {
    if (out.length >= cap) return;
    if (node.parentId || node.hidden) continue;
    if (node.type !== 'frame' && node.type !== 'frameBoard') continue;
    const hit = matchFramePresetOriented(node.width, node.height);
    if (!hit) continue;
    const insets = resolveSafeAreaInsets(hit.preset, hit.landscape);
    if (!insets) continue;
    const lines = insetsToGuideLines(
      { left: node.left, top: node.top, width: node.width, height: node.height },
      insets
    );
    for (const line of lines) {
      if (out.length >= cap) return;
      out.push(line);
    }
  }
}
