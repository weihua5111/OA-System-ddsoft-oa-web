/**
 * 营销活动列表列定义（结构级 1:1 对齐原型《营销活动》）
 *
 * 20261027-chenweihua：列位与顺序照原型抄 —— 活动标题 / 活动类型 / 开始时间 / 结束时间 /
 * 活动状态 / 预计成本 / 预计收入 / 负责人员 / 操作（详情 · 删除），不多不少。
 *
 * <p>后端缺口（20261030-chenweihua 已补「预计收入」列，其余仍保留列位并如实显示「—」）：
 * - 「预计收入」原表没有该列，V20261030_01 迁移补上 expected_income 后已接真实数据；
 * - 行内动作严格照抄原型：详情 / 删除。
 *   状态流转与编辑是原型没有的额外动作，按规矩挪到底栏「更多操作⌄」，对勾选行生效。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_CAMPAIGN_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmAmount, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmCampaign } from '@/types/api/crms';

/** 行上可触发的业务动作 */
export interface CrmCampaignActionHandlers {
  /** 详情（原型行内动作） */
  onDetail?: (row: CrmCampaign) => void;
  onRemove?: (row: CrmCampaign) => void;
}

/** 营销活动表格列 */
export function buildCampaignColumns(handlers: CrmCampaignActionHandlers): DataTableColumns<CrmCampaign> {
  const columns: DataTableColumns<CrmCampaign> = [
    {
      title: '活动标题',
      key: 'campaignName',
      minWidth: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmCampaign) => formatCrmText(row.campaignName)
    },
    {
      title: '活动类型',
      key: 'campaignType',
      width: 120,
      render: (row: CrmCampaign) => formatCrmText(row.campaignType)
    },
    { title: '开始时间', key: 'startTime', width: 165, render: (row: CrmCampaign) => formatCrmDateTime(row.startTime) },
    { title: '结束时间', key: 'endTime', width: 165, render: (row: CrmCampaign) => formatCrmDateTime(row.endTime) },
    {
      title: '活动状态',
      key: 'status',
      width: 110,
      render: (row: CrmCampaign) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_CAMPAIGN_STATUS_LABEL, row.status) })
    },
    {
      title: '预计成本',
      key: 'budget',
      width: 130,
      align: 'right',
      render: (row: CrmCampaign) => formatCrmAmount(row.budget)
    },
    {
      title: '预计收入',
      key: 'expectedIncome',
      width: 130,
      align: 'right',
      // 20261030-chenweihua：V20261030_01 迁移补上 expected_income 列后不再是空列位
      render: (row: CrmCampaign) => formatCrmAmount(row.expectedIncome)
    },
    { title: '负责人员', key: 'ownerName', width: 110, render: (row: CrmCampaign) => formatCrmText(row.ownerName) }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: CrmCampaign) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            handlers.onDetail
              ? h(
                  NButton,
                  { size: 'small', text: true, type: 'primary', onClick: () => handlers.onDetail?.(row) },
                  { default: () => '详情' }
                )
              : null,
            handlers.onRemove
              ? h(
                  NButton,
                  { size: 'small', text: true, type: 'error', onClick: () => handlers.onRemove?.(row) },
                  { default: () => '删除' }
                )
              : null
          ]
        }
      )
  });

  return columns;
}

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_CAMPAIGN_SCROLL_X = 1270;
