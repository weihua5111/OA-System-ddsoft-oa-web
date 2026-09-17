/**
 * 20260918-chenweihua
 * 持久参考线纯函数：创建、命中、转吸附候选。
 *
 * 依赖：types、core/id
 * 被依赖：stores/guides.ts、useSnapEngine、RulerArea
 * 约束：内部恒世界 px；命中阈值按屏幕像素 ÷ zoom。
 */

import type { Axis, GuideCandidate, Rect } from '../types/geometry';
import type { Guide } from '../types/schema';
import { nextId } from './id';

/** 命中参考线的屏幕像素阈值（文档 11 §4.5.2） */
export const GUIDE_HIT_SCREEN = 3;

/** 拖回标尺删除的屏幕接近阈值 */
export const GUIDE_DELETE_NEAR_SCREEN = 4;

export function createGuide(axis: Axis, position: number, extras?: Partial<Pick<Guide, 'locked' | 'color'>>): Guide {
  return {
    id: nextId('gd'),
    axis,
    // 与 es-drager parseInt 渲染对齐：参考线落整数世界像素，吸附才能视觉贴死
    position: Math.round(position),
    locked: extras?.locked,
    color: extras?.color
  };
}

/** 归一化页面 guides；缺省或缺坏数据 → [] */
export function normalizeGuides(raw: unknown): Guide[] {
  if (!Array.isArray(raw)) return [];
  const result: Guide[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      // skip
    } else {
      const g = item as Partial<Guide>;
      const ok = typeof g.id === 'string' && (g.axis === 'x' || g.axis === 'y') && typeof g.position === 'number';
      if (ok) {
        result.push({
          id: g.id as string,
          axis: g.axis as Axis,
          position: Math.round(g.position as number),
          locked: typeof g.locked === 'boolean' ? g.locked : undefined,
          color: typeof g.color === 'string' ? g.color : undefined
        });
      }
    }
  }
  return result;
}

/**
 * 命中测试：返回距离最近且在阈值内的参考线 id。
 * thresholdWorld = GUIDE_HIT_SCREEN / zoom
 */
export function hitTestGuide(guides: Guide[], world: { x: number; y: number }, thresholdWorld: number): string | null {
  let bestId: string | null = null;
  let bestDist = thresholdWorld;
  for (const g of guides) {
    if (!g.locked) {
      const dist = g.axis === 'x' ? Math.abs(world.x - g.position) : Math.abs(world.y - g.position);
      if (dist <= bestDist) {
        bestDist = dist;
        bestId = g.id;
      }
    }
  }
  return bestId;
}

/**
 * 持久参考线 → 吸附候选。
 * 竖线只贡献 x；横线只贡献 y；异轴填 Infinity，避免 |v-0| 在原点附近假命中。
 * 包围盒拉到极大跨度，对齐辅助线可贯穿视口。
 * 20260918-chenweihua
 */
export function guidesToAlignCandidates(guides: Guide[]): GuideCandidate[] {
  const SPAN = 1e7;
  const DEAD: [number, number, number] = [Infinity, Infinity, Infinity];
  return guides.map(g => {
    if (g.axis === 'x') {
      const p = g.position;
      const box: Rect = { left: p, top: -SPAN / 2, width: 0, height: SPAN };
      return { id: g.id, xs: [p, p, p], ys: DEAD, box };
    }
    const p = g.position;
    const box: Rect = { left: -SPAN / 2, top: p, width: SPAN, height: 0 };
    return { id: g.id, xs: DEAD, ys: [p, p, p], box };
  });
}

/**
 * 拖动参考线时的单轴吸附：吸到同轴其它参考线、或对象边/中线。
 * 返回修正后的 position；无线在阈值内则原值。
 * 20260918-chenweihua
 */
export function snapGuidePosition(input: { position: number; targets: number[]; thresholdWorld: number }): number {
  let best = input.position;
  let bestDist = input.thresholdWorld;
  for (const t of input.targets) {
    const dist = Math.abs(input.position - t);
    if (dist <= bestDist) {
      bestDist = dist;
      best = t;
    }
  }
  // 整数像素：与 es-drager / 节点盒对齐，避免线贴上盒子差 1px
  return Math.round(best);
}

/** 从节点盒提取某轴上的吸附目标（起边、中心、末边） */
export function nodeAxisTargets(
  nodes: Array<{ left: number; top: number; width: number; height: number }>,
  axis: Axis
): number[] {
  const out: number[] = [];
  for (const n of nodes) {
    if (axis === 'x') {
      out.push(n.left, n.left + n.width / 2, n.left + n.width);
    } else {
      out.push(n.top, n.top + n.height / 2, n.top + n.height);
    }
  }
  return out;
}

/** 是否应删除：指针落在标尺条带内（由调用方换算）或靠近标尺内侧 */
export function shouldDeleteOnRelease(nearRuler: boolean): boolean {
  return nearRuler;
}
