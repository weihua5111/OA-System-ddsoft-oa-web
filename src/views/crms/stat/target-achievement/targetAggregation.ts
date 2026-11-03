/**
 * 目标达成统计的取数口径与按月聚合
 *
 * 20261028-chenweihua：数据来自业绩目标列表接口 `/crm/target/list`（fe_crm_target）——
 * 后端没有「按月聚合的目标达成」端点，但目标表自带 year / month / target_count / achieved_count，
 * 所以这里按「指标 + 月度 + 年份」取回目标明细，再在前端按月汇总。
 *
 * <p>20261028-chenweihua：金额型指标比目标金额、数量型指标比目标数量（后端 TargetMetricEnum.usesAmount 同口径）——
 * 取错列的话完成率会算成另一个口径，而完成率算错在界面上完全看不出异常，只表现为「业绩看板不准」。
 */
import { formatCrmAmount, formatCrmNumber } from '@/views/crms/utils/format';
import type { CrmTarget } from '@/types/api/crms';

/** 目标值口径：金额（成交 / 回款）还是数量（客户 / 商机 / 跟进） */
export type TargetValueType = 'amount' | 'count';

/** 某个月的达成情况 */
export interface TargetAchievementRow {
  /** 年月（yyyy-MM） */
  period: string;
  /** 月份（1~12） */
  month: number;
  /** 目标值 */
  target: number;
  /** 完成值 */
  achieved: number;
  /** 当月是否有目标记录（没有记录时目标与完成都显示「—」而不是 0） */
  hasData: boolean;
}

/** 一年 12 个月 */
const MONTH_COUNT = 12;

/** 按月累加的桶 */
interface MonthBucket {
  /** 目标合计 */
  target: number;
  /** 完成合计 */
  achieved: number;
  /** 当月是否有目标记录 */
  hasData: boolean;
}

/** 取一条目标的目标值与完成值（金额口径与数量口径取不同列） */
function pickValues(row: CrmTarget, valueType: TargetValueType): [number, number] {
  if (valueType === 'amount') return [row.targetAmount, row.achievedAmount];
  return [row.targetCount, row.achievedCount];
}

/** 组装某个月的行 */
function buildRow(month: number, bucket: MonthBucket | undefined, year: number): TargetAchievementRow {
  return {
    period: `${year}-${String(month).padStart(2, '0')}`,
    month,
    target: bucket?.target ?? 0,
    achieved: bucket?.achieved ?? 0,
    hasData: bucket?.hasData ?? false
  };
}

/**
 * 按月聚合目标记录。
 *
 * @param rows 目标记录
 * @param valueType 取金额列还是数量列
 * @param year 年份（决定 period 文案）
 */
export function aggregateByMonth(rows: CrmTarget[], valueType: TargetValueType, year: number): TargetAchievementRow[] {
  const buckets = new Map<number, MonthBucket>();
  rows.forEach(row => {
    // 20261028-chenweihua：季度 / 年度目标的 month 是 0，不属于月度口径，丢掉而不是并到 1 月
    const month = row.month;
    if (month < 1 || month > MONTH_COUNT) return;
    const [target, achieved] = pickValues(row, valueType);
    const bucket = buckets.get(month) ?? { target: 0, achieved: 0, hasData: false };
    bucket.target += target;
    bucket.achieved += achieved;
    bucket.hasData = true;
    buckets.set(month, bucket);
  });
  return Array.from({ length: MONTH_COUNT }, (_item, index) => buildRow(index + 1, buckets.get(index + 1), year));
}

/**
 * 这一组月度行里有没有真实数据。
 *
 * 20261029-chenweihua：整组都没有时，汇总要显示「—」而不是「0」——
 * 「目标数量：0」在业绩看板里会被读成「这个指标的目标是 0」。
 *
 * @param rows 按月聚合后的行
 */
export function hasAnyData(rows: TargetAchievementRow[]): boolean {
  return rows.some(row => row.hasData);
}

/** 汇总：目标合计与完成合计 */
export function sumTargets(rows: TargetAchievementRow[]): { target: number; achieved: number } {
  return rows.reduce((acc, row) => ({ target: acc.target + row.target, achieved: acc.achieved + row.achieved }), {
    target: 0,
    achieved: 0
  });
}

/**
 * 目标值 / 完成值的展示。
 *
 * @param value 值
 * @param valueType 金额口径还是数量口径
 * @param hasData 当月是否有数据（没有就不显示 0）
 */
export function formatTargetValue(value: number, valueType: TargetValueType, hasData: boolean): string {
  if (!hasData) return '—';
  if (valueType === 'amount') return formatCrmAmount(value);
  return formatCrmNumber(value);
}

/**
 * 完成率文案。
 *
 * 20261028-chenweihua：这里不用共享的 formatCrmPercent ——
 * 它按「绝对值 ≤ 1 视为小数」猜口径，完成率 0.5% 会被当成 50% 显示。
 * 完成率算错时界面上看不出任何异常，所以自己按百分比算。
 */
export function formatCompletionRate(achieved: number, target: number): string {
  if (!target) return '—';
  return `${((achieved / target) * 100).toFixed(0)}%`;
}
