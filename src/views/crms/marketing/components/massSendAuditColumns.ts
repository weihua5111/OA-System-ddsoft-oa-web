/**
 * 群发审核档的表格列
 *
 * 20261027-chenweihua：原型《群发审核》的列是
 * 短信内容（邮件标题）/ 短信条数（邮件数量）/ 提交人员 / 审核状态 / 提交时间 / 审核人员 / 审批时间 / 操作（详情），
 * 与「群发记录」档的列不一样，所以单独一份列定义，不复用记录档那套。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { formatCrmDateTime, formatCrmNumber } from '@/views/crms/utils/format';
import type { MassSendRow } from '@/views/crms/marketing/massSend';
import { MASS_SEND_AUDIT_STATUS_LABEL, massSendAuditStatusOf } from './massSendAudit';

/** 行上可触发的业务动作 */
export interface MassSendAuditActionHandlers<T extends MassSendRow> {
  /** 详情（原型行内动作） */
  onDetail?: (row: T) => void;
}

/** 表头文案（短信与邮件措辞不同，由页面传入） */
export interface MassSendAuditColumnLabels {
  /** 内容列：短信内容 / 邮件标题 */
  content: string;
  /** 数量列：短信条数 / 邮件数量 */
  count: string;
}

/** 群发审核档表格列 */
export function buildMassSendAuditColumns<T extends MassSendRow>(
  handlers: MassSendAuditActionHandlers<T>,
  labels: MassSendAuditColumnLabels
): DataTableColumns<T> {
  const columns: DataTableColumns<T> = [
    {
      title: labels.content,
      key: 'content',
      minWidth: 240,
      ellipsis: { tooltip: true },
      render: (row: T) => h('span', row.content)
    },
    {
      title: labels.count,
      key: 'targetCount',
      width: 110,
      align: 'right',
      render: (row: T) => formatCrmNumber(row.targetCount)
    },
    {
      title: '提交人员',
      key: 'creatorName',
      width: 120,
      render: (row: T) => row.creatorName ?? '—'
    },
    {
      title: '审核状态',
      key: 'auditStatus',
      width: 110,
      render: (row: T) => {
        const auditStatus = massSendAuditStatusOf(row.status);
        if (!auditStatus) return '—';
        return h(CrmStatusTag, { code: auditStatus, label: MASS_SEND_AUDIT_STATUS_LABEL[auditStatus] });
      }
    },
    {
      title: '提交时间',
      key: 'createTime',
      width: 170,
      render: (row: T) => formatCrmDateTime(row.createTime)
    },
    {
      title: '审核人员',
      key: 'auditUserName',
      width: 120,
      render: (row: T) => row.auditUserName ?? '—'
    },
    {
      title: '审批时间',
      key: 'auditTime',
      width: 170,
      render: (row: T) => formatCrmDateTime(row.auditTime)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 100,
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
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  });

  return columns;
}

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_MASS_SEND_AUDIT_SCROLL_X = 1300;
