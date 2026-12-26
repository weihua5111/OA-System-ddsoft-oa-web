/**
 * 20261225-chenweihua：内控看板（FE-W01-10）演示内存库（只读快照）。
 * 数据源：./data/control-dashboard.json（与 BE-W01-12 真实库同口径算出，结构 { overview, heatmap, coverage, deficiency, trend }）。
 * 看板为聚合只读视图，演示态不做写库；refresh 仅返回本次概览快照。返回形状与契约 data 一致（R 包装由 http 解包，演示函数直接返回 data）。
 */
import type {
  ControlDashboardView,
  CoverageView,
  DeficiencyView,
  HeatmapType,
  HeatmapView,
  Overview,
  TrendView
} from '../types/control-dashboard';
import raw from './data/control-dashboard.json';

const SRC = raw as unknown as ControlDashboardView;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

// ---------------- 复位 ----------------

/** 20261225-chenweihua：看板为只读聚合视图，无可变状态；保留复位钩子以与其他域 demo 模块的 reset 约定一致。 */
export function resetControlDashboardDemo(): void {
  // 只读快照，无需复位
}

resetControlDashboardDemo();

// ---------------- 各域只读查询 ----------------

/** 总览汇总卡片 */
export function overview(): Overview {
  return clone(SRC.overview);
}

/** 风险热力图（固有 / 剩余；演示数据集仅一份，按入参回写 type 口径标识） */
export function heatmap(type: HeatmapType = 'inherent'): HeatmapView {
  const view = clone(SRC.heatmap);
  view.type = type;
  return view;
}

/** 控制覆盖率与未覆盖风险清单 */
export function coverage(): CoverageView {
  return clone(SRC.coverage);
}

/** 缺陷分布（等级 / 来源 / 单位 / 状态） */
export function deficiency(): DeficiencyView {
  return clone(SRC.deficiency);
}

/** 近 N 个月趋势（≤0 取 12，上限 36；演示数据集固定 12 个月，按入参回写 months 标识） */
export function trend(months = 12): TrendView {
  const view = clone(SRC.trend);
  const n = Math.max(1, Math.min(36, Number(months) || 12));
  view.months = n;
  return view;
}

/** 刷新 / 预热：演示态返回本次概览快照（不写业务数据） */
export function refresh(): Overview {
  return clone(SRC.overview);
}
