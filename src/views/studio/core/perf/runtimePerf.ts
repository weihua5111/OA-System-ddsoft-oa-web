/**
 * 预览运行时 1000 节点性能预算与基准声明（STUDIO-FE-08）。
 *
 * 覆盖：视口裁剪（线性 + 空间索引）、1000 节点数据绑定/条件解析、
 * 表达式 1000 次求值（事件与数据两套 DSL）、20 动作链、批量覆写增量补丁与近似堆增量。
 * 约束：只声明数字与场景；测量在 runtimePerf.spec.ts。
 * 与既有 studioBudget（1 万节点裁剪 / 序列化）与 eventBudget（1 万节点索引 / 触发）
 * 保持独立，不相互覆盖。
 */

export const RUNTIME_PERF_BUDGET = {
  /** 1000 节点视口裁剪（线性） */
  cull1000Ms: 2,
  /** 1000 节点视口裁剪（预建空间索引） */
  cullSpatial1000Ms: 2,
  /** 1000 节点数据绑定 + 条件解析（单次全页） */
  dataOverrides1000Ms: 20,
  /** 事件表达式 1000 次连续求值（AST 缓存热） */
  evaluateExpression1000Ms: 20,
  /** 数据表达式 1000 次连续求值（AST 缓存热） */
  evalDataExpression1000Ms: 20,
  /** 20 动作链（条件 + 变量 + 显隐）单次执行 */
  actionChain20Ms: 2,
  /** 1000 节点批量覆写补丁单次调用 */
  patchBatch1000Ms: 5,
  /** 1000 节点场景下循环解析后的近似堆增长上限（需 --expose-gc 才断言） */
  heapGrowthMb: 2,
  /** 相对基线劣化阈值（> 则 fail） */
  regressionFailRatio: 1.15
} as const;

/**
 * 相对回归的噪声下限（ms）：
 * 10~20µs 级指标（如 actionChain20Ms / cull1000Ms）的调度抖动本身就能超过 15%，
 * 与 eventBudget 对微秒级指标的处理一致 —— 这类项仍由绝对预算守门，不参与相对回归。
 */
export const RUNTIME_PERF_REGRESSION_FLOOR_MS = 0.02;

export const RUNTIME_PERF_SCALE = {
  nodes: 1_000,
  expressionRounds: 1_000,
  actionChainLen: 20,
  patchNodes: 1_000,
  chainSamples: 40
} as const;

export type RuntimePerfMetricKey =
  | 'cull1000Ms'
  | 'cullSpatial1000Ms'
  | 'dataOverrides1000Ms'
  | 'evaluateExpression1000Ms'
  | 'evalDataExpression1000Ms'
  | 'actionChain20Ms'
  | 'patchBatch1000Ms';

export interface RuntimePerfBaseline {
  updatedAt: string;
  metrics: Partial<Record<RuntimePerfMetricKey, number>>;
}

/** 写回基线时的相对回归检查键（堆增量不进相对基线） */
export const RUNTIME_PERF_METRIC_KEYS: readonly RuntimePerfMetricKey[] = [
  'cull1000Ms',
  'cullSpatial1000Ms',
  'dataOverrides1000Ms',
  'evaluateExpression1000Ms',
  'evalDataExpression1000Ms',
  'actionChain20Ms',
  'patchBatch1000Ms'
];

export function runtimePerfDigest(): string {
  return [
    `cull1k≤${RUNTIME_PERF_BUDGET.cull1000Ms}ms`,
    `cullSp1k≤${RUNTIME_PERF_BUDGET.cullSpatial1000Ms}ms`,
    `dataBind1k≤${RUNTIME_PERF_BUDGET.dataOverrides1000Ms}ms`,
    `expr1k≤${RUNTIME_PERF_BUDGET.evaluateExpression1000Ms}ms`,
    `dataExpr1k≤${RUNTIME_PERF_BUDGET.evalDataExpression1000Ms}ms`,
    `chain20≤${RUNTIME_PERF_BUDGET.actionChain20Ms}ms`,
    `patch1k≤${RUNTIME_PERF_BUDGET.patchBatch1000Ms}ms`,
    `heap≤${RUNTIME_PERF_BUDGET.heapGrowthMb}MB`
  ].join(' · ');
}

/** 相对基线：任一项 > baseline * ratio 则返回超标键；无基线、基线缺项或低于噪声下限跳过。 */
export function findRuntimePerfBreaches(
  measured: Partial<Record<RuntimePerfMetricKey, number>>,
  baseline: RuntimePerfBaseline | null | undefined,
  ratio = RUNTIME_PERF_BUDGET.regressionFailRatio
): RuntimePerfMetricKey[] {
  if (!baseline?.metrics) return [];
  const bad: RuntimePerfMetricKey[] = [];
  for (const key of Object.keys(measured) as RuntimePerfMetricKey[]) {
    const m = measured[key];
    const b = baseline.metrics[key];
    if (m == null || b == null || !(b > 0)) continue;
    if (b < RUNTIME_PERF_REGRESSION_FLOOR_MS) continue;
    if (m > b * ratio) bad.push(key);
  }
  return bad;
}

/**
 * 基线锚定：多组采样逐键取中位数，避免基线被单次幸运值锚定偏低。
 * 仅在写回模式使用。
 */
export function anchorRuntimePerf(
  samples: Partial<Record<RuntimePerfMetricKey, number>>[]
): Partial<Record<RuntimePerfMetricKey, number>> {
  const acc = new Map<RuntimePerfMetricKey, number[]>();
  for (const sample of samples) {
    for (const key of Object.keys(sample) as RuntimePerfMetricKey[]) {
      const v = sample[key];
      if (v == null || !Number.isFinite(v)) continue;
      if (!acc.has(key)) acc.set(key, []);
      acc.get(key)!.push(v);
    }
  }
  const out: Partial<Record<RuntimePerfMetricKey, number>> = {};
  for (const [key, list] of acc) {
    const sorted = [...list].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    out[key] = sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return out;
}
