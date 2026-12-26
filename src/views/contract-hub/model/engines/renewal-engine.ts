/**
 * 续签引擎 —— 按"最晚决策日"预警，而不是按到期日
 *
 * 依赖：engine-utils
 * 被依赖：续签管道、工作台预警、KPI 引擎
 * 约束：action-required-by = 到期日 - 通知期，作为一等字段产出。
 *       全网调研反复强调：只盯到期日才报警的失败模式——发现时已过通知窗口，来不及终止。
 *       actionRequiredBy 必须可下钻到到期日与通知期两个来源字段。
 */

import { addDays, diffDays, toISO } from './engine-utils';

export type RenewalType = 'MANUAL' | 'AUTO' | 'EVERGREEN' | 'NONE';
export type RenewalWindow = 'EXPIRED' | 'CRITICAL' | 'ACTION' | 'PLANNING' | 'NORMAL' | 'NONE';

export interface RenewalProfile {
  contractId: string;
  contractNo: string;
  name: string;
  endDate: string;
  /** 提前通知天数，来自合同正文，可溯源 */
  noticeDays: number;
  renewalType: RenewalType;
  renewalTermMonths: number;
  owner: string;
  amount: number;
}

export interface RenewalDecision {
  /** 最晚决策日 = 到期日 - 通知期 */
  actionRequiredBy: string;
  window: RenewalWindow;
  /** 距最晚决策日天数，负数表示已过期 */
  daysToAction: number;
  recommended: 'renew' | 'renegotiate' | 'exit' | 'monitor';
}

/** 最晚决策日：减通知期，而不是简单的到期前 N 天提醒 */
export function computeActionRequiredBy(endDate: string, noticeDays: number): string {
  return addDays(endDate, -noticeDays);
}

function recommend(type: RenewalType, window: RenewalWindow): RenewalDecision['recommended'] {
  if (type === 'NONE') return 'monitor';
  if (window === 'EXPIRED') return 'exit';
  if (type === 'AUTO' || type === 'EVERGREEN') return 'renegotiate';
  if (window === 'CRITICAL' || window === 'ACTION') return 'renew';
  return 'monitor';
}

export function renewalDecision(p: RenewalProfile, today = new Date()): RenewalDecision {
  const actionRequiredBy = computeActionRequiredBy(p.endDate, p.noticeDays);
  // diffDays(a,b)=b-a，这里要"距最晚决策日还有几天"= actionRequiredBy - today
  const daysToAction = diffDays(toISO(today), actionRequiredBy);
  let window: RenewalWindow;
  if (p.renewalType === 'NONE') window = 'NONE';
  else if (daysToAction < 0) window = 'EXPIRED';
  else if (daysToAction <= 30) window = 'CRITICAL';
  else if (daysToAction <= 60) window = 'ACTION';
  else if (daysToAction <= 90) window = 'PLANNING';
  else window = 'NORMAL';
  return { actionRequiredBy, window, daysToAction, recommended: recommend(p.renewalType, window) };
}

export interface RenewalPipelineItem extends RenewalProfile {
  decision: RenewalDecision;
}

/** 续签管道：只保留需要动作的，按距最晚决策日升序（越紧急越靠前） */
export function renewalPipeline(profiles: RenewalProfile[], today = new Date()): RenewalPipelineItem[] {
  return profiles
    .map(p => ({ ...p, decision: renewalDecision(p, today) }))
    .filter(item => item.decision.window !== 'NONE' && item.decision.window !== 'NORMAL')
    .sort((a, b) => a.decision.daysToAction - b.decision.daysToAction);
}
