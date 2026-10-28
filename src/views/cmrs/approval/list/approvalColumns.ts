/**
 * 审批管理页的分类与列定义
 *
 * 20261026-chenweihua：
 * - 业务类型与审批状态是两个维度（契约 §3.6），所以是两排 Tab 而不是一个下拉；
 * - 审批单表没有部门名称冗余列（只有 dept_id），部门列按「申请人 → 部门」的映射取，
 *   取不到时退回 dept_id，不静默留空。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_APPROVAL_BIZ_TYPE_LABEL, CRM_APPROVAL_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmAmount, formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmApproval, CrmApprovalBizType, CrmApprovalStatus } from '@/types/api/cmrs';

/** 业务类型分类 */
export type ApprovalBizCategory = CrmApprovalBizType | 'all';

/** 业务类型分类选项 */
export const APPROVAL_BIZ_OPTIONS: { label: string; value: ApprovalBizCategory }[] = [
  { label: '全部', value: 'all' },
  { label: '订单审批', value: 'order' },
  { label: '回款审批', value: 'payment' },
  { label: '退款审批', value: 'refund' },
  { label: '报销审批', value: 'reimbursement' },
  { label: '请假审批', value: 'leave' },
  { label: '出差审批', value: 'travel' },
  { label: '借款审批', value: 'loan' },
  { label: '请示审批', value: 'request' },
  { label: '拜访审批', value: 'visit' }
];

/** 审批状态分类 */
export type ApprovalStatusCategory = CrmApprovalStatus | 'all';

/** 审批状态分类选项 */
export const APPROVAL_STATUS_OPTIONS: { label: string; value: ApprovalStatusCategory }[] = [
  { label: '等待审批', value: 'approving' },
  { label: '审批通过', value: 'approved' },
  { label: '审批否决', value: 'rejected' },
  { label: '驳回审批', value: 'returned' }
];

/** 行上可触发的审批动作 */
export interface CrmApprovalActionHandlers {
  onApprove?: (row: CrmApproval) => void;
  onReject?: (row: CrmApproval) => void;
  onReturn?: (row: CrmApproval) => void;
  onTransfer?: (row: CrmApproval) => void;
}

/** 审批单表格列 */
export function buildApprovalColumns(
  handlers: CrmApprovalActionHandlers,
  deptNameOf: (row: CrmApproval) => string
): DataTableColumns<CrmApproval> {
  const columns: DataTableColumns<CrmApproval> = [
    { title: '单号', key: 'serialNo', width: 170, fixed: 'left' },
    {
      title: '类型',
      key: 'bizType',
      width: 100,
      render: (row: CrmApproval) => crmLabel(CRM_APPROVAL_BIZ_TYPE_LABEL, row.bizType)
    },
    {
      title: '业务名称',
      key: 'bizName',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmApproval) => formatCrmText(row.bizName)
    },
    {
      title: '金额',
      key: 'bizAmount',
      width: 120,
      align: 'right',
      render: (row: CrmApproval) => formatCrmAmount(row.bizAmount)
    },
    {
      title: '申请人',
      key: 'applicantName',
      width: 100,
      render: (row: CrmApproval) => formatCrmText(row.applicantName)
    },
    { title: '部门', key: 'deptId', width: 120, render: (row: CrmApproval) => deptNameOf(row) },
    {
      title: '状态',
      key: 'status',
      width: 90,
      render: (row: CrmApproval) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_APPROVAL_STATUS_LABEL, row.status) })
    },
    {
      title: '当前审批人',
      key: 'currentApproverName',
      width: 110,
      render: (row: CrmApproval) => formatCrmText(row.currentApproverName)
    },
    { title: '申请时间', key: 'applyTime', width: 160, render: (row: CrmApproval) => formatCrmDateTime(row.applyTime) },
    {
      title: '审批时间',
      key: 'approveTime',
      width: 160,
      render: (row: CrmApproval) => formatCrmDateTime(row.approveTime)
    }
  ];

  const actions: { key: keyof CrmApprovalActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onApprove', label: '审批通过', type: 'primary' },
    { key: 'onReject', label: '审批否决', type: 'error' },
    { key: 'onReturn', label: '驳回审批', type: 'warning' },
    { key: 'onTransfer', label: '转他人审批' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'action',
    width: specs.length * 76 + 16,
    fixed: 'right',
    render: (row: CrmApproval) => {
      // 已出结果的单据不再给流转动作：改判会让审批人的裁决记录被抹掉
      if (row.status !== 'approving') {
        return h(NSpace, { size: 'small' }, { default: () => '—' });
      }
      return h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () =>
            specs.map(spec =>
              h(
                NButton,
                {
                  size: 'tiny',
                  text: true,
                  type: spec.type ?? 'default',
                  onClick: () => handlers[spec.key]?.(row)
                },
                { default: () => spec.label }
              )
            )
        }
      );
    }
  });

  return columns;
}

/** 表格横向滚动宽度 */
export const CRM_APPROVAL_SCROLL_X = 1700;
