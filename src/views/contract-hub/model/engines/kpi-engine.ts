/**
 * 专业 KPI 引擎 —— 对齐全网调研的 KPI 字典（速度/风险/价值/运营四类）
 *
 * 依赖：obligation-engine、playbook-engine、renewal-engine、metrics
 * 被依赖：洞察报表页、工作台
 * 约束：每个 KPI 都能下钻到来源合同，禁止无来源的百分比；
 *       口径集中在这里，洞察页不再各自算。
 *       cycle time 基准：<14 天标准合同；obligations 按时 ≥95%；
 *       deviation rate 与 renewals managed 为核心风险指标。
 */

import type { ContractVM } from '../types';
import { isCounted } from '../metrics';
import type { ObligationOccurrence } from './obligation-engine';
import { computeObligationStats } from './obligation-engine';
import type { ClauseDeviation } from './playbook-engine';
import { deviationRate } from './playbook-engine';
import type { RenewalProfile } from './renewal-engine';
import { renewalDecision } from './renewal-engine';

export interface ProfessionalKpis {
  /** 平均签约周期（天）：签署日 - 创建日 */
  cycleTimeDays: number;
  /** 平均金额（万元） */
  avgAmountWan: number;
  /** 义务按时完成率 % */
  obligationOnTimeRate: number;
  /** 条款偏差率 % */
  deviationPercent: number;
  /** 续签在窗口内处置率 % */
  renewalManagedRate: number;
  /** 价值流失：逾期金额（元），可下钻 */
  overdueAmount: number;
}

interface KpiInput {
  contracts: ContractVM[];
  obligations: ObligationOccurrence[];
  deviations: ClauseDeviation[];
  renewals: RenewalProfile[];
  today?: Date;
}

/** 签约周期：仅统计已签署（有 signDate）且计入分母的合同 */
function avgCycleTime(contracts: ContractVM[]): number {
  const durations = contracts
    .filter(isCounted)
    .filter(c => Boolean(c.signDate) && Boolean(c.createdAt))
    .map(c => {
      const diff = new Date(`${c.signDate}T00:00:00`).getTime() - new Date(`${c.createdAt}T00:00:00`).getTime();
      return Math.max(0, diff / 86400000);
    });
  if (!durations.length) return 0;
  return Math.round(durations.reduce((s, d) => s + d, 0) / durations.length);
}

export function computeProfessionalKpis(input: KpiInput): ProfessionalKpis {
  const { contracts, obligations, deviations, renewals } = input;
  const today = input.today ?? new Date();
  const counted = contracts.filter(isCounted);
  const obligationStats = computeObligationStats(obligations, today);

  const inWindow = renewals.filter(p => {
    const d = renewalDecision(p, today).window;
    return d === 'CRITICAL' || d === 'ACTION' || d === 'PLANNING';
  });
  const managed = inWindow.filter(p => p.owner && p.owner.trim().length > 0);
  const renewalManagedRate = inWindow.length ? Math.round((managed.length / inWindow.length) * 100) : 100;

  const overdueAmount = counted.filter(c => c.marks.includes('overdue')).reduce((sum, c) => sum + c.amount, 0);

  return {
    cycleTimeDays: avgCycleTime(contracts),
    avgAmountWan: counted.length ? Math.round(counted.reduce((s, c) => s + c.amount, 0) / counted.length / 10000) : 0,
    obligationOnTimeRate: obligationStats.complianceRate,
    deviationPercent: deviationRate(deviations),
    renewalManagedRate,
    overdueAmount
  };
}
