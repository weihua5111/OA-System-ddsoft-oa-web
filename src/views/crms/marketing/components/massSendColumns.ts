/**
 * 群发任务列定义（短信 / 邮件共用）
 *
 * 20261027-chenweihua：两个群发页面的列完全一致，拆成两份后端一旦加字段就会只改一处；
 * 这里用泛型约束到 MassSendRow，两边都能直接传自己的 DTO。
 *
 * <p>20261027-chenweihua：列位按原型《短信群发》《邮件群发》照抄 ——
 * 短信那边第一列叫「短信内容」、第四五列叫「短信条数 / 到达条数」，
 * 邮件那边叫「邮件标题 / 邮件数量 / 到达数量」，所以表头文案由页面传进来，
 * 列的位置与顺序共用一份定义。
 *
 * <p>行内动作严格照抄原型：详情 / 删除。
 * 提交审核、撤销、编辑是原型没有的额外动作，按规矩挪到底栏「更多操作⌄」，
 * 对勾选行生效。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_MASS_SEND_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmNumber, formatCrmText } from '@/views/crms/utils/format';
import type { MassSendRow } from '@/views/crms/marketing/massSend';

/** 行上可触发的业务动作 */
export interface MassSendActionHandlers<T extends MassSendRow> {
  /** 详情（原型行内动作） */
  onDetail?: (row: T) => void;
  onRemove?: (row: T) => void;
}

/** 表头文案（短信与邮件措辞不同，由页面传入） */
export interface MassSendColumnLabels {
  /** 内容列：短信内容 / 邮件标题 */
  content: string;
  /** 数量列：短信条数 / 邮件数量 */
  count: string;
  /** 到达列：到达条数 / 到达数量 */
  arrive: string;
}

/** 群发表格列 */
export function buildMassSendColumns<T extends MassSendRow>(
  handlers: MassSendActionHandlers<T>,
  labels: MassSendColumnLabels
): DataTableColumns<T> {
  const columns: DataTableColumns<T> = [
    {
      title: labels.content,
      key: 'content',
      minWidth: 260,
      ellipsis: { tooltip: true },
      render: (row: T) => h('span', row.content)
    },
    {
      title: '发送人员',
      key: 'creatorName',
      width: 120,
      render: (row: T) => formatCrmText(row.creatorName)
    },
    {
      title: '群发状态',
      key: 'status',
      width: 110,
      render: (row: T) => h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_MASS_SEND_STATUS_LABEL, row.status) })
    },
    {
      title: labels.count,
      key: 'targetCount',
      width: 110,
      align: 'right',
      render: (row: T) => formatCrmNumber(row.targetCount)
    },
    {
      title: labels.arrive,
      key: 'arriveCount',
      width: 110,
      align: 'right',
      render: (row: T) => formatCrmNumber(row.arriveCount)
    },
    {
      title: '提交时间',
      key: 'createTime',
      width: 170,
      render: (row: T) => formatCrmDateTime(row.createTime)
    },
    {
      title: '发送时间',
      key: 'sendTime',
      width: 170,
      render: (row: T) => formatCrmDateTime(row.sendTime)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: T) => {
      const buttons: VNodeChild[] = [];
      if (handlers.onDetail) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handlers.onDetail?.(row) },
            { default: () => '详情' }
          )
        );
      }
      if (handlers.onRemove) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'error', onClick: () => handlers.onRemove?.(row) },
            { default: () => '删除' }
          )
        );
      }
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  });

  return columns;
}

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_MASS_SEND_SCROLL_X = 1300;
