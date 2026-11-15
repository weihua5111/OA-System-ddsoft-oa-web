// 20261115-chenweihua：单据状态操作统一入口。审批只预留（决策 D5）：approve/reject 在演示态为模拟，
// 后台态为 HR 直接确认（权限由页面控制）；将来 Flowable 回调替换此入口（需求 §9.2）。
import type { HrDocBase } from '@/types/api/hr/core';
import { docTransition } from './logic';
import { backendWrite } from './source';
import { localTimestamp, logChange, pushToast } from './store';

export async function applyDocAction(
  rows: any[],
  doc: HrDocBase,
  action: 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit'
): Promise<boolean> {
  const next = docTransition(doc.status, action); // 非法迁移先抛错，不改任何状态
  const comment = doc.approvalComment ?? '';
  if (await backendWrite(rows, 'update', { ...doc, status: next, approvalComment: comment })) return true;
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
  pushToast(
    'success',
    `单据已${{ submit: '提交送审', approve: '审批通过', reject: '驳回', cancel: '撤销', resubmit: '退回草稿' }[action]}`
  );
  return true;
}
