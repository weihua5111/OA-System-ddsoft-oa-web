// 20261115-chenweihua：合同续订/终止（TC-CORE-26/27）。续订链 parentId 关联；两次固定期限后合规提示（不阻断）。
// 依赖：demo/store、core/perms、types/api/hr/core。被依赖：core/contract.vue。
// 约束：R31——写函数顶部独立复核 hrCan，越权抛错零写入（页面捕获提示，按钮可见性不构成授权）；
// R16/R27/R33——签订/创建时刻取 localTimestamp 本地时钟（toISOString 是 UTC，与本地差时区偏移）。
// 演示态内存原子写（hr-effects 同口径）；后台态由页面经 backendWrite 路由，本层不发请求。
import type { HrContract } from '@/types/api/hr/core';
import { HR_PERMS, hrCan } from '../core/perms';
import { hdb, localTimestamp, logChange, nextId } from './store';

export function shouldOpenEnded(signTimes: number): boolean {
  return signTimes >= 2;
}

// 20261115-chenweihua：仅在役合同（含预警/已到期）可续订/终止；renewed/terminated 是历史态，
// 再写会产生分叉续订链或重复留痕，状态门先于一切写入。
const LIVE_STATUSES: HrContract['contractStatus'][] = ['active', 'expiring', 'expired'];

function assertCanEdit(): void {
  if (!hrCan(HR_PERMS.CONTRACT_EDIT)) throw new Error('无合同编辑权限');
}

// 20261115-chenweihua：纯构建器供续订内存写与后台态路由 payload 复用，避免两处口径漂移。
// 附件逐项克隆——spread 会共享原合同附件数组引用，新合同增删附件将污染原件；
// 创建/审批时刻落在续订当日而非沿用原合同 400 天前的快照（新单据是新事实）。
export function buildRenewal(old: HrContract, newEnd: string): HrContract {
  const today = localTimestamp().slice(0, 10);
  return {
    ...old,
    id: nextId('C'),
    parentId: old.id,
    signTimes: old.signTimes + 1,
    signDate: today,
    startDate: old.endDate,
    endDate: newEnd,
    contractStatus: 'active',
    status: 'effected',
    processInstanceId: '',
    createBy: 'HR',
    createTime: today,
    approvedBy: 'HR',
    approvedTime: today,
    approvalComment: '',
    attachments: old.attachments.map(a => ({ ...a }))
  };
}

export function renewContract(old: HrContract, newEnd: string): HrContract {
  assertCanEdit();
  if (!LIVE_STATUSES.includes(old.contractStatus)) throw new Error('当前合同状态不允许续订');
  // YYYY-MM-DD 字典序即日期序；新到期日必须延展原合同，否则续订失去意义。
  if (!newEnd || newEnd <= old.endDate) throw new Error('新到期日须晚于原合同到期日');
  const next = buildRenewal(old, newEnd);
  // before 取实际前态（expiring/expired 亦可续订），硬编码 active 会使预警件续订留痕失真。
  const before = old.contractStatus;
  old.contractStatus = 'renewed';
  hdb.contracts.push(next);
  logChange({
    entity: 'contract',
    entityId: old.id,
    entityName: old.userId,
    field: 'contractStatus',
    before,
    after: 'renewed',
    sourceDoc: next.id
  });
  return next;
}

export function terminateContract(c: HrContract, reason: string): void {
  assertCanEdit();
  if (!LIVE_STATUSES.includes(c.contractStatus)) throw new Error('当前合同状态不允许终止');
  const trimmed = reason.trim();
  if (!trimmed) throw new Error('请填写终止原因');
  const before = c.contractStatus;
  c.contractStatus = 'terminated';
  logChange({
    entity: 'contract',
    entityId: c.id,
    entityName: c.userId,
    field: 'contractStatus',
    before,
    after: 'terminated',
    sourceDoc: trimmed
  });
}
