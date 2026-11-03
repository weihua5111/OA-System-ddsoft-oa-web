/**
 * 审批族的状态文案
 *
 * 20261029-chenweihua：
 * 后端只有五个状态（approving / approved / rejected / revoked / returned），
 * 但原型在两处用了**不同的说法**：
 * 申请单页签写「待审批 / 已通过 / 被否决 / 被驳回 / 已撤销」，
 * 审批列表页写「等待审批 / 审批通过 / 审批否决 / 驳回审批」。
 * 两套说法都是原型原文，各留一份，不要互相替换。
 */
import type { CrmApprovalStatus } from '@/types/api/crms';

/** 申请单页签上的状态文案 */
export const CRM_APPLY_STATUS_LABEL: Record<CrmApprovalStatus, string> = {
  approving: '待审批',
  approved: '已通过',
  rejected: '被否决',
  returned: '被驳回',
  revoked: '已撤销'
};

/** 审批列表页上的状态文案 */
export const CRM_APPROVAL_LIST_STATUS_LABEL: Record<CrmApprovalStatus, string> = {
  approving: '等待审批',
  approved: '审批通过',
  rejected: '审批否决',
  returned: '驳回审批',
  revoked: '已撤销'
};

/** 状态标签的配色 */
export const CRM_APPROVAL_STATUS_TAG_TYPE: Record<CrmApprovalStatus, 'default' | 'success' | 'warning' | 'error'> = {
  approving: 'warning',
  approved: 'success',
  rejected: 'error',
  returned: 'error',
  revoked: 'default'
};
