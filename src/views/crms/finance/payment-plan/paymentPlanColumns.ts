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
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_PAYMENT_PLAN_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmPaymentPlan } from '@/types/api/crms';
import { paymentPlanPeriodText } from './paymentPlanPeriod';

/** 回款计划行上可触发的动作 */
export interface PaymentPlanActionHandlers {
  onDetail?: (row: CrmPaymentPlan) => void;
  onRemove?: (row: CrmPaymentPlan) => void;
}

/** 列渲染需要的外部上下文 */
export interface PaymentPlanColumnContext {
  /** 订单 id → 订单标题（原型「关联订单」列显示订单标题，不是订单号） */
  orderNameById: Map<string, string>;
  /** 计划 id → 期次序号（1 起）；按同订单内计划日期升序推导 */
  periodIndexById: Map<string, number>;
  /**
   * 部门 id → 部门名（原型「订单归属部门」列）。
   *
   * 20261030-chenweihua（BP-11）：后端只存 dept_id，部门名要从人员目录反查。
   */
  deptNameById?: Map<string, string>;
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
      width: 180,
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
      // 20261030-chenweihua（BP-11）：原型这一列说的是**订单**的负责人，
      // 后端按 order_id 一次查回；查不到订单时退回计划自己的负责人
      render: (row: CrmPaymentPlan) => formatCrmText(row.orderOwnerName ?? row.ownerName)
    },
    {
      title: '回款期次',
      key: 'period',
      width: 110,
      // 20261030-chenweihua（BP-11）：后端补了 period 列并按历史数据回填（迁移 14），
      // 比前端按本页推导的序号更准 —— 前端推导只看得到当前页，同订单的期次分在两页时会算错
      render: (row: CrmPaymentPlan) =>
        row.period ? paymentPlanPeriodText(row.period) : paymentPlanPeriodText(context.periodIndexById.get(row.id))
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
      // 20261030-chenweihua（BP-11）：后端补了 dept_id 列并按历史数据回填（迁移 14），
      // 部门名从人员目录反查
      render: (row: CrmPaymentPlan) => formatCrmText(context.deptNameById?.get(String(row.deptId ?? '')))
    },
    {
      title: '关联客户',
      key: 'customerName',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmPaymentPlan) => formatCrmText(row.customerName)
    },
    {
      title: '未回款金额',
      key: 'unreceivedAmount',
      width: 140,
      align: 'right',
      // 20261030-chenweihua（BP-11）：后端按「计划金额 − 已回款金额」回填
      render: (row: CrmPaymentPlan) => formatCrmMoney(row.unreceivedAmount)
    },
    {
      title: '逾期天数',
      key: 'overdueDays',
      width: 110,
      // 20261030-chenweihua（BP-11）：后端按「今天 − 计划回款日期」算，只对未收齐的期次有意义
      render: (row: CrmPaymentPlan) => (row.overdueDays ? String(row.overdueDays) : '—')
    },
    {
      title: '订单总金额',
      key: 'orderAmount',
      width: 130,
      align: 'right',
      // 20261030-chenweihua（BP-11）：后端按 order_id 一次查回订单表
      render: (row: CrmPaymentPlan) => formatCrmMoney(row.orderAmount)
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
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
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

/** 固定列（不参与列设置勾选）：操作列固定显示并排在最后 */
export const PAYMENT_PLAN_FIXED_COLUMN_KEYS = ['actions'];

/**
 * 不参与导出的列。
 *
 * 20261030-chenweihua（BP-11）：BP-11 之前「未回款金额」「逾期天数」「订单总金额」
 * 在后端实体上没有属性，导出来是一整列空白，现在都由后端回填了真实值，导出列恢复完整。
 * 「订单归属部门」仍然不进导出：后端只存 dept_id，部门名要从人员目录反查，导出侧取不到。
 */
export const PAYMENT_PLAN_NON_EXPORT_COLUMN_KEYS = ['deptName'];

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
