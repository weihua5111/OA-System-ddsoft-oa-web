/**
 * 费用列表列定义（结构级 1:1 对齐原型《费用管理》）
 *
 * 20261027-chenweihua：原型表头逐列照抄，顺序不动：
 * 费用编号 / 费用名称 / 关联客户 / 费用金额 / 费用类型 / 发生时间 / 报销状态 / 负责人员 / 操作。
 *
 * 20261027-chenweihua：「费用名称」后端没有专门字段（BP 包补），固定显示「—」；
 * 「关联报销单」不在原型行内，挪到工具栏「更多操作」下拉。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_EXPENSE_STATUS_LABEL, CRM_EXPENSE_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmExpense } from '@/types/api/crms';

/** 费用行上可触发的动作 */
export interface ExpenseActionHandlers {
  onDetail?: (row: CrmExpense) => void;
  onRemove?: (row: CrmExpense) => void;
}

/**
 * 列设置面板的可选列（Axure 注释的「自定义列项」）。
 *
 * 20261027-chenweihua：原型「列表⌄」面板给的是一份比表格更长的清单 ——
 * 这里按 Axure 注释原文照抄；表格默认可见的列由各文件的 DEFAULT_COLUMN_KEYS 决定。
 */
export const EXPENSE_COLUMN_DEFS = [
  { key: 'expenseNo', title: '费用编号' },
  { key: 'expenseName', title: '费用名称' },
  { key: 'customerName', title: '关联客户' },
  { key: 'orderId', title: '关联订单' },
  { key: 'opportunityName', title: '关联商机' },
  { key: 'amount', title: '费用金额' },
  { key: 'expenseType', title: '费用类型' },
  { key: 'expenseDate', title: '发生时间' },
  { key: 'status', title: '报销状态' },
  { key: 'ownerName', title: '负责人员' },
  { key: 'createTime', title: '创建时间' },
  { key: 'updateTime', title: '更新时间' },
  { key: 'description', title: '费用描述' }
];

/** 费用表格列 */
export function buildExpenseColumns(handlers: ExpenseActionHandlers): DataTableColumns<CrmExpense> {
  const columns: DataTableColumns<CrmExpense> = [
    { title: '费用编号', key: 'expenseNo', width: 170, fixed: 'left' },
    {
      title: '费用名称',
      key: 'expenseName',
      width: 160,
      ellipsis: { tooltip: true },
      // 20261030-chenweihua（BP-11）：后端补了 expense_name 列
      render: (row: CrmExpense) => formatCrmText(row.expenseName)
    },
    {
      title: '关联客户',
      key: 'customerName',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmExpense) => formatCrmText(row.customerName)
    },
    {
      title: '费用金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmExpense) => formatCrmMoney(row.amount)
    },
    {
      title: '费用类型',
      key: 'expenseType',
      width: 110,
      render: (row: CrmExpense) => crmLabel(CRM_EXPENSE_TYPE_LABEL, row.expenseType)
    },
    { title: '发生时间', key: 'expenseDate', width: 120, render: (row: CrmExpense) => formatCrmDate(row.expenseDate) },
    {
      title: '报销状态',
      key: 'status',
      width: 110,
      render: (row: CrmExpense) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_EXPENSE_STATUS_LABEL, row.status) })
    },
    { title: '负责人员', key: 'ownerName', width: 110, render: (row: CrmExpense) => formatCrmText(row.ownerName) },
    // ---- 以下是「列表⌄」面板里的可选列，默认不展示 ----
    {
      title: '关联订单',
      key: 'orderId',
      width: 160,
      ellipsis: { tooltip: true },
      // 20261027-chenweihua：费用实体上只有 order_id，没有 order_no ——
      // 这里显示订单 id（订单标题要按 id 去订单表查，BP 包补）
      render: (row: CrmExpense) => formatCrmText(row.orderId)
    },
    {
      title: '关联商机',
      key: 'opportunityName',
      width: 160,
      ellipsis: { tooltip: true },
      render: (row: CrmExpense) => formatCrmText(row.opportunityName)
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmExpense) => formatCrmDateTime(row.createTime)
    },
    {
      title: '更新时间',
      key: 'updateTime',
      width: 170,
      render: (row: CrmExpense) => formatCrmDateTime(row.updateTime)
    },
    {
      title: '费用描述',
      key: 'description',
      width: 160,
      ellipsis: { tooltip: true },
      // 20261030-chenweihua（BP-11）：后端补了 description 列
      render: (row: CrmExpense) => formatCrmText(row.description)
    }
  ];

  const actions: { key: keyof ExpenseActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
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
    render: (row: CrmExpense) =>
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
export const EXPENSE_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261030-chenweihua（BP-11）：BP-11 之前「费用名称」「费用描述」在后端实体上没有属性，
 * 导出来是一整列空白，现在都由后端回填了真实值，导出列恢复完整。
 */
export const EXPENSE_NON_EXPORT_COLUMN_KEYS: string[] = [];

/** 默认可见列（原型默认列顺序） */
export const EXPENSE_DEFAULT_COLUMN_KEYS = [
  'expenseNo',
  'expenseName',
  'customerName',
  'amount',
  'expenseType',
  'expenseDate',
  'status',
  'ownerName',
  'actions'
];
