/**
 * 义务引擎 —— 把"签完就进抽屉"的合同变成签后持续被管理的对象
 *
 * 依赖：engine-utils
 * 被依赖：义务中心、详情履约分区、KPI 引擎
 * 约束：周期义务由父对象展开成带日期的子实例，父状态由子实例汇总；
 *       完成率只按"已到期"子实例算分母，未到期不计入，避免虚低。
 *       这是全网调研里顶级 CLM 与普通合同列表的第一分水岭。
 */

import { addMonths, diffDays, toISO } from './engine-utils';

export type ObligationTrigger = 'ONE_TIME' | 'RECURRING' | 'CONDITIONAL' | 'PERPETUAL';
export type ObligationStatus = 'pending' | 'in_progress' | 'done' | 'overdue' | 'waived';

export interface Obligation {
  id: string;
  contractId: string;
  title: string;
  type: string;
  trigger: ObligationTrigger;
  owner: string;
  backup: string;
  /** 来源条款，可回溯到合同正文，审计要求 */
  sourceClause: string;
  dueDate: string;
  status: ObligationStatus;
  /** 履约证据，完成必须留痕，无证据不计入按时完成 */
  evidence: string;
  escalationChain: string[];
  completedAt?: string;
  recurrence?: { everyMonths: number; count: number };
}

export interface ObligationOccurrence {
  id: string;
  parentId: string;
  seq: number;
  dueDate: string;
  status: ObligationStatus;
  evidence: string;
}

/** 周期展开：首期用父的 dueDate，后续按 everyMonths 递增，父状态落到每个子实例 */
export function expandOccurrences(parent: Obligation): ObligationOccurrence[] {
  if (parent.trigger !== 'RECURRING' || !parent.recurrence) {
    return [
      {
        id: `${parent.id}-1`,
        parentId: parent.id,
        seq: 1,
        dueDate: parent.dueDate,
        status: parent.status,
        evidence: parent.evidence
      }
    ];
  }
  const { everyMonths, count } = parent.recurrence;
  return Array.from({ length: count }, (_, i) => ({
    id: `${parent.id}-${i + 1}`,
    parentId: parent.id,
    seq: i + 1,
    dueDate: addMonths(parent.dueDate, i * everyMonths),
    status: parent.status,
    evidence: parent.evidence
  }));
}

/** 父状态由子实例汇总：全完成→done，任一逾期→overdue，进行中→in_progress */
export function rollupStatus(occurrences: ObligationOccurrence[], today = new Date()): ObligationStatus {
  if (!occurrences.length) return 'pending';
  const now = toISO(today);
  const finished = (s: ObligationStatus) => s === 'done' || s === 'waived';
  if (occurrences.every(o => finished(o.status))) return 'done';
  if (occurrences.some(o => o.status === 'overdue' || (!finished(o.status) && o.dueDate < now))) return 'overdue';
  if (occurrences.some(o => o.status === 'in_progress')) return 'in_progress';
  return 'pending';
}

export interface ObligationStats {
  /** 已到期子实例数（分母） */
  total: number;
  done: number;
  /** 按期完成且有证据 */
  onTime: number;
  overdue: number;
  /** 按时完成率 % */
  complianceRate: number;
}

export function computeObligationStats(occurrences: ObligationOccurrence[], today = new Date()): ObligationStats {
  const now = toISO(today);
  const due = occurrences.filter(o => o.dueDate <= now);
  const finished = (s: ObligationStatus) => s === 'done' || s === 'waived';
  const done = due.filter(o => o.status === 'done');
  const onTime = done.filter(o => Boolean(o.evidence));
  const overdue = due.filter(o => o.status === 'overdue' || (!finished(o.status) && o.dueDate < now));
  return {
    total: due.length,
    done: done.length,
    onTime: onTime.length,
    overdue: overdue.length,
    // 无到期义务时视为 100%，避免分母为 0 显示 NaN
    complianceRate: due.length ? Math.round((onTime.length / due.length) * 100) : 100
  };
}

/** 逾期升级：逾期越久，升级到越靠后的责任人；未逾期仍归负责人 */
export function escalationTarget(o: Obligation, today = new Date()): string {
  const now = toISO(today);
  const finished = o.status === 'done' || o.status === 'waived';
  if (!finished && o.status !== 'overdue' && o.dueDate >= now) return o.owner;
  if (!o.escalationChain.length) return o.owner;
  const overdueDays = Math.max(0, diffDays(o.dueDate, now));
  const step = Math.min(Math.floor(overdueDays / 7), o.escalationChain.length - 1);
  return o.escalationChain[step];
}
