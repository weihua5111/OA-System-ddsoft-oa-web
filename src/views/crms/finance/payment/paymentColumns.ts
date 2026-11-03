/**
 * 回款单列表列定义（结构级 1:1 对齐原型《回款管理》）
 *
 * 20261027-chenweihua：原型表头逐列照抄，顺序不动：
 * 系统编号 / 关联订单 / 回款日期 / 回款期次 / 付款方式 / 审批状态 / 回款金额 / 逾期状态 / 操作。
 *
 * 20261027-chenweihua：**列 key 用 DTO 字段名**（导出时后端按 key 反射取列），
 * 表头文案用原型文案（两者不同时以原型为准）。
 *
 * 20261027-chenweihua：「回款期次」「逾期状态」两列 `fe_crm_payment` 没有对应字段，
 * 固定显示「—」；这两列被列设置排除在可配置列之外，
 * 同时也从导出列里剔掉 —— 导出两列空白比不导出更像出了错。
 *
 * 20261027-chenweihua：**列设置面板的可选列按 Axure 注释里的「自定义列项」给全**（12 项）：
 * 系统编号 / 订单标题 / 关联客户 / 回款日期 / 付款方式 / 审批状态 / 回款金额 /
 * 逾期状态 / 订单总金额 / 提交时间 / 审批时间 / 备注信息。
 * 面板清单比表格默认可见的 9 列长 —— 原型就是这样，两份清单都给全。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_FINANCE_DOC_STATUS_LABEL, CRM_OVERDUE_STATUS_LABEL, CRM_PAYMENT_METHOD_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmPayment } from '@/types/api/crms';

/** 回款单行上可触发的动作 */
export interface PaymentActionHandlers {
  onDetail?: (row: CrmPayment) => void;
  onRemove?: (row: CrmPayment) => void;
}

/** 列渲染需要的外部上下文 */
export interface PaymentColumnContext {
  /** 订单 id → 订单标题（原型「关联订单」列显示订单标题，不是订单号） */
  orderNameById: Map<string, string>;
}

/**
 * 列设置面板的可选列（Axure 注释的「自定义列项」12 项 + 表格里的「回款期次」）。
 *
 * 20261027-chenweihua：「订单标题」与表格的「关联订单」是同一份数据的两种叫法 ——
 * 表格里显示订单标题，面板里 Axure 写的是「订单标题」，这里保留原型两处原文，
 * 但**共用一个 key**，免得面板里出现两列一模一样的数据。
 */
export const PAYMENT_COLUMN_DEFS = [
  { key: 'paymentNo', title: '系统编号' },
  { key: 'orderNo', title: '订单标题' },
  { key: 'customerName', title: '关联客户' },
  { key: 'paymentDate', title: '回款日期' },
  { key: 'period', title: '回款期次' },
  { key: 'method', title: '付款方式' },
  { key: 'status', title: '审批状态' },
  { key: 'amount', title: '回款金额' },
  { key: 'overdue', title: '逾期状态' },
  { key: 'orderAmount', title: '订单总金额' },
  { key: 'applyTime', title: '提交时间' },
  { key: 'approveTime', title: '审批时间' },
  { key: 'remark', title: '备注信息' }
];

/** 回款单表格列 */
export function buildPaymentColumns(
  handlers: PaymentActionHandlers,
  context: PaymentColumnContext
): DataTableColumns<CrmPayment> {
  const columns: DataTableColumns<CrmPayment> = [
    { title: '系统编号', key: 'paymentNo', width: 170, fixed: 'left' },
    {
      title: '关联订单',
      key: 'orderNo',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmPayment) => {
        if (!row.orderId) return formatCrmText(row.orderNo);
        return formatCrmText(context.orderNameById.get(row.orderId) ?? row.orderNo);
      }
    },
    {
      title: '回款日期',
      key: 'paymentDate',
      width: 120,
      render: (row: CrmPayment) => formatCrmDate(row.paymentDate)
    },
    {
      title: '回款期次',
      key: 'period',
      width: 100,
      // 20261030-chenweihua（BP-11）：后端补了 period 列并按历史数据回填（迁移 14），
      // 原型《回款管理》的期次文案就是「第1期」
      render: (row: CrmPayment) => (row.period ? `第${row.period}期` : '—')
    },
    {
      title: '付款方式',
      key: 'method',
      width: 100,
      render: (row: CrmPayment) => crmLabel(CRM_PAYMENT_METHOD_LABEL, row.method)
    },
    {
      title: '审批状态',
      key: 'status',
      width: 100,
      render: (row: CrmPayment) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, row.status) })
    },
    {
      title: '回款金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmPayment) => formatCrmMoney(row.amount)
    },
    {
      title: '逾期状态',
      key: 'overdue',
      width: 100,
      // 20261030-chenweihua（BP-11）：后端按「该订单的回款计划里已过计划日且未收齐的期次」判定，
      // 与回款计划页的逾期口径是同一份
      render: (row: CrmPayment) =>
        h(CrmStatusTag, { code: row.overdue, label: crmLabel(CRM_OVERDUE_STATUS_LABEL, row.overdue) })
    },
    // ---- 以下是「列表⌄」面板里的可选列，默认不展示 ----
    {
      title: '关联客户',
      key: 'customerName',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmPayment) => formatCrmText(row.customerName)
    },
    {
      title: '订单总金额',
      key: 'orderAmount',
      width: 130,
      align: 'right',
      // 20261030-chenweihua（BP-11）：订单总金额取自订单表，后端按本页 order_id 一次查回
      render: (row: CrmPayment) => formatCrmMoney(row.orderAmount)
    },
    {
      title: '提交时间',
      key: 'applyTime',
      width: 170,
      // 20261030-chenweihua（BP-11）：提交时间 = 单据提交进入审批的时刻；
      // 历史单据没有这个值（不拿创建时间冒充），显示「—」
      render: (row: CrmPayment) => formatCrmDateTime(row.applyTime)
    },
    {
      title: '审批时间',
      key: 'approveTime',
      width: 170,
      // 20261030-chenweihua（BP-11）：后端在审批动作发生时写入
      render: (row: CrmPayment) => formatCrmDateTime(row.approveTime)
    },
    {
      title: '备注信息',
      key: 'remark',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmPayment) => formatCrmText(row.remark)
    }
  ];

  const actions: { key: keyof PaymentActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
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
    render: (row: CrmPayment) =>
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

/**
 * 固定列（不参与列设置勾选）。
 *
 * 20261027-chenweihua：操作列固定显示，且排在最后 —— 与原型一致。
 * 「回款期次」「逾期状态」**不进固定列**：固定列会被 applyCrmColumnState 挪到末尾，
 * 那就破坏了原型的列顺序（这两列在原型里夹在中间），所以它们留在可配置列里。
 */
export const PAYMENT_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261030-chenweihua（BP-11）：BP-11 之前「回款期次」「逾期状态」「订单总金额」「审批时间」
 * 在后端实体上没有属性，导出来是一整列空白 —— 所以当时把它们排除在导出列之外。
 * 现在这四列都由后端回填了真实值，导出列恢复完整。
 */
export const PAYMENT_NON_EXPORT_COLUMN_KEYS: string[] = [];

/**
 * 默认可见列（原型默认列顺序）。
 *
 * 20261027-chenweihua：原型默认显示 9 列（含操作列），这里按原型顺序给全量 key。
 */
export const PAYMENT_DEFAULT_COLUMN_KEYS = [
  'paymentNo',
  'orderNo',
  'paymentDate',
  'period',
  'method',
  'status',
  'amount',
  'overdue',
  'actions'
];
