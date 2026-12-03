/**
 * 业绩目标的周期口径换算
 *
 * 20261026-chenweihua：月 / 季 / 年三种周期在库里对应三组不同的档位
 * （year+month、year+quarter、year），后端入库前会直接拒掉口径不清的目标
 * （「这条目标算 5 月还是算第二季度」没有答案，按周期汇总的完成率也就没法算），
 * 所以口径互斥必须在前端先收口 —— 不属于当前周期的档位一律归零，
 * 否则界面上留着一个上季度的 3 就会被原样提交，然后被后端打回。
 */
import type { CrmTargetMetric, CrmTargetPeriod } from '@/types/api/crms';

/** 月份取值范围 */
export const CRM_TARGET_MONTH_MIN = 1;
export const CRM_TARGET_MONTH_MAX = 12;

/** 季度取值范围 */
export const CRM_TARGET_QUARTER_MIN = 1;
export const CRM_TARGET_QUARTER_MAX = 4;

/** 归一后的三档位 */
export interface TargetPeriodSlots {
  year: number;
  month: number;
  quarter: number;
}

/** 按周期归一：不属于当前周期的档位归零 */
export function normalizeTargetPeriod(
  period: CrmTargetPeriod,
  year: number,
  month: number,
  quarter: number
): TargetPeriodSlots {
  if (period === 'month') return { year, month, quarter: 0 };
  if (period === 'quarter') return { year, month: 0, quarter };
  return { year, month: 0, quarter: 0 };
}

/** 周期口径校验：通过返回 null，不通过返回给用户看的原因 */
export function validateTargetPeriod(
  period: CrmTargetPeriod,
  year: number,
  month: number,
  quarter: number
): string | null {
  if (!year || year <= 0) return '请填写目标年份';
  if (period === 'month') {
    if (month < CRM_TARGET_MONTH_MIN || month > CRM_TARGET_MONTH_MAX) return '月目标的月份必须在 1~12 之间';
    if (quarter !== 0) return '月目标的季度必须为 0';
    return null;
  }
  if (period === 'quarter') {
    if (quarter < CRM_TARGET_QUARTER_MIN || quarter > CRM_TARGET_QUARTER_MAX) {
      return '季目标的季度必须在 1~4 之间';
    }
    if (month !== 0) return '季目标的月份必须为 0';
    return null;
  }
  if (month !== 0 || quarter !== 0) return '年目标的月份与季度都必须为 0';
  return null;
}

/** 指标决定比的是金额还是数量 */
export function metricUsesAmount(metric: CrmTargetMetric): boolean {
  return metric === 'amount';
}

/** 指标的目标值校验：金额指标比金额，其余比数量 */
export function validateTargetValue(
  metric: CrmTargetMetric,
  targetAmount: number | null,
  targetCount: number | null
): string | null {
  if (metricUsesAmount(metric)) {
    if (targetAmount === null || targetAmount <= 0) return '成交金额指标的目标金额必须大于 0';
    return null;
  }
  if (targetCount === null || targetCount <= 0) return '该指标的目标数量必须大于 0';
  return null;
}

/** 周期展示：把三档位拼成一句话 */
export function formatTargetPeriod(period: CrmTargetPeriod, year: number, month: number, quarter: number): string {
  if (period === 'month') return `${year} 年 ${month} 月`;
  if (period === 'quarter') return `${year} 年 第 ${quarter} 季度`;
  return `${year} 年`;
}

/** 当前季度（1~4），新增季目标时给个默认值 */
export function currentQuarterOf(now = new Date()): number {
  return Math.ceil((now.getMonth() + 1) / 3);
}
