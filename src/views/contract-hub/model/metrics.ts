/**
 * 口径定义（先定义口径再画图）
 *
 * 依赖：types（ContractVM / WorkbenchStats）
 * 被依赖：演示数据适配层、工作台、洞察报表
 * 约束：所有统计从同一份合同列表算出，禁止两处各写一套；分母排除 DRAFT/VOID。
 */

import type { ContractMark, ContractStatus, ContractVM, RiskAlert, WorkbenchStats } from './types';
import { STATUS_META, canTransition } from './status-machine';

/** 统计分母：排除草稿与作废 */
export function isCounted(c: ContractVM): boolean {
  return STATUS_META[c.status]?.counted ?? false;
}

/** 是否逾期：截止日 < 今天且未进入终态 */
export function isOverdue(c: ContractVM, today = new Date()): boolean {
  if (!isCounted(c)) return false;
  if (!c.endDate) return false;
  const end = new Date(`${c.endDate}T00:00:00`);
  const done: ContractStatus[] = ['COMPLETED', 'ARCHIVED', 'TERMINATED'];
  return end.getTime() < today.getTime() && !done.includes(c.status);
}

/** 是否临期（未来 N 天内到期，且未终态） */
export function isExpiring(c: ContractVM, days = 30, today = new Date()): boolean {
  if (!isCounted(c)) return false;
  if (!c.endDate) return false;
  const end = new Date(`${c.endDate}T00:00:00`).getTime();
  const now = today.getTime();
  const done: ContractStatus[] = ['COMPLETED', 'ARCHIVED', 'TERMINATED'];
  return end >= now && end <= now + days * 86400000 && !done.includes(c.status);
}

/** 金额格式化（万元 / 亿元，副指标可核对） */
export function formatAmount(amount: number): { value: string; unit: string } {
  if (amount >= 100000000) return { value: (amount / 100000000).toFixed(2), unit: '亿' };
  if (amount >= 10000) return { value: (amount / 10000).toFixed(1), unit: '万' };
  return { value: String(amount), unit: '元' };
}

/** 由合同列表算出工作台指标（唯一口径实现） */
export function computeWorkbenchStats(list: ContractVM[], now = new Date()): WorkbenchStats {
  const y = now.getFullYear();
  const m = now.getMonth();
  const counted = list.filter(isCounted);
  const total = counted.length;
  const amount = counted.reduce((s, c) => s + c.amount, 0);
  const monthAmount = counted
    .filter(c => {
      const d = new Date(`${c.signDate}T00:00:00`);
      return d.getFullYear() === y && d.getMonth() === m;
    })
    .reduce((s, c) => s + c.amount, 0);
  return {
    total,
    executing: counted.filter(c => c.status === 'EXECUTING').length,
    draft: list.filter(c => c.status === 'DRAFT').length,
    pendingApproval: list.filter(c => c.status === 'PENDING_APPROVAL' || c.status === 'APPROVING').length,
    expiring30: counted.filter(c => isExpiring(c, 30, now)).length,
    overdue: counted.filter(c => isOverdue(c, now)).length,
    riskCount: counted.filter(c => c.marks.includes('risky')).length,
    monthAmount,
    yearAmount: counted
      .filter(c => new Date(`${c.signDate}T00:00:00`).getFullYear() === y)
      .reduce((s, c) => s + c.amount, 0),
    avgAmount: total > 0 ? Math.round(amount / total) : 0
  };
}

/** 近 N 月签约金额趋势：终点值等于区间总额口径 */
export function computeAmountTrend(
  list: ContractVM[],
  months = 12,
  now = new Date()
): { label: string; value: number }[] {
  const points: { label: string; value: number }[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const sum = list
      .filter(isCounted)
      .filter(c => {
        const sd = new Date(`${c.signDate}T00:00:00`);
        return sd.getFullYear() === d.getFullYear() && sd.getMonth() === d.getMonth();
      })
      .reduce((s, c) => s + c.amount, 0);
    points.push({ label: `${d.getMonth() + 1}月`, value: Math.round(sum / 10000) });
  }
  return points;
}

/** 状态分布（分面计数） */
export function computeStatusFacet(list: ContractVM[]): { key: string; label: string; count: number }[] {
  const map = new Map<string, number>();
  list.forEach(c => map.set(c.status, (map.get(c.status) ?? 0) + 1));
  return [...map.entries()]
    .map(([key, count]) => ({ key, label: STATUS_META[key as ContractStatus]?.label ?? key, count }))
    .sort((a, b) => b.count - a.count);
}

/** 风险汇总：逾期由日期算出，其余读标记；口径集中在这里，工作台与洞察页共用 */
export function computeRiskAlerts(list: ContractVM[], now = new Date()): RiskAlert[] {
  const counted = list.filter(isCounted);
  const marks: { key: ContractMark; label: string; severity: RiskAlert['severity'] }[] = [
    { key: 'overdue', label: '履约逾期', severity: 'danger' },
    { key: 'risky', label: '高风险合同', severity: 'danger' },
    { key: 'disputed', label: '存在纠纷', severity: 'warning' },
    { key: 'changed', label: '发生变更', severity: 'info' },
    { key: 'blocked', label: '履行受阻', severity: 'warning' }
  ];
  const denom = counted.length || 1;
  return marks
    .map((m, i) => {
      const count =
        m.key === 'overdue'
          ? counted.filter(c => isOverdue(c, now)).length
          : counted.filter(c => c.marks.includes(m.key)).length;
      return {
        id: `risk-${i}`,
        label: m.label,
        count,
        percent: Math.round((count / denom) * 100),
        severity: m.severity
      };
    })
    .filter(r => r.count > 0);
}

/** 校验状态流转（供 UI 主按钮与后端回调共用同一口径） */
export function validateTransition(from: ContractStatus, to: ContractStatus): string | null {
  if (from === to) return '合同已处于该状态';
  if (!canTransition(from, to)) return `不允许从「${STATUS_META[from]?.label}」流转到「${STATUS_META[to]?.label}」`;
  return null;
}
