/**
 * 20260918-chenweihua
 * 标尺刻度纯函数：1-2-5 阶梯、可见刻度、标签格式。
 *
 * 依赖：无（刻度算法自洽；单位换算见 core/unit.ts）
 * 被依赖：engine/dom/RulerCanvas.vue、core/ruler.spec.ts
 * 约束：
 *   1. 内部恒用世界 px；单位只影响 formatLabel 显示。
 *   2. 不碰 DOM / store；主次刻度密度落在舒适区（主 60–160 屏像素，次 ≥5）。
 *   3. 零 GC 友好：visibleTicks 写入调用方预分配缓冲，避免每帧 new 数组。
 */

/** 1-2-5 十进制阶梯，覆盖极端缩放（文档 11 §4.3） */
export const RULER_STEPS = [
  0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000,
  1000000
] as const;

/** 主刻度目标屏幕间距（px） */
export const RULER_TARGET_MAJOR = 80;

/** 次刻度最小屏幕间距（px） */
export const RULER_MIN_MINOR_SCREEN = 5;

export interface RulerSteps {
  /** 主刻度世界间距 */
  majorStep: number;
  /** 次刻度世界间距 */
  minorStep: number;
}

/**
 * 按 zoom 算主/次刻度阶梯。
 * zoom = 屏幕像素 / 世界单位（与 ViewState.zoom 一致）。
 */
export function computeSteps(zoom: number): RulerSteps {
  const z = zoom > 0 ? zoom : 0.02;
  const worldPerPx = 1 / z;
  const idealStep = RULER_TARGET_MAJOR * worldPerPx;
  let majorStep = RULER_STEPS[RULER_STEPS.length - 1];
  for (const step of RULER_STEPS) {
    if (step >= idealStep) {
      majorStep = step;
      break;
    }
  }
  // 取使次刻度屏幕间距 ≥5px 的最大细分数（文档 11 §4.3）
  const divisors = [10, 5, 4, 2];
  let divisor = 1;
  for (const d of divisors) {
    if (majorStep / d / worldPerPx >= RULER_MIN_MINOR_SCREEN) {
      divisor = d;
      break;
    }
  }
  return { majorStep, minorStep: majorStep / divisor };
}

export interface TickRange {
  /** 可见世界起点（含） */
  from: number;
  /** 可见世界终点（含） */
  to: number;
}

export interface TickBuffers {
  /** 次刻度世界坐标，调用方预分配；返回写入个数 */
  minor: Float32Array;
  /** 主刻度世界坐标 */
  major: Float32Array;
}

/**
 * 填充可见区次/主刻度到预分配缓冲。
 * @returns { minorCount, majorCount }
 */
export function visibleTicks(
  range: TickRange,
  steps: RulerSteps,
  buffers: TickBuffers
): { minorCount: number; majorCount: number } {
  const { from, to } = range;
  const { minorStep, majorStep } = steps;
  let minorCount = 0;
  let majorCount = 0;

  const start = Math.ceil(from / minorStep) * minorStep;
  const pad = minorStep * 0.001;
  for (let v = start; v <= to + pad; v += minorStep) {
    // 浮点对齐到阶梯，避免 0.1 累加漂移
    const snapped = Math.round(v / minorStep) * minorStep;
    const inRange = snapped >= from - pad && snapped <= to + pad;
    if (inRange && minorCount < buffers.minor.length) {
      buffers.minor[minorCount] = snapped;
      minorCount += 1;
      // 主刻度：落在 majorStep 整数倍上
      const majorRatio = snapped / majorStep;
      if (Math.abs(majorRatio - Math.round(majorRatio)) <= 1e-6 && majorCount < buffers.major.length) {
        buffers.major[majorCount] = snapped;
        majorCount += 1;
      }
    }
  }
  return { minorCount, majorCount };
}

/**
 * 标签格式化（世界 px 数值，未做单位换算前）。
 * 大数缩写；高 zoom 保留小数（文档 11 §4.3）。
 */
export function formatLabel(worldValue: number, zoom: number): string {
  if (worldValue === 0) return '0';
  const sign = worldValue < 0 ? '-' : '';
  const abs = Math.abs(worldValue);

  if (abs >= 1e6) {
    return `${sign}${trimTrailingZero((abs / 1e6).toFixed(1))}M`;
  }
  if (abs >= 10000) {
    return `${sign}${trimTrailingZero((abs / 1000).toFixed(1))}k`;
  }

  if (zoom > 128) {
    return `${sign}${trimTrailingZero(abs.toFixed(2))}`;
  }
  if (zoom > 32) {
    return `${sign}${trimTrailingZero(abs.toFixed(1))}`;
  }
  return `${sign}${Math.round(abs)}`;
}

function trimTrailingZero(text: string): string {
  return text.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}
