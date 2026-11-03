/**
 * 跟进记录列定义
 *
 * 20261026-chenweihua：跟进记录页按「线索 / 客户 / 商机 / 订单」四类对象切换，
 * 列本身与对象类型无关 —— 业务对象只影响「对象名称」这一列的取值方式。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_BIZ_TYPE_LABEL, CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmBizType, CrmFollowup } from '@/types/api/crms';

/** 跟进记录行上可触发的动作 */
export interface CrmFollowupActionHandlers {
  onDetail?: (row: CrmFollowup) => void;
  onRemove?: (row: CrmFollowup) => void;
}

export function buildFollowupColumns(handlers: CrmFollowupActionHandlers): DataTableColumns<CrmFollowup> {
  const columns: DataTableColumns<CrmFollowup> = [
    {
      title: '业务类型',
      key: 'bizType',
      width: 100,
      render: (row: CrmFollowup) => CRM_BIZ_TYPE_LABEL[row.bizType]
    },
    {
      title: '业务对象',
      key: 'bizName',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmFollowup) => formatCrmText(row.bizName)
    },
    {
      title: '跟进方式',
      key: 'followType',
      width: 100,
      render: (row: CrmFollowup) => CRM_FOLLOW_TYPE_LABEL[row.followType]
    },
    { title: '跟进内容', key: 'content', width: 260, ellipsis: { tooltip: true } },
    {
      title: '跟进时间',
      key: 'followTime',
      width: 170,
      render: (row: CrmFollowup) => formatCrmDateTime(row.followTime)
    },
    {
      title: '记录人',
      key: 'creatorName',
      width: 110,
      render: (row: CrmFollowup) => formatCrmText(row.creatorName)
    },
    {
      title: '下次跟进',
      key: 'nextFollowupTime',
      width: 170,
      render: (row: CrmFollowup) => formatCrmDateTime(row.nextFollowupTime)
    },
    {
      title: '附件',
      key: 'attachments',
      width: 80,
      render: (row: CrmFollowup) => `${(row.attachments ?? []).length} 个`
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmFollowup) => formatCrmDateTime(row.createTime)
    }
  ];

  const actions: { key: keyof CrmFollowupActionHandlers; label: string; type?: 'primary' | 'error' }[] = [
    { key: 'onDetail', label: '详情', type: 'primary' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmFollowup) =>
      h(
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
      )
  });

  return columns;
}

/** 业务类型下拉选项 */
export const CRM_FOLLOWUP_BIZ_TYPE_OPTIONS = (Object.keys(CRM_BIZ_TYPE_LABEL) as CrmBizType[]).map(value => ({
  label: CRM_BIZ_TYPE_LABEL[value],
  value
}));
