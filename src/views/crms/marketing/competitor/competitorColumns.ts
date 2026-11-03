/**
 * 竞争对手列表列定义（结构级 1:1 对齐原型《竞争对手》）
 *
 * 20261027-chenweihua：列位与顺序照原型抄 —— 公司名称 / 负责人员 / 竞争能力 / 所在地区 /
 * 人员规模 / 创建人员 / 最后更新 / 操作（详情 · 删除）。
 *
 * <p>「竞争能力」原型是「强 / 中 / 弱」这一档，后端竞争对手表没有这个字段
 * （只有核心优势 / 劣势 / 应对策略三段文本），列位保留、显示「—」，不拿别的字段冒充。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmCompetitor } from '@/types/api/crms';

/** 行上可触发的业务动作 */
export interface CrmCompetitorActionHandlers {
  /** 详情（原型行内动作） */
  onDetail?: (row: CrmCompetitor) => void;
  onRemove?: (row: CrmCompetitor) => void;
}

/**
 * 竞争对手表格列。
 *
 * @param handlers 行内动作
 * @param createByNames 创建人 id → 姓名（用于「创建人员」列；用户列表拿不到时传空对象）
 */
export function buildCompetitorColumns(
  handlers: CrmCompetitorActionHandlers,
  createByNames: Record<string, string> = {}
): DataTableColumns<CrmCompetitor> {
  const columns: DataTableColumns<CrmCompetitor> = [
    {
      title: '公司名称',
      key: 'competitorName',
      minWidth: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmCompetitor) => formatCrmText(row.competitorName)
    },
    {
      title: '负责人员',
      key: 'ownerName',
      width: 110,
      render: (row: CrmCompetitor) => formatCrmText(row.ownerName)
    },
    {
      title: '竞争能力',
      key: 'ability',
      width: 110,
      // 后端没有「竞争能力」字段，如实显示「—」
      render: () => '—'
    },
    {
      title: '所在地区',
      key: 'region',
      width: 180,
      render: (row: CrmCompetitor) => {
        const parts = [row.province, row.city].filter(part => Boolean(part));
        return parts.length ? parts.join('') : '—';
      }
    },
    {
      title: '人员规模',
      key: 'scale',
      width: 130,
      render: (row: CrmCompetitor) => formatCrmText(row.scale)
    },
    {
      title: '创建人员',
      key: 'createBy',
      width: 110,
      render: (row: CrmCompetitor) => {
        const id = row.createBy;
        if (!id) return '—';
        return createByNames[id] ?? id;
      }
    },
    {
      title: '最后更新',
      key: 'updateTime',
      width: 170,
      render: (row: CrmCompetitor) => formatCrmDateTime(row.updateTime)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: CrmCompetitor) =>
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
export const CRM_COMPETITOR_SCROLL_X = 1150;
