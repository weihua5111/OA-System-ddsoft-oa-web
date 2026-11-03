/**
 * 退款单列表列定义（结构级 1:1 对齐原型《退款管理》）
 *
 * 20261027-chenweihua：原型表头逐列照抄，顺序不动：
 * 退款编号 / 关联客户 / 关联订单 / 退款金额 / 退款方式 / 退款日期 / 审批状态 / 负责人员 / 操作。
 *
 * 20261027-chenweihua：「退款方式」后端没有字段（`fe_crm_refund` 没有 method 列，BP 包补），
 * 固定显示「—」；「关联订单」显示订单标题（通过订单 id 映射）。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_FINANCE_DOC_STATUS_LABEL, CRM_PAYMENT_METHOD_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmRefund } from '@/types/api/crms';

/** 退款单行上可触发的动作 */
export interface RefundActionHandlers {
  onDetail?: (row: CrmRefund) => void;
  onRemove?: (row: CrmRefund) => void;
}

/**
 * 列设置面板的可选列（Axure 注释的「自定义列项」）。
 *
 * 20261027-chenweihua：原型「列表⌄」面板给的是一份比表格更长的清单 ——
 * 这里按 Axure 注释原文照抄；表格默认可见的列由各文件的 DEFAULT_COLUMN_KEYS 决定。
 */
export const REFUND_COLUMN_DEFS = [
  { key: 'refundNo', title: '退款编号' },
  { key: 'customerName', title: '关联客户' },
  { key: 'orderNo', title: '关联订单' },
  { key: 'contactName', title: '联系人' },
  { key: 'amount', title: '退款金额' },
  { key: 'method', title: '退款方式' },
  { key: 'refundDate', title: '退款日期' },
  { key: 'status', title: '审批状态' },
  { key: 'ownerName', title: '负责人员' },
  { key: 'createTime', title: '创建时间' },
  { key: 'updateTime', title: '更新时间' },
  { key: 'description', title: '退款描述' }
];

/** 列渲染需要的外部上下文 */
export interface RefundColumnContext {
  /** 订单 id → 订单标题 */
  orderNameById: Map<string, string>;
}

/** 退款单表格列 */
export function buildRefundColumns(
  handlers: RefundActionHandlers,
  context: RefundColumnContext
): DataTableColumns<CrmRefund> {
  const columns: DataTableColumns<CrmRefund> = [
    { title: '退款编号', key: 'refundNo', width: 170, fixed: 'left' },
    {
      title: '关联客户',
      key: 'customerName',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmRefund) => formatCrmText(row.customerName)
    },
    {
      title: '关联订单',
      key: 'orderNo',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmRefund) => {
        if (!row.orderId) return formatCrmText(row.orderNo);
        return formatCrmText(context.orderNameById.get(row.orderId) ?? row.orderNo);
      }
    },
    {
      title: '退款金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmRefund) => formatCrmMoney(row.amount)
    },
    {
      title: '退款方式',
      key: 'method',
      width: 110,
      // 20261030-chenweihua（BP-11）：后端补了 method 列，取值域与付款方式一致（转账/现金/支票/其它）
      render: (row: CrmRefund) => crmLabel(CRM_PAYMENT_METHOD_LABEL, row.method)
    },
    { title: '退款日期', key: 'refundDate', width: 120, render: (row: CrmRefund) => formatCrmDate(row.refundDate) },
    {
      title: '审批状态',
      key: 'status',
      width: 100,
      render: (row: CrmRefund) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, row.status) })
    },
    { title: '负责人员', key: 'ownerName', width: 110, render: (row: CrmRefund) => formatCrmText(row.ownerName) },
    // ---- 以下是「列表⌄」面板里的可选列，默认不展示 ----
    {
      title: '联系人',
      key: 'contactName',
      width: 110,
      // 20261030-chenweihua（BP-11）：后端补了 contact_name 列
      render: (row: CrmRefund) => formatCrmText(row.contactName)
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmRefund) => formatCrmDateTime(row.createTime)
    },
    {
      title: '更新时间',
      key: 'updateTime',
      width: 170,
      render: (row: CrmRefund) => formatCrmDateTime(row.updateTime)
    },
    {
      title: '退款描述',
      key: 'description',
      width: 160,
      ellipsis: { tooltip: true },
      // 20261030-chenweihua（BP-11）：后端补了 description 列
      render: (row: CrmRefund) => formatCrmText(row.description)
    }
  ];

  const actions: { key: keyof RefundActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onDetail', label: '详情' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmRefund) =>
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

/** 固定列（不参与列设置勾选）：操作列固定显示并排在最后 */
export const REFUND_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261030-chenweihua（BP-11）：BP-11 之前「退款方式」「联系人」「退款描述」在后端实体上没有属性，
 * 导出来是一整列空白，现在都由后端回填了真实值，导出列恢复完整。
 */
export const REFUND_NON_EXPORT_COLUMN_KEYS: string[] = [];

/** 默认可见列（原型默认列顺序） */
export const REFUND_DEFAULT_COLUMN_KEYS = [
  'refundNo',
  'customerName',
  'orderNo',
  'amount',
  'method',
  'refundDate',
  'status',
  'ownerName',
  'actions'
];
