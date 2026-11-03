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
import { CRM_INVOICE_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmInvoice } from '@/types/api/crms';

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
  /**
   * 部门 id → 部门名（原型「订单所属部门」列）。
   *
   * 20261030-chenweihua（BP-11）：后端只存 dept_id，部门名要从人员目录反查。
   */
  deptNameById?: Map<string, string>;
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
      width: 180,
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
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmInvoice) => formatCrmText(row.remark)
    },
    {
      title: '订单所属人员',
      key: 'orderOwnerName',
      width: 120,
      // 20261030-chenweihua（BP-11）：后端按 order_id 一次查回订单负责人；
      // 查不到订单时退回页面自己按订单下拉映射出来的名字
      render: (row: CrmInvoice) =>
        row.orderOwnerName ?? (row.orderId ? formatCrmText(context.orderOwnerById.get(row.orderId)) : '—')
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
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmInvoice) => formatCrmText(row.customerName)
    },
    {
      title: '订单所属部门',
      key: 'deptName',
      width: 120,
      // 20261030-chenweihua（BP-11）：后端补了 dept_id 列并按历史数据回填（迁移 14），
      // 部门名从人员目录反查
      render: (row: CrmInvoice) => formatCrmText(context.deptNameById?.get(String(row.deptId ?? '')))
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
      width: 160,
      ellipsis: { tooltip: true },
      // 20261030-chenweihua（BP-11）：后端补了 remark_info 列，与「票据内容」remark 是两列
      render: (row: CrmInvoice) => formatCrmText(row.remarkInfo)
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
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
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

/** 固定列（不参与列设置勾选）：操作列固定显示并排在最后 */
export const INVOICE_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261030-chenweihua（BP-11）：BP-11 之前「订单所属人员」与「备注信息」在后端实体上没有属性，
 * 导出来是一整列空白，现在都由后端回填了真实值，导出列恢复完整。
 * 「订单所属部门」仍然不进导出：后端只存 dept_id，部门名要从人员目录反查，导出侧取不到。
 */
export const INVOICE_NON_EXPORT_COLUMN_KEYS = ['deptName'];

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
