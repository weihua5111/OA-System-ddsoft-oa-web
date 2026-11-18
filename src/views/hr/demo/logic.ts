// 20261115-chenweihua：人事 P0 纯函数规则层。后端领域层将实现同口径规则（双端一致），
// 此处收敛为无副作用函数便于无库单测（需求 §8 可测试性）。
// 依赖：types/api/hr/core。被依赖：hr 各页、demo/store。
import type { HrCertificate, HrContract, HrDocStatus, HrEmployee, HrHeadcount, HrReminder } from '@/types/api/hr/core';

const TRANSITIONS: Record<string, Partial<Record<string, HrDocStatus>>> = {
  draft: { submit: 'pending', cancel: 'cancelled' },
  pending: { approve: 'approved', reject: 'rejected', cancel: 'cancelled' },
  approved: { effect: 'effected', cancel: 'cancelled' },
  rejected: { resubmit: 'draft', cancel: 'cancelled' },
  cancelled: {},
  effected: {}
};
export function docTransition(
  status: HrDocStatus,
  action: 'submit' | 'approve' | 'reject' | 'effect' | 'cancel' | 'resubmit'
): HrDocStatus {
  const next = TRANSITIONS[status]?.[action];
  if (!next) throw new Error(`单据状态 ${status} 不允许操作 ${action}`);
  return next;
}

