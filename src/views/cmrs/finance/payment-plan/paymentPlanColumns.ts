/**
 * 回款计划列表列定义（结构级 1:1 对齐原型《回款计划》）
 *
 * 20261027-chenweihua：原型表头逐列照抄，顺序不动：
 * 关联订单 / 订单归属人 / 回款期次 / 计划回款金额 / 已回款金额 / 计划回款日期 / 回款状态 / 操作。
 *
 * 20261027-chenweihua：「回款期次」后端没有字段（BP 包补），固定显示「—」。
 * 原型的「回款状态」取值是 已完成 / 已逾期 / 未完成，
 * 后端枚举是 待回款 / 部分回款 / 已回款 / 逾期 —— 语义对得上，
 * 但不是一一对应的同一组值，页面用后端真实枚举渲染并在口径卡里写明。
 *
 * 20261027-chenweihua：**列设置面板的可选列按 Axure 注释里的「自定义列项」给全**（14 项）：
 * 订单标题 / 订单归属人 / 订单归属部门 / 关联客户 / 回款期次 / 计划回款金额 / 已回款金额 /
 * 未回款金额 / 计划回款日期 / 回款状态 / 逾期天数 / 订单总金额 / 创建时间 / 更新时间。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_PAYMENT_PLAN_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmPaymentPlan } from '@/types/api/cmrs';

/** 回款计划行上可触发的动作 */
export interface PaymentPlanActionHandlers {
  onDetail?: (row: CrmPaymentPlan) => void;
  onRemove?: (row: CrmPaymentPlan) => void;
}

/** 列渲染需要的外部上下文 */
export interface PaymentPlanColumnContext {
  /** 订单 id → 订单标题（原型「关联订单」列显示订单标题，不是订单号） */
  orderNameById: Map<string, string>;
}

/**
 * 列设置面板的可选列（Axure 注释的「自定义列项」14 项）。
 *
 * 20261027-chenweihua：「订单标题」与表格的「关联订单」是同一份数据的两种叫法 ——
 * 共用一个 key，免得面板里出现两列一模一样的数据。
 */
export const PAYMENT_PLAN_COLUMN_DEFS = [
  { key: 'orderNo', title: '订单标题' },
  { key: 'ownerName', title: '订单归属人' },
  { key: 'deptName', title: '订单归属部门' },
  { key: 'customerName', title: '关联客户' },
  { key: 'period', title: '回款期次' },
  { key: 'planAmount', title: '计划回款金额' },
  { key: 'receivedAmount', title: '已回款金额' },
  { key: 'unreceivedAmount', title: '未回款金额' },
  { key: 'planDate', title: '计划回款日期' },
  { key: 'status', title: '回款状态' },
  { key: 'overdueDays', title: '逾期天数' },
  { key: 'orderAmount', title: '订单总金额' },
  { key: 'createTime', title: '创建时间' },
  { key: 'updateTime', title: '更新时间' }
];

/** 回款计划表格列 */
export function buildPaymentPlanColumns(
  handlers: PaymentPlanActionHandlers,
  context: PaymentPlanColumnContext
): DataTableColumns<CrmPaymentPlan> {
  const columns: DataTableColumns<CrmPaymentPlan> = [
    {
      title: '关联订单',
      key: 'orderNo',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmPaymentPlan) => {
        if (!row.orderId) return formatCrmText(row.orderNo);
        return formatCrmText(context.orderNameById.get(row.orderId) ?? row.orderNo);
      }
    },
    {
      title: '订单归属人',
      key: 'ownerName',
      width: 110,
      render: (row: CrmPaymentPlan) => formatCrmText(row.ownerName)
    },
    {
      title: '回款期次',
      key: 'period',
      width: 110,
      // 20261027-chenweihua：库里没有期次列（BP 包补），固定显示「—」而不是留空
      render: () => '—'
    },
    {
      title: '计划回款金额',
      key: 'planAmount',
      width: 140,
      align: 'right',
      render: (row: CrmPaymentPlan) => formatCrmMoney(row.planAmount)
    },
    {
      title: '已回款金额',
      key: 'receivedAmount',
      width: 140,
      align: 'right',
      render: (row: CrmPaymentPlan) => formatCrmMoney(row.receivedAmount)
    },
    {
      title: '计划回款日期',
      key: 'planDate',
      width: 130,
      render: (row: CrmPaymentPlan) => formatCrmDate(row.planDate)
    },
    {
      title: '回款状态',
      key: 'status',
      width: 110,
      render: (row: CrmPaymentPlan) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_PAYMENT_PLAN_STATUS_LABEL, row.status) })
    },
    // ---- 以下是「列表⌄」面板里的可选列，默认不展示 ----
    {
      title: '订单归属部门',
      key: 'deptName',
      width: 120,
      // 20261027-chenweihua：回款计划表没有 dept_id 列（BP 包补）
      render: () => '—'
    },
    {
      title: '关联客户',
      key: 'customerName',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmPaymentPlan) => formatCrmText(row.customerName)
    },
    {
      title: '未回款金额',
      key: 'unreceivedAmount',
      width: 140,
      align: 'right',
      // 20261027-chenweihua：后端只存了计划金额与已回款金额，未回款金额要现算（BP 包补）
      render: () => '—'
    },
    {
      title: '逾期天数',
      key: 'overdueDays',
      width: 110,
      // 20261027-chenweihua：逾期天数要按「今天 - 计划回款日期」算，且只对未完成的期次有意义（BP 包补）
      render: () => '—'
    },
    {
      title: '订单总金额',
      key: 'orderAmount',
      width: 130,
      align: 'right',
      // 20261027-chenweihua：回款计划表上没有订单总金额（要按 order_id 去订单表查，BP 包补）
      render: () => '—'
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmPaymentPlan) => formatCrmDateTime(row.createTime)
    },
    {
      title: '更新时间',
      key: 'updateTime',
      width: 170,
      render: (row: CrmPaymentPlan) => formatCrmDateTime(row.updateTime)
    }
  ];

  const actions: { key: keyof PaymentPlanActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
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
    render: (row: CrmPaymentPlan) =>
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
export const CRM_PAYMENT_PLAN_SCROLL_X = 1320;

/** 固定列（不参与列设置勾选）：操作列固定显示并排在最后 */
export const PAYMENT_PLAN_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261027-chenweihua：后端实体没有「回款期次」「订单归属部门」「未回款金额」「逾期天数」
 * 「订单总金额」属性，导出时取不到值会写成空单元格 —— 一整列空白比不导更像出了错。
 */
export const PAYMENT_PLAN_NON_EXPORT_COLUMN_KEYS = [
  'period',
  'deptName',
  'unreceivedAmount',
  'overdueDays',
  'orderAmount'
];

/** 默认可见列（原型默认列顺序） */
export const PAYMENT_PLAN_DEFAULT_COLUMN_KEYS = [
  'orderNo',
  'ownerName',
  'period',
  'planAmount',
  'receivedAmount',
  'planDate',
  'status',
  'actions'
];
