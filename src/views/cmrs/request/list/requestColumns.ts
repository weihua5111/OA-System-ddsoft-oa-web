/**
 * 办工申请列表列定义
 *
 * 20261026-chenweihua：
 * - 业务类型列按契约 §3.6 的真实枚举渲染（不造一个「办工申请」类型出来），
 *   页面另有口径说明卡解释「办工申请」与这九个 bizType 的关系；
 * - 审批动作只对「审批中」的单据出现：已出结果的单据再改判会把审批人的裁决记录抹掉。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_APPROVAL_BIZ_TYPE_LABEL, CRM_APPROVAL_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmAmount, formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmApproval } from '@/types/api/cmrs';

/** 行上可触发的业务动作 */
export interface CrmRequestActionHandlers {
  onApprove?: (row: CrmApproval) => void;
  onReject?: (row: CrmApproval) => void;
  onReturn?: (row: CrmApproval) => void;
}

/** 办工申请表格列 */
export function buildRequestColumns(handlers: CrmRequestActionHandlers): DataTableColumns<CrmApproval> {
  const columns: DataTableColumns<CrmApproval> = [
    { title: '单号', key: 'serialNo', width: 170, fixed: 'left' },
    {
      title: '业务类型',
      key: 'bizType',
      width: 100,
      render: (row: CrmApproval) => crmLabel(CRM_APPROVAL_BIZ_TYPE_LABEL, row.bizType)
    },
    {
      title: '申请事由',
      key: 'bizName',
      minWidth: 200,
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

  const actions: { key: keyof CrmRequestActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onApprove', label: '通过', type: 'primary' },
    { key: 'onReject', label: '否决', type: 'error' },
    { key: 'onReturn', label: '驳回', type: 'warning' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'action',
    width: specs.length * 56 + 16,
    fixed: 'right',
    render: (row: CrmApproval) => {
      // 已出结果的单据不再给流转动作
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

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_REQUEST_SCROLL_X = 1500;