export function nextEmployeeNo(year: number, existing: string[]): string {
  const prefix = String(year);
  let max = 0;
  existing.forEach(no => {
    if (no.startsWith(prefix) && no.length === 8) {
      const n = Number(no.slice(4));
      if (n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

function dayDiff(a: string, b: string): number {
  return Math.round((new Date(a).getTime() - new Date(b).getTime()) / 86400000);
}
export function contractAlertState(endDate: string, now: string, aheadDays = 30): 'expired' | 'expiring' | 'normal' {
  const diff = dayDiff(endDate, now);
  if (diff < 0) return 'expired';
  if (diff <= aheadDays) return 'expiring';
  return 'normal';
}

export function headcountCheck(
  count: number,
  onboard: number,
  adding: number
): { ok: boolean; over: number; reasonRequired: boolean } {
  if (count <= 0) return { ok: true, over: 0, reasonRequired: false };
  const over = onboard + adding - count;
  return { ok: true, over: Math.max(0, over), reasonRequired: over > 0 };
}

export function headcountUsage(
  headcounts: HrHeadcount[],
  employees: HrEmployee[],
  key: { deptId: string; postId: string }
): { count: number; onboard: number } {
  const hc = headcounts.find(h => h.deptId === key.deptId && h.postId === key.postId);
  const onboard = employees.filter(
    e =>
      e.deptId === key.deptId && e.postId === key.postId && (e.empStatus === 'regular' || e.empStatus === 'probation')
  ).length;
  return { count: hc?.count ?? 0, onboard };
}

export function addMonths(date: string, months: number): string {
  // 20261115-chenweihua：全链路 UTC 口径——YYYY-MM-DD 按 UTC 午夜解析，若用本地 getter/setter，
  // 负偏移时区下会跨日（1-31 变 1-30）导致月末进位误判，与 seed.ts workStart9y11m 同一根因。
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  // 月末进位：目标月天数不足时取目标月最后一天（1-31 +1月 → 2-28/29）
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

export function maskIdCard(v: string): string {
  if (!v) return '';
  return v.slice(0, 3) + '*'.repeat(Math.max(0, v.length - 7)) + v.slice(-4);
}
export function maskPhone(v: string): string {
  if (!v) return '';
  return `${v.slice(0, 3)}****${v.slice(-4)}`;
}
export function maskBankCard(v: string): string {
  if (!v) return '';
  return '*'.repeat(Math.max(0, v.length - 4)) + v.slice(-4);
}
// 20261115-chenweihua：R49——金额掩码用固定串「****」而非按位打星：保留位数/量级仍可被
// 无 SALARY_VIEW 者推断薪资区间。写入侧留痕与展示侧共用此口径，空值保持空串不伪装成有值。
export function maskSalary(v: number | string): string {
  const s = String(v ?? '');
  return s === '' ? '' : '****';
}

// 20261115-chenweihua：黑名单命中按手机号精确比对（TC-CORE-30）。泛型约束 { phone } 而非裸结构类型：
// 调用方传 HrBlacklist[] 须原样拿回 HrBlacklist（消费 name/reason 做命中提示），擦成 { phone } 会丢字段。
export function blacklistHit<T extends { phone: string }>(phone: string, list: T[]): T | undefined {
  return list.find(b => b.phone === phone);
}

// 20261117-chenweihua：B4-T2——reminder handled 合并键。后台台账主键是雪花 Long，现算预警 id
// 是确定性键（contract-${id}/certificate-${id}，R18），两域按 id 不命中致后台态 handled 事实丢失；
// 合并改按 kind+userId+dueDate 业务键（同人同 kind 同到期日语义唯一；R18 多合同同日到期碰撞
// 由本键口径承接——标记一条即视为该人该日该类预警已处理，简报裁决）。
export function reminderMergeKey(r: Pick<HrReminder, 'kind' | 'userId' | 'dueDate'>): string {
  return `${r.kind}|${r.userId}|${r.dueDate}`;
}
// 现算投影 + 台账 handled 事实合并：返回新数组不改入参；台账未处理行不置位。
export function mergeHandledReminders(fresh: HrReminder[], ledger: HrReminder[]): HrReminder[] {
  const handled = new Set(ledger.filter(r => r.handled).map(reminderMergeKey));
  return fresh.map(r => ({ ...r, handled: handled.has(reminderMergeKey(r)) }));
}

export interface ReminderArgs {
  employees: HrEmployee[];
  contracts: HrContract[];
  certificates: HrCertificate[];
  now: string;
  // 20261115-chenweihua：T14 承接（FR-CORE-23/27）——合同/证照预警窗口可配置。
  // 仅追加可选字段，缺省 30 与 contractAlertState 默认值一致，既有调用方行为不变；
  // 员工侧（生日/周年/转正 15 天）窗口是需求定值，不受此配置影响。
  aheadDays?: number;
}
export function buildReminders(args: ReminderArgs): HrReminder[] {
  const { employees, contracts, certificates, now, aheadDays = 30 } = args;
  const out: HrReminder[] = [];
  const md = now.slice(5);
  const year = Number(now.slice(0, 4));
  // 20261115-chenweihua：提醒字段收进单对象入参，遵守 max-params≤3（规范 §1.2）。
  // R18：合同/证照提醒 id 纳入源单据 id（contract-${c.id} / certificate-${ct.id}）——
  // 同一员工可有多份合同/证照同日到期，`${kind}-${userId}-${dueDate}` 会碰撞，
  // 以 id 为 key 的渲染/已处理标记会互相覆盖；员工侧（birthday/anniversary/regular）
  // 每人每 kind 每日至多一条，无碰撞，维持原公式。
  const push = (r: {
    id?: string;
    kind: HrReminder['kind'];
    userId: string;
    userName: string;
    dueDate: string;
    text: string;
  }) => {
    out.push({ ...r, id: r.id ?? `${r.kind}-${r.userId}-${r.dueDate}`, handled: false });
  };
  employees.forEach(e => {
    if (e.empStatus === 'left' || e.empStatus === 'retired') return;
    if (e.birthday && e.birthday.slice(5) === md) {
      push({ kind: 'birthday', userId: e.id, userName: e.name, dueDate: now, text: `${e.name} 今日生日` });
    }
    if (e.entryDate && e.entryDate.slice(5) === md && e.entryDate.slice(0, 4) !== String(year)) {
      push({
        kind: 'anniversary',
        userId: e.id,
        userName: e.name,
        dueDate: now,
        text: `${e.name} 入职 ${year - Number(e.entryDate.slice(0, 4))} 周年`
      });
    }
    if (e.empStatus === 'probation' && e.entryDate) {
      const due = addMonths(e.entryDate, e.probationMonths || 3);
      const diff = dayDiff(due, now);
      if (diff >= 0 && diff <= 15) {
        push({ kind: 'regular', userId: e.id, userName: e.name, dueDate: due, text: `${e.name} 转正到期（${due}）` });
      }
    }
  });
  contracts.forEach(c => {
    if (c.contractStatus !== 'active' && c.contractStatus !== 'expiring') return;
    if (contractAlertState(c.endDate, now, aheadDays) === 'expiring') {
      const e = employees.find(x => x.id === c.userId);
      push({
        id: `contract-${c.id}`,
        kind: 'contract',
        userId: c.userId,
        userName: e?.name ?? '',
        dueDate: c.endDate,
        text: `${e?.name ?? c.userId} 合同 ${c.endDate} 到期`
      });
    }
  });
  certificates.forEach(ct => {
    if (!ct.expireDate) return;
    if (contractAlertState(ct.expireDate, now, aheadDays) === 'expiring') {
      const e = employees.find(x => x.id === ct.userId);
      push({
        id: `certificate-${ct.id}`,
        kind: 'certificate',
        userId: ct.userId,
        userName: e?.name ?? '',
        dueDate: ct.expireDate,
        text: `${e?.name ?? ct.userId} 证照「${ct.type}」${ct.expireDate} 到期`
      });
    }
  });
  return out;
}
