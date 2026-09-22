/**
 * 事件系统性能预算与基准规模（文档 34 T17 / §15.2）。
 *
 * 意图：CI 用绝对预算守门；bench 脚本对照基线，劣化 >15% 即 fail。
 * 本文件只声明数字与场景；测量在 eventBudget.spec / scripts。
 *
 * 20260923-chenweihua
 * 依赖：无
 * 被依赖：eventBudget.spec、bench:studio-event
 */

/** §15.2 交互 / 吞吐 / 内存门禁（设计门槛） */
export const EVENT_BUDGET = {
  /** 10000 节点一次性构建事件索引 */
  indexBuild10kMs: 30,
  /** 单节点增量补丁 */
  indexPatchMs: 1,
  /** 索引命中 P99（eventsFromIndex） */
  hitLookupP99Ms: 1,
  /** 20 动作链（含条件/变量）P95 / P99 */
  actionChain20P95Ms: 2,
  actionChain20P99Ms: 4,
  /** 表达式 1000 次连续求值（AST 缓存热） */
  expression1000Ms: 50,
  /** 连续 1000 次触发后堆增长上限 */
  heapGrowthAfter1kTriggersMb: 1,
  /** 相对基线劣化阈值（> 则 CI fail） */
  regressionFailRatio: 1.15
} as const;

/** 默认压测规模（§15.2 验收口径） */
export const EVENT_BENCH_SCALE = {
  nodes: 10_000,
  /** 带 events 的节点数（合计约 2000 条事件，每节点 1 条） */
  eventNodes: 2_000,
  variables: 200,
  actionChainLen: 20,
  triggerRounds: 1_000,
  expressionRounds: 1_000,
  /** 命中采样次数（算 P99） */
  hitSamples: 2_000
} as const;

export type EventBenchMetricKey =
  | 'indexBuild10kMs'
  | 'indexPatchMs'
  | 'hitLookupP99Ms'
  | 'actionChain20P95Ms'
  | 'expression1000Ms';

/** 基线文件形状（相对回归） */
export interface EventBenchBaseline {
  updatedAt: string;
  metrics: Partial<Record<EventBenchMetricKey, number>>;
}

/** 给 DOM data-* / 压测脚本读的扁平声明 */
export function eventBudgetDigest(): string {
  return [
    `idx10k≤${EVENT_BUDGET.indexBuild10kMs}ms`,
    `chain20P95≤${EVENT_BUDGET.actionChain20P95Ms}ms`,
    `expr1k≤${EVENT_BUDGET.expression1000Ms}ms`,
    `heap1k≤${EVENT_BUDGET.heapGrowthAfter1kTriggersMb}MB`,
    `regress>${((EVENT_BUDGET.regressionFailRatio - 1) * 100).toFixed(0)}%fail`
  ].join(' · ');
}

/**
 * 相对基线：任一项 > baseline * ratio 则返回超标键；无基线或基线缺项跳过。
 * 20260923-chenweihua
 */
export function findRegressionBreaches(
  measured: Partial<Record<EventBenchMetricKey, number>>,
  baseline: EventBenchBaseline | null | undefined,
  ratio = EVENT_BUDGET.regressionFailRatio
): EventBenchMetricKey[] {
  if (!baseline?.metrics) return [];
  const bad: EventBenchMetricKey[] = [];
  for (const key of Object.keys(measured) as EventBenchMetricKey[]) {
    const m = measured[key];
    const b = baseline.metrics[key];
    if (m == null || b == null || !(b > 0)) continue;
    if (m > b * ratio) bad.push(key);
  }
  return bad;
}
