/**
 * 2026-09-14 chenweihua：拖拽/缩放热路径调试开关。
 * 正式体验务必 false：DevTools 开着时热路径打日志会明显掉帧。
 *
 * 2026-09-17 chenweihua：Phase0 吸附帧耗时探针（默认关）。
 * 打开 DESIGN_SNAP_PERF 后，coordinator 每帧 jobs+flush 耗时入样，满 180 帧清空。
 *
 * 20261019-chenweihua：随控制台降噪移除 dragDebugLog（内部仅 console.log）及探针的
 * P50/P95 输出，dragDebugWarn（console.warn）保留，告警类日志不受降噪影响。
 *
 * 2026-09-17 chenweihua：选中/移动/释放的间距、同距色块、等高/等宽标注永不降级。
 * isSnapDegradeActive 恒 false；仅保留帧耗时采样供 SNAP_PERF 探针。
 * 注意：禁止顶层 import element-plus（会拖进 Canvas 热路径 chunk，易导致异步组件加载超时）。
 */

export const DESIGN_DRAG_DEBUG = false;

/** 2026-09-17 chenweihua：吸附 RAF 帧耗时采样；仅 DEV 排查用，默认 false */
export const DESIGN_SNAP_PERF = false;

/**
 * @deprecated 辅助层永不降级；保留常量恒 false。
 */
export const DESIGN_SNAP_DEGRADE = false;

export function dragDebugWarn(...args: unknown[]) {
  if (DESIGN_DRAG_DEBUG) console.warn(...args);
}

const SNAP_PERF_BATCH = 180;
const snapPerfSamples: number[] = [];

/**
 * 2026-09-17 chenweihua：辅助显示永不降级（间距/同距色块/等高宽等）。
 */
export function isSnapDegradeActive(): boolean {
  return false;
}

/**
 * 2026-09-17 chenweihua：帧耗时入样仅供 SNAP_PERF；不再驱动降级。
 */
export function noteSnapFrameMs(_ms: number) {
  /* 辅助 UX 永不降级，此处不再累计 degrade 状态 */
}

/**
 * 2026-09-17 chenweihua：记录一帧吸附主路径耗时（ms）。开关关闭时立即返回。
 */
export function snapPerfRecordFrame(ms: number) {
  if (!DESIGN_SNAP_PERF) return;
  if (!Number.isFinite(ms) || ms < 0) return;
  snapPerfSamples.push(ms);
  if (snapPerfSamples.length < SNAP_PERF_BATCH) return;

  // 20261019-chenweihua-原 P50/P95 的 console.log 已随降噪移除，排序结果随之无消费方，
  // 此处只保留原有的「满批即清空」行为，不再计算中位数分位
  snapPerfSamples.length = 0;
}

/** 2026-09-17 chenweihua：清空未满批的样本 */
export function snapPerfReset() {
  snapPerfSamples.length = 0;
}

/** 2026-09-17 chenweihua：兼容旧调用；辅助层已永不降级 */
export function resetSnapDegrade() {
  snapPerfSamples.length = 0;
}
