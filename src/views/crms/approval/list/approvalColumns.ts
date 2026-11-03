/**
 * 审批列表的列构建
 *
 * 20261029-chenweihua：
 * 审批单表里能直接取的字段与放在 form_data 里的字段来源不同，
 * 所以列定义用 source 区分取值口径，渲染时分开取 —— 不要在列里到处 if。
 */
import { h } from 'vue';
import { NButton, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_APPROVAL_LIST_STATUS_LABEL, CRM_APPROVAL_STATUS_TAG_TYPE } from '@/views/crms/components/approval-labels';
import { formatCrmAmount, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmApproval } from '@/types/api/crms';
import type { CrmApprovalListColumn, CrmApprovalListMeta } from './approvalMeta';

/** 横向滚动宽度 */
export const CRM_APPROVAL_SCROLL_X = 1500;

/** 行内动作 */
export interface ApprovalColumnActions {
  onDetail: (row: CrmApproval) => void;
}

/** 部门 id → 部门名（审批单只存了 deptId） */
export type ApprovalDeptNameMap = Record<string, string>;

/** 按 source 取原始值 */
function rawValue(column: CrmApprovalListColumn, row: CrmApproval, deptNames: ApprovalDeptNameMap): unknown {
  const formData = row.formData ?? {};
  switch (column.source) {
    case 'form': {
      const value = formData[column.key];
      // 20261103-chenweihua：关联业务不在表单里填名字，落在审批单的 biz_name 上 ——
      // 没有兜底的话这一列永远是「—」。
      if (value === undefined && column.key === 'relatedBizName') return row.bizName;
      return value;
    }
    case 'serial':
      return row.serialNo;
    case 'bizName':
      return row.bizName;
    case 'bizAmount':
      return row.bizAmount;
    case 'applicant':
      return row.applicantName;
    case 'dept':
      return row.deptId ? (deptNames[row.deptId] ?? row.deptId) : null;
    case 'applyTime':
      return row.applyTime;
    case 'approveTime':
      return row.approveTime;
    case 'status':
      return row.status;
    default:
      return null;
  }
}

/** 按口径展示 */
function displayValue(value: unknown, format: CrmApprovalListColumn['format']): string {
  if (format === 'datetime') return formatCrmDateTime(typeof value === 'string' ? value : null);
  if (format === 'money') return typeof value === 'number' ? `¥${formatCrmAmount(value)}` : '—';
  if (format === 'days') return typeof value === 'number' ? `${value}天` : '—';
  if (value === null || value === undefined || value === '') return '—';
  return formatCrmText(value as string | number);
}

/**
 * 生成某一类审批单的列。
 *
 * @param meta 该类型的列定义
 * @param actions 行内动作
 * @param deptNames 部门 id → 部门名
 */
export function buildApprovalColumns(
  meta: CrmApprovalListMeta,
  actions: ApprovalColumnActions,
  deptNames: ApprovalDeptNameMap
): DataTableColumns<CrmApproval> {
  const dataColumns = meta.columns.map(column => {
    if (column.source === 'status') {
      return {
        key: column.key,
        title: column.title,
        width: column.width,
        render: (row: CrmApproval) =>
          h(
            NTag,
            { type: CRM_APPROVAL_STATUS_TAG_TYPE[row.status], size: 'small', round: true },
            { default: () => CRM_APPROVAL_LIST_STATUS_LABEL[row.status] }
          )
      } as DataTableColumns<CrmApproval>[number];
    }
    return {
      key: column.key,
      title: column.title,
      width: column.width,
      ellipsis: { tooltip: true },
      render: (row: CrmApproval) => displayValue(rawValue(column, row, deptNames), column.format)
    } as DataTableColumns<CrmApproval>[number];
  });

  const actionColumn: DataTableColumns<CrmApproval>[number] = {
    key: 'actions',
    title: '操作',
    width: 90,
    fixed: 'right',
    render: (row: CrmApproval) =>
      h(
        NSpace,
        { size: 8, wrap: false },
        {
          default: () => [
            h(
              NButton,
              { text: true, type: 'primary', size: 'small', onClick: () => actions.onDetail(row) },
              { default: () => '详情' }
            )
          ]
        }
      )
  };

  return [...dataColumns, actionColumn];
}
