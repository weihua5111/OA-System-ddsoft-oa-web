/**
 * 申请单列表的列定义
 *
 * 20261029-chenweihua：
 * 原型里五类申请单是同一个页面的五个页签，**每一页签的列都不一样**，
 * 所以列不能写死 —— 按 approval-fields.ts 里的列定义动态生成，
 * 再补上「提交时间 / 审批状态 /（提交人员）/ 操作」四个公共列。
 *
 * <p><b>取值在 form_data 里</b>：后端审批单只有一张表，专有字段都在 jsonb 里，
 * 所以列渲染时要先看 form_data，缺字段显示「—」而不是空白。
 */
import { h } from 'vue';
import { NButton, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_APPLY_STATUS_LABEL, CRM_APPROVAL_STATUS_TAG_TYPE } from '@/views/crms/components/approval-labels';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmApplyColumn, CrmApplyKindMeta, CrmApplyValueFormat } from '@/views/crms/components/approval-fields';
import type { CrmApproval } from '@/types/api/crms';

/** 横向滚动宽度：列宽合计 + 操作列 */
export const CRM_REQUEST_SCROLL_X = 1400;

/** 列渲染的回调 */
export interface RequestColumnActions {
  onDetail: (row: CrmApproval) => void;
  onRemove: (row: CrmApproval) => void;
}

/** 取值口径 → 展示文本 */
export function formatApplyValue(value: unknown, format: CrmApplyValueFormat): string {
  if (format === 'datetime') {
    return formatCrmDateTime(typeof value === 'string' ? value : null);
  }
  if (format === 'money') {
    return typeof value === 'number' ? `¥${value.toLocaleString('zh-CN')}` : '—';
  }
  if (format === 'days') {
    return typeof value === 'number' ? `${value}天` : '—';
  }
  if (format === 'file') {
    if (Array.isArray(value) && value.length) return String(value[0]);
    return '—';
  }
  if (value === null || value === undefined || value === '') return '—';
  return formatCrmText(value as string | number);
}

/** 读取 form_data 里的字段值 */
function readFormValue(row: CrmApproval, key: string): unknown {
  const formData = row.formData ?? {};
  return formData[key];
}

/** 把列定义转成一个 NDataTable 列 */
function toColumn(def: CrmApplyColumn): DataTableColumns<CrmApproval>[number] {
  return {
    key: def.key,
    title: def.title,
    width: def.width,
    ellipsis: { tooltip: true },
    render: (row: CrmApproval) => formatApplyValue(readFormValue(row, def.key), def.format)
  };
}

/**
 * 生成某一类申请单的列。
 *
 * @param meta 该类型的字段定义
 * @param actions 行内动作回调
 */
export function buildRequestColumns(
  meta: CrmApplyKindMeta,
  actions: RequestColumnActions
): DataTableColumns<CrmApproval> {
  const typeColumns = meta.columns.map(def => toColumn(def));
  const applicantColumn: DataTableColumns<CrmApproval>[number] = {
    key: 'applicantName',
    title: '提交人员',
    width: 110,
    ellipsis: { tooltip: true },
    render: (row: CrmApproval) => formatCrmText(row.applicantName)
  };
  const commonColumns: DataTableColumns<CrmApproval>[number][] = [
    {
      key: 'applyTime',
      title: '提交时间',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmApproval) => formatCrmDateTime(row.applyTime)
    },
    {
      key: 'status',
      title: '审批状态',
      width: 110,
      render: (row: CrmApproval) =>
        h(
          NTag,
          { type: CRM_APPROVAL_STATUS_TAG_TYPE[row.status], size: 'small', round: true },
          { default: () => CRM_APPLY_STATUS_LABEL[row.status] }
        )
    }
  ];
  const actionColumn: DataTableColumns<CrmApproval>[number] = {
    key: 'actions',
    title: '操作',
    width: 130,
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
            ),
            h(
              NButton,
              { text: true, type: 'error', size: 'small', onClick: () => actions.onRemove(row) },
              { default: () => '删除' }
            )
          ]
        }
      )
  };

  return [...typeColumns, ...commonColumns, ...(meta.showApplicant ? [applicantColumn] : []), actionColumn];
}
