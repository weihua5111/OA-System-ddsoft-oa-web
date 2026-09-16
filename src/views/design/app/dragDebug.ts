/**
 * 2026-09-14 chenweihua：拖拽/缩放热路径调试开关。
 * 正式体验务必 false：DevTools 开着时 console.log 会明显掉帧。
 *
 * 2026-09-17 chenweihua：Phase0 吸附帧耗时探针（默认关）。
 * 打开 DESIGN_SNAP_PERF 后，coordinator 每帧 jobs+flush 耗时入样，满 180 帧打 P50/P95。
 */
export const DESIGN_DRAG_DEBUG = false;

/** 2026-09-17 chenweihua：吸附 RAF 帧耗时采样；仅 DEV 排查用，默认 false */
export const DESIGN_SNAP_PERF = false;

export function dragDebugLog(...args: unknown[]) {
  if (DESIGN_DRAG_DEBUG) console.log(...args);
}

export function dragDebugWarn(...args: unknown[]) {
  if (DESIGN_DRAG_DEBUG) console.warn(...args);
}

const SNAP_PERF_BATCH = 180;
const snapPerfSamples: number[] = [];

/**
 * 2026-09-17 chenweihua：记录一帧吸附主路径耗时（ms）。开关关闭时立即返回。
 */
export function snapPerfRecordFrame(ms: number) {
  if (!DESIGN_SNAP_PERF) return;
  if (!Number.isFinite(ms) || ms < 0) return;
  snapPerfSamples.push(ms);
  if (snapPerfSamples.length < SNAP_PERF_BATCH) return;

  const sorted = snapPerfSamples.slice().sort((a, b) => a - b);
  snapPerfSamples.length = 0;
  const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  // eslint-disable-next-line no-console -- Phase0 探针唯一出口
  console.info(
    `[SNAP-PERF] n=${sorted.length} P50=${p50.toFixed(2)}ms P95=${p95.toFixed(2)}ms max=${sorted[sorted.length - 1]?.toFixed(2)}ms`
  );
}

/** 2026-09-17 chenweihua：清空未满批的样本（松手时可调，避免混场景） */
export function snapPerfReset() {
  snapPerfSamples.length = 0;
}
