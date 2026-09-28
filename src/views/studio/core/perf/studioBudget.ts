/**
 * Studio 综合性能预算与基准规模（文档 12 附录 B / 11 D19+D20 / P2-T38-02）。
 *
 * CI：绝对预算必过；有 baseline 时劣化 >15% fail。
 * 20260923-chenweihua
 * 20260924-chenweihua：D19.2 增补空间索引裁剪门禁 cullSpatial10kMs。
 */

/** 绝对门禁（设计门槛） */
export const STUDIO_BUDGET = {
  /** 10000 节点视口裁剪单次（线性路径） */
  cull10kMs: 16,
  /**
   * 10000 节点 + 预建空间索引的裁剪单次（平移热路径）。
   * 含 query+精判，不含建索引（索引随 version 重建）。20260924-chenweihua
   */
  cullSpatial10kMs: 8,
  /** 300 节点页同步序列化（自动保存预算） */
  serialize300Ms: 8,
  /** 1000 节点页同步序列化（大页主线程上限，Worker 路径另测） */
  serialize1kMs: 40,
  /** 相对基线劣化阈值 */
  regressionFailRatio: 1.15
} as const;

export const STUDIO_BENCH_SCALE = {
  cullNodes: 10_000,
  serialize300: 300,
  serialize1k: 1_000
} as const;

export type StudioBenchMetricKey = 'cull10kMs' | 'cullSpatial10kMs' | 'serialize300Ms' | 'serialize1kMs';

export interface StudioBenchBaseline {
  updatedAt: string;
  metrics: Partial<Record<StudioBenchMetricKey, number>>;
}

export function studioBudgetDigest(): string {
  return [
    `cull10k≤${STUDIO_BUDGET.cull10kMs}ms`,
    `cullSp10k≤${STUDIO_BUDGET.cullSpatial10kMs}ms`,
    `ser300≤${STUDIO_BUDGET.serialize300Ms}ms`,
    `ser1k≤${STUDIO_BUDGET.serialize1kMs}ms`,
    `regress>${((STUDIO_BUDGET.regressionFailRatio - 1) * 100).toFixed(0)}%fail`
  ].join(' · ');
}

/**
 * 相对基线：任一项 > baseline * ratio 则返回超标键。
 * 20260923-chenweihua
 */
export function findStudioRegressionBreaches(
  measured: Partial<Record<StudioBenchMetricKey, number>>,
  baseline: StudioBenchBaseline | null | undefined,
  ratio = STUDIO_BUDGET.regressionFailRatio
): StudioBenchMetricKey[] {
  if (!baseline?.metrics) return [];
  const bad: StudioBenchMetricKey[] = [];
  for (const key of Object.keys(measured) as StudioBenchMetricKey[]) {
    const m = measured[key];
    const b = baseline.metrics[key];
    if (m == null || b == null || !(b > 0)) continue;
    if (m > b * ratio) bad.push(key);
  }
  return bad;
}
