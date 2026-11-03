/**
 * 回款期次的文案与推导
 *
 * 20261030-chenweihua：
 * 原型《回款计划》里一个订单被拆成 4 段期次（第1期(共4期) … 第4期(共4期)），
 * 但库里没有 period 列（BP-11 财务域业务列），
 * 所以这里按「同一订单内按计划回款日期升序」推导出期次序号 —— 用的是真数据，不是写死的序号。
 */
import type { CrmPaymentPlan } from '@/types/api/crms';

/** 原型的四段期次文案 */
export const CRM_PAYMENT_PLAN_PERIOD_TEXTS = ['第1期(共4期)', '第2期(共4期)', '第3期(共4期)', '第4期(共4期)'] as const;

/**
 * 推导每条计划的期次序号（1 起）。
 *
 * @param rows 计划行（通常是当前页）
 * @returns 计划 id → 期次序号
 */
export function resolvePaymentPlanPeriodIndexes(rows: CrmPaymentPlan[]): Map<string, number> {
  const groups = new Map<string, CrmPaymentPlan[]>();
  rows.forEach(row => {
    const key = row.orderId ?? row.orderNo ?? '';
    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(row);
      return;
    }
    groups.set(key, [row]);
  });
  const result = new Map<string, number>();
  groups.forEach(list => {
    const sorted = [...list].sort((left, right) => (left.planDate ?? '').localeCompare(right.planDate ?? ''));
    sorted.forEach((row, index) => {
      result.set(row.id, index + 1);
    });
  });
  return result;
}

/**
 * 取期次文案。
 *
 * @param index 期次序号（1 起）
 * @returns 期次文案；取不到时给「—」
 */
export function paymentPlanPeriodText(index: number | undefined): string {
  if (!index) return '—';
  return CRM_PAYMENT_PLAN_PERIOD_TEXTS[index - 1] ?? `第${index}期`;
}
