/**
 * 申请单详情的三个区块（基本信息 / 申请动态 / 审批信息）
 *
 * 20261103-chenweihua（BP-03）：
 * 原型里五类申请单各有两张详情页（待审批 / 已通过），十张详情页版式**完全相同** ——
 * 标题随状态变，「基本信息」区随申请类型变，「申请动态」「审批信息」两块谁都一样。
 * 所以取值逻辑抽成这一份纯函数：弹窗版式与独立详情页共用，
 * 改一处字段不会出现「弹窗里有、独立页里没有」。
 *
 * <p><b>缺值显示「—」</b>：历史单据的 form_data 多半是空的，
 * 拿默认值假装有值会让人以为当初填过 —— 缺就是缺。
 */
import { formatCrmAmount, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { getApplyKindMeta } from '@/views/crms/components/approval-fields';
import type { CrmApproval } from '@/types/api/crms';
import type { CrmApplyKind, CrmApplyValueFormat } from '@/views/crms/components/approval-fields';

/** 详情区块里的一行 */
export interface ApplyDetailRow {
  key: string;
  label: string;
  value: string;
}

/** 申请动态时间轴的一条 */
export interface ApplyTimelineRow {
  title: string;
  content: string;
  time: string;
}

/** 取字段值：附件取第一个文件名，日期/金额/天数各有口径，缺值一律「—」 */
function pickValue(
  field: { key: string; format: CrmApplyValueFormat },
  formData: Record<string, unknown>,
  approval: CrmApproval
): string {
  const raw = formData[field.key];
  if (field.format === 'file') {
    if (Array.isArray(raw) && raw.length) return String(raw[0]);
    return '—';
  }
  if (field.format === 'datetime') {
    // 20261103-chenweihua（BP-03）：日期区间在 form_data 里是一对值，
    // 展示成「起 ~ 止」而不是把数组丢给日期格式化（那样只会得到空串）。
    if (Array.isArray(raw) && raw.length === 2) {
      const [start, end] = raw.map(item => formatCrmDateTime(String(item)));
      return `${start || '—'} ~ ${end || '—'}`;
    }
    return formatCrmDateTime(typeof raw === 'string' ? raw : null);
  }
  if (field.format === 'money') {
    return typeof raw === 'number' ? `¥${formatCrmAmount(raw)}` : '—';
  }
  if (field.format === 'days') {
    if (typeof raw === 'number') return `${raw}天`;
    return '—';
  }
  if (typeof raw === 'string' && raw) return raw;
  if (typeof raw === 'number') return String(raw);
  // 20261103-chenweihua：关联业务不在表单里填名字，落在审批单的 biz_name 上。
  if (field.key === 'relatedBizName') return formatCrmText(approval.bizName);
  return '—';
}

/** 「基本信息」区：字段表随申请类型变 */
export function buildApplyBaseInfo(approval: CrmApproval | null, kind: CrmApplyKind): ApplyDetailRow[] {
  if (!approval) return [];
  const formData = approval.formData ?? {};
  return getApplyKindMeta(kind).detailFields.map(field => ({
    key: field.key,
    label: field.label,
    value: pickValue(field, formData, approval)
  }));
}

/** 「审批信息」区：提交人员 / 审批状态 / 审批人员 / 通知他人 / 提交时间 / 审批时间 */
export function buildApplyAuditInfo(approval: CrmApproval | null): ApplyDetailRow[] {
  if (!approval) return [];
  const formData = approval.formData ?? {};
  const notify = formData.notifyUsers;
  const notifyText = Array.isArray(notify) && notify.length ? notify.map(item => String(item)).join('、') : '—';
  return [
    { key: 'applicantName', label: '提交人员：', value: formatCrmText(approval.applicantName) },
    { key: 'status', label: '审批状态：', value: approval.status },
    { key: 'approverName', label: '审批人员 ：', value: formatCrmText(approval.currentApproverName) },
    { key: 'notifyUsers', label: '通知他人：', value: notifyText },
    { key: 'applyTime', label: '提交时间：', value: formatCrmDateTime(approval.applyTime) },
    { key: 'approveTime', label: '审批时间：', value: formatCrmDateTime(approval.approveTime) }
  ];
}

/** 「申请动态」区：原型是一条「已提交审批，等待审批（审批人）」的时间轴 */
export function buildApplyTimeline(approval: CrmApproval | null): ApplyTimelineRow[] {
  if (!approval) return [];
  const approver = approval.currentApproverName;
  return [
    {
      title: approver ? `已提交审批，等待审批（${approver}）` : '已提交审批',
      content: formatCrmText(approval.applicantName),
      time: formatCrmDateTime(approval.applyTime)
    }
  ];
}
