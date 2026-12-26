/**
 * 条款策略引擎（playbook）—— 识别"偏离标准立场"的条款并驱动审批与风险
 *
 * 依赖：engine-utils（文本归一化）
 * 被依赖：审批权责引擎、条款策略库页、详情变更分区
 * 约束：三级立场 STANDARD / NEGOTIABLE / LEGAL_REVIEW，每条带 fallback 位；
 *       偏差 = 实际条款与标准立场和 fallback 均不一致，需法务复核。
 *       SAP Ariba 五条款类型与 Icertis NegotiateAI 的共同做法：偏差要能被标出并路由。
 */

import { normalize } from './engine-utils';

export type ClauseTier = 'STANDARD' | 'NEGOTIABLE' | 'LEGAL_REVIEW';

export interface PlaybookClause {
  id: string;
  title: string;
  category: string;
  tier: ClauseTier;
  /** 标准立场文本 */
  standardText: string;
  /** 可接受的退让位（fallback），落在标准与 fallback 内都不算偏差 */
  fallback: string;
  guidance: string;
}

export interface ClauseDeviation {
  contractId: string;
  clauseId: string;
  title: string;
  tier: ClauseTier;
  isDeviation: boolean;
  reason: string;
  matchedFallback: string;
}

/** 判定实际条款是否落在标准立场或 fallback 之内 */
export function detectDeviation(clause: PlaybookClause, actualText: string, contractId: string): ClauseDeviation {
  const actual = normalize(actualText);
  const standard = normalize(clause.standardText);
  const fallback = normalize(clause.fallback);
  const isStandard = Boolean(actual) && actual === standard;
  const isFallback = Boolean(actual) && actual === fallback;
  const isDeviation = Boolean(actual) && !isStandard && !isFallback;
  let reason = '符合标准立场';
  if (isDeviation) reason = '与标准立场及 fallback 均不一致，需法务复核';
  else if (isFallback) reason = '采用 fallback 退让位，需备案';
  return {
    contractId,
    clauseId: clause.id,
    title: clause.title,
    tier: clause.tier,
    isDeviation,
    reason,
    matchedFallback: isFallback ? clause.fallback : ''
  };
}

/** 偏差率：至少一条偏差的合同占比（KPI 字典里的核心风险指标） */
export function deviationRate(deviations: ClauseDeviation[]): number {
  const contractIds = new Set(deviations.map(d => d.contractId));
  if (!contractIds.size) return 0;
  const deviating = new Set(deviations.filter(d => d.isDeviation).map(d => d.contractId));
  return Math.round((deviating.size / contractIds.size) * 100);
}

/** 最常偏离的条款 TOP N，用于治理页"top three deviating clauses" */
export function topDeviatingClauses(deviations: ClauseDeviation[], limit = 3): { title: string; count: number }[] {
  const counts = new Map<string, number>();
  deviations.filter(d => d.isDeviation).forEach(d => counts.set(d.title, (counts.get(d.title) ?? 0) + 1));
  return [...counts.entries()]
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
