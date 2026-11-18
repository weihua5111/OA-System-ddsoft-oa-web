// 20261115-chenweihua：单据状态操作统一入口。审批只预留（决策 D5）：approve/reject 在演示态为模拟，
// 后台态为 HR 直接确认（权限由页面控制）；将来 Flowable 回调替换此入口（需求 §9.2）。
// 20261117-chenweihua：B4-T2——后台态改接专用动作端点：核心四单据（onboarding/regularization/
// transfer/offboarding）走 POST /hr/{res}/{id}/action；假勤 attRequest 走六专用端点
// （submit 含冻结/reject、cancel 含解冻/effect 五类联动，后端单事务），并回填从属集合；
// 无专用端点的资源（奖惩等）保留通用 update 路由。失败不本地改状态不本地留痕，
// 后端 msg 由全局请求层原样弹出（不静默回退演示态本地写）。
import { hrAttAction, hrDocAction } from '@/service/api/hr-actions';
import type { HrDocBase } from '@/types/api/hr/core';
import { docTransition } from './logic';
import { backendWrite, reloadDataset, resourceOf } from './source';
import { demoMode } from './mode';
import { localTimestamp, logChange, pushToast } from './store';

// 核心四单据有 /action 专用端点（B0 DocActionService）；attRequest 是六独立端点（B1）。
const DOC_ACTION_RESOURCES = new Set(['onboarding', 'regularization', 'transfer', 'offboarding']);
// 假勤动作后端单事务联动余额/流水/日汇总/打卡并写留痕，回填从属集合含 changeLog 台账
// （R1 Minor-2：与 effect 路径对齐，前端不双写派生数据）。
const ATT_RELOAD_RESOURCES = [
  'attRequest',
  'leaveBalance',
  'leaveBalanceLog',
  'attendanceDaily',
  'punchRecord',
  'changeLog'
];
const ACTION_TEXT = {
  submit: '提交送审',
  approve: '审批通过',
  reject: '驳回',
  cancel: '撤销',
  resubmit: '退回草稿'
} as const;

export async function applyDocAction(
  rows: any[],
  doc: HrDocBase,
  action: 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit'
): Promise<boolean> {
  const next = docTransition(doc.status, action); // 非法迁移先抛错，不改任何状态
  const comment = doc.approvalComment ?? '';
  if (!demoMode.value) {
    const res = resourceOf(rows);
    if (res && DOC_ACTION_RESOURCES.has(res)) {
      try {
        await hrDocAction(res, doc.id, { action, comment });
        await reloadDataset(res);
        pushToast('success', `单据已${ACTION_TEXT[action]}`);
      } catch {
        // 失败提示由全局请求层原样弹出后端 msg；不本地改状态不本地留痕
      }
      return true;
    }
    if (res === 'attRequest') {
      try {
        await hrAttAction(doc.id, action, comment);
        await Promise.all(ATT_RELOAD_RESOURCES.map(r => reloadDataset(r)));
        pushToast('success', `单据已${ACTION_TEXT[action]}`);
      } catch {
        // 同上：后端 msg 全局弹出，零本地写
      }
      return true;
    }
    // 无专用端点的资源（奖惩等）：通用 update 路由（backendWrite 自身回填与提示）
    if (await backendWrite(rows, 'update', { ...doc, status: next, approvalComment: comment })) return true;
  }
  const before = doc.status;
  doc.status = next;
  if (action === 'approve' || action === 'reject') {
    doc.approvedBy = 'HR';
    // R16/R27：审批时间与台账同一本地时钟口径（toISOString 是 UTC，与本地差时区偏移）。
    doc.approvedTime = localTimestamp();
    doc.approvalComment = comment;
  }
  logChange({
    entity: 'doc',
    entityId: doc.id,
    entityName: doc.id,
    field: 'status',
    before,
    after: next,
    sourceDoc: comment
  });
  pushToast('success', `单据已${ACTION_TEXT[action]}`);
  return true;
}
