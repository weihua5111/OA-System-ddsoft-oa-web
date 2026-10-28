/**
 * 发票列表列定义（结构级 1:1 对齐原型《发票管理》）
 *
 * 20261027-chenweihua：原型表头逐列照抄，顺序不动：
 * 关联订单 / 开票日期 / 票据类型 / 开票金额 / 发票号码 / 票据内容 /
 * 订单所属人员 / 发票经手人员 / 操作。
 *
 * 20261027-chenweihua：
 * - 「票据内容」后端没有专门字段，用发票的 `remark`（票据内容/备注）承载；
 * - 「订单所属人员」取**订单**的负责人（`fe_crm_order.owner_name`），
 *   「发票经手人员」取**发票**自己的 `owner_name` —— 两个是不同的人，不能混用；
 * - 「作废」是终态动作，不在原型行内，挪到工具栏「更多操作」。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_INVOICE_TYPE_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmInvoice } from '@/types/api/cmrs';

/** 发票行上可触发的动作 */
export interface InvoiceActionHandlers {
  onDetail?: (row: CrmInvoice) => void;
  onRemove?: (row: CrmInvoice) => void;
}

/**
 * 列设置面板的可选列（Axure 注释的「自定义列项」）。
 *
 * 20261027-chenweihua：原型「列表⌄」面板给的是一份比表格更长的清单 ——
 * 这里按 Axure 注释原文照抄；表格默认可见的列由各文件的 DEFAULT_COLUMN_KEYS 决定。
 */
export const INVOICE_COLUMN_DEFS = [
  { key: 'orderNo', title: '订单标题' },
  { key: 'customerName', title: '关联客户' },
  { key: 'invoiceDate', title: '开票日期' },
  { key: 'invoiceType', title: '票据类型' },
  { key: 'amount', title: '开票金额' },
  { key: 'invoiceCode', title: '发票号码' },
  { key: 'remark', title: '票据内容' },
  { key: 'orderOwnerName', title: '订单所属人员' },
  { key: 'ownerName', title: '发票经手人员' },
  { key: 'deptName', title: '订单所属部门' },
  { key: 'createTime', title: '创建时间' },
  { key: 'updateTime', title: '更新时间' },
  { key: 'remarkInfo', title: '备注信息' }
];

/** 列渲染需要的外部上下文 */
export interface InvoiceColumnContext {
  /** 订单 id → 订单标题 */
  orderNameById: Map<string, string>;
  /** 订单 id → 订单负责人（订单所属人员列） */
  orderOwnerById: Map<string, string>;
}

/** 发票表格列 */
export function buildInvoiceColumns(
  handlers: InvoiceActionHandlers,
  context: InvoiceColumnContext
): DataTableColumns<CrmInvoice> {
  const columns: DataTableColumns<CrmInvoice> = [
    {
      title: '关联订单',
      key: 'orderNo',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmInvoice) => {
        if (!row.orderId) return formatCrmText(row.orderNo);
        return formatCrmText(context.orderNameById.get(row.orderId) ?? row.orderNo);
      }
    },
    { title: '开票日期', key: 'invoiceDate', width: 120, render: (row: CrmInvoice) => formatCrmDate(row.invoiceDate) },
    {
      title: '票据类型',
      key: 'invoiceType',
      width: 130,
      render: (row: CrmInvoice) => crmLabel(CRM_INVOICE_TYPE_LABEL, row.invoiceType)
    },
    {
      title: '开票金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmInvoice) => formatCrmMoney(row.amount)
    },
    { title: '发票号码', key: 'invoiceCode', width: 150, render: (row: CrmInvoice) => formatCrmText(row.invoiceCode) },
    {
      title: '票据内容',
      key: 'remark',
      minWidth: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmInvoice) => formatCrmText(row.remark)
    },
    {
      title: '订单所属人员',
      key: 'orderOwnerName',
      width: 120,
      render: (row: CrmInvoice) => (row.orderId ? formatCrmText(context.orderOwnerById.get(row.orderId)) : '—')
    },
    {
      title: '发票经手人员',
      key: 'ownerName',
      width: 120,
      render: (row: CrmInvoice) => formatCrmText(row.ownerName)
    },
    // ---- 以下是「列表⌄」面板里的可选列，默认不展示 ----
    {
      title: '关联客户',
      key: 'customerName',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmInvoice) => formatCrmText(row.customerName)
    },
    {
      title: '订单所属部门',
      key: 'deptName',
      width: 120,
      // 20261027-chenweihua：发票表没有 dept_id 列（BP 包补）
      render: () => '—'
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmInvoice) => formatCrmDateTime(row.createTime)
    },
    {
      title: '更新时间',
      key: 'updateTime',
      width: 170,
      render: (row: CrmInvoice) => formatCrmDateTime(row.updateTime)
    },
    {
      title: '备注信息',
      key: 'remarkInfo',
      minWidth: 160,
      ellipsis: { tooltip: true },
      // 20261027-chenweihua：原型的「票据内容」与「备注信息」是两列，
      // 后端只有一个 remark —— 票据内容已经用了 remark，这里备注信息显示「—」
      render: () => '—'
    }
  ];

  const actions: { key: keyof InvoiceActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onDetail', label: '详情' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: specs.length * 56 + 16,
    fixed: 'right',
    render: (row: CrmInvoice) =>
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

/** 表格横向滚动宽度 */
export const CRM_INVOICE_SCROLL_X = 1500;

/** 固定列（不参与列设置勾选）：操作列固定显示并排在最后 */
export const INVOICE_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261027-chenweihua：「订单所属人员」是前端按订单 id 映射出来的，
 * 发票实体上没有这个属性，导出时取不到值会写成空单元格 ——
 * 那一列留在页面上，不进导出列。
 */
export const INVOICE_NON_EXPORT_COLUMN_KEYS = ['orderOwnerName', 'deptName', 'remarkInfo'];

/** 默认可见列（原型默认列顺序） */
export const INVOICE_DEFAULT_COLUMN_KEYS = [
  'orderNo',
  'invoiceDate',
  'invoiceType',
  'amount',
  'invoiceCode',
  'remark',
  'orderOwnerName',
  'ownerName',
  'actions'
];
