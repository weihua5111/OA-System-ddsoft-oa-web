/**
 * 客户详情各记录页签的列定义
 *
 * 20261029-chenweihua：列名与顺序逐列照抄原型（截图为准），
 * 集中放在一个文件里而不是散在各面板 ——
 * 八个记录页签的行内动作完全同构（详情 / 删除），
 * 各写一遍的话少一个页签就少一个「删除」，用户会发现有的能删有的不能删。
 */
import { h } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  CRM_CALL_DIRECTION_LABEL,
  CRM_CALL_STATUS_LABEL,
  CRM_CUSTOMER_SOURCE_LABEL,
  CRM_EXPENSE_STATUS_LABEL,
  CRM_EXPENSE_TYPE_LABEL,
  CRM_INVOICE_TYPE_LABEL,
  CRM_OPPORTUNITY_STAGE_LABEL,
  CRM_ORDER_STATUS_LABEL,
  CRM_TASK_STATUS_LABEL,
  CRM_WORK_ORDER_STATUS_LABEL
} from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import type {
  CrmCallRecord,
  CrmContact,
  CrmExpense,
  CrmExportTaskColumn,
  CrmInvoice,
  CrmOpportunity,
  CrmOrder,
  CrmRefund,
  CrmTask,
  CrmWorkOrder
} from '@/types/api/crms';
import type { CustomerDetailActionKey, CustomerDetailActionRow, CustomerDetailHandlers } from './detailTypes';

/**
 * 导出列：取表格可见列的字段与表头。
 *
 * 20261029-chenweihua：勾选列与操作列不进导出文件 ——
 * 导出文件里出现一列「操作」没有意义，勾选框更没有。
 *
 * 20261103-chenweihua（BP-10）：labelsByKey 传「列 key → 该列的码→文案表」，
 * 让导出文件里的状态码与屏幕上一致（见 {@link CrmExportTaskColumn.labels}）。
 */
export function toExportColumns(
  columns: DataTableColumns<any>,
  labelsByKey?: Record<string, Record<string, string>>
): CrmExportTaskColumn[] {
  const result: CrmExportTaskColumn[] = [];
  columns.forEach(col => {
    const base = col as { key?: string | number; title?: string; type?: string };
    if (base.type === 'selection') return;
    if (!base.key || base.key === 'actions') return;
    const key = String(base.key);
    const column: CrmExportTaskColumn = { key, title: String(base.title ?? base.key) };
    const labels = labelsByKey?.[key];
    if (labels) column.labels = labels;
    result.push(column);
  });
  return result;
}

/** 各记录类型的行内动作（顺序严格照原型） */
export const CUSTOMER_DETAIL_ACTION_KEYS = {
  opportunity: ['detail', 'remove'],
  order: ['detail', 'remove'],
  task: ['detail'],
  workOrder: ['detail', 'remove'],
  invoice: ['detail', 'remove'],
  refund: ['detail', 'remove'],
  expense: ['detail', 'remove'],
  call: [],
  contact: ['call', 'sms', 'detail', 'remove']
} as const;

/** 动作文案 */
const ACTION_LABEL: Record<CustomerDetailActionKey, string> = {
  detail: '详情',
  remove: '删除',
  call: '拨打',
  sms: '短信',
  preview: '预览',
  download: '下载'
};

/** 动作落到哪个回调 */
function resolveHandler(
  key: CustomerDetailActionKey,
  row: CustomerDetailActionRow,
  handlers: CustomerDetailHandlers
): (() => void) | undefined {
  switch (key) {
    case 'detail': {
      // 20261029-chenweihua：先把回调取到局部变量再在闭包里调用 ——
      // 直接写 handlers.onDetail(...) 时 TS 不会把可选属性的收窄带进闭包，报「可能为 undefined」。
      const fn = handlers.onDetail;
      return fn ? () => fn(row.id) : undefined;
    }
    case 'remove': {
      const fn = handlers.onRemove;
      return fn ? () => fn(row.id) : undefined;
    }
    case 'call': {
      const fn = handlers.onCall;
      return fn ? () => fn(row.phone) : undefined;
    }
    case 'sms': {
      const fn = handlers.onSms;
      return fn ? () => fn(row.phone) : undefined;
    }
    case 'preview': {
      const fn = handlers.onPreview;
      const url = row.url;
      return fn && url ? () => fn(url) : undefined;
    }
    case 'download': {
      const fn = handlers.onDownload;
      const url = row.url;
      return fn && url ? () => fn(url) : undefined;
    }
    default:
      return undefined;
  }
}

/** 画一个行内动作按钮 */
function buildActionButton(
  key: CustomerDetailActionKey,
  row: CustomerDetailActionRow,
  handlers: CustomerDetailHandlers
): ReturnType<typeof h> | null {
  const onClick = resolveHandler(key, row, handlers);
  if (!onClick) return null;
  return h(NButton, { size: 'tiny', text: true, type: 'primary', onClick }, { default: () => ACTION_LABEL[key] });
}

/**
 * 行内动作列。
 *
 * 20261029-chenweihua：没有对应回调的动作直接不画 ——
 * 给一个点了没反应的死按钮比不给更糟。
 */
export function buildActionColumn(
  keys: readonly CustomerDetailActionKey[],
  handlers: CustomerDetailHandlers
): { title: string; key: string; width: number; fixed: 'right'; render: (row: CustomerDetailActionRow) => unknown } {
  return {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render: (row: CustomerDetailActionRow) =>
      keys
        .map(key => buildActionButton(key, row, handlers))
        .filter((item): item is NonNullable<typeof item> => item !== null)
  };
}

/** 商机记录列（原型：商机标题 / 预计销售金额 / 预计签单日期 / 销售阶段 / 成交机率 / 商机来源 / 操作） */
export function buildOpportunityColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmOpportunity> {
  return [
    { title: '商机标题', key: 'oppName', minWidth: 200, ellipsis: { tooltip: true } },
    { title: '预计销售金额', key: 'amount', width: 140, render: (row: CrmOpportunity) => formatCrmMoney(row.amount) },
    {
      title: '预计签单日期',
      key: 'expectedCloseDate',
      width: 130,
      render: (row: CrmOpportunity) => formatCrmDate(row.expectedCloseDate)
    },
    {
      title: '销售阶段',
      key: 'stage',
      width: 110,
      render: (row: CrmOpportunity) => crmLabel(CRM_OPPORTUNITY_STAGE_LABEL, row.stage)
    },
    {
      title: '成交机率',
      key: 'probability',
      width: 100,
      render: (row: CrmOpportunity) => `${row.probability ?? 0}%`
    },
    {
      title: '商机来源',
      key: 'source',
      width: 110,
      render: (row: CrmOpportunity) => crmLabel(CRM_CUSTOMER_SOURCE_LABEL, row.source)
    },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.opportunity, handlers) as DataTableColumns<CrmOpportunity>[number]
  ];
}

/** 订单记录列（原型：订单标题 / 订单总金额 / 审批状态 / 已回款金额 / 已开票金额 / 创建时间 / 操作） */
export function buildOrderColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmOrder> {
  return [
    { title: '订单标题', key: 'orderName', minWidth: 200, ellipsis: { tooltip: true } },
    { title: '订单总金额', key: 'amount', width: 140, render: (row: CrmOrder) => formatCrmMoney(row.amount) },
    {
      title: '审批状态',
      key: 'orderStatus',
      width: 110,
      render: (row: CrmOrder) => crmLabel(CRM_ORDER_STATUS_LABEL, row.orderStatus)
    },
    { title: '已回款金额', key: 'paidAmount', width: 130, render: (row: CrmOrder) => formatCrmMoney(row.paidAmount) },
    {
      title: '已开票金额',
      key: 'invoicedAmount',
      width: 130,
      render: (row: CrmOrder) => formatCrmMoney(row.invoicedAmount)
    },
    { title: '创建时间', key: 'createTime', width: 170, render: (row: CrmOrder) => formatCrmDateTime(row.createTime) },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.order, handlers) as DataTableColumns<CrmOrder>[number]
  ];
}

/** 任务记录列（原型：开始时间 / 任务标题 / 负责人员 / 任务状态 / 紧要程度 / 操作） */
export function buildTaskColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmTask> {
  return [
    { title: '开始时间', key: 'startTime', width: 170, render: (row: CrmTask) => formatCrmDateTime(row.startTime) },
    { title: '任务标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
    { title: '负责人员', key: 'ownerName', width: 120, render: (row: CrmTask) => formatCrmText(row.ownerName) },
    {
      title: '任务状态',
      key: 'status',
      width: 110,
      render: (row: CrmTask) => crmLabel(CRM_TASK_STATUS_LABEL, row.status)
    },
    // 20261029-chenweihua：任务表没有紧要程度列，列位保留并显示「—」（后端待补字段）
    { title: '紧要程度', key: 'priority', width: 110, render: () => '—' },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.task, handlers) as DataTableColumns<CrmTask>[number]
  ];
}

/** 工单记录列（原型：工单编号 / 工单标题 / 发起人员 / 处理人员 / 发起时间 / 工单状态 / 评论记录 / 操作） */
export function buildWorkOrderColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmWorkOrder> {
  return [
    { title: '工单编号', key: 'orderNo', width: 170 },
    { title: '工单标题', key: 'title', minWidth: 180, ellipsis: { tooltip: true } },
    {
      title: '发起人员',
      key: 'creatorName',
      width: 110,
      render: (row: CrmWorkOrder) => formatCrmText(row.creatorName)
    },
    {
      title: '处理人员',
      key: 'handlerName',
      width: 110,
      render: (row: CrmWorkOrder) => formatCrmText(row.handlerName)
    },
    {
      title: '发起时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmWorkOrder) => formatCrmDateTime(row.createTime)
    },
    {
      title: '工单状态',
      key: 'status',
      width: 110,
      render: (row: CrmWorkOrder) => crmLabel(CRM_WORK_ORDER_STATUS_LABEL, row.status)
    },
    // 20261029-chenweihua：工单没有评论表，列位保留并显示「—」（后端待补数据源）
    { title: '评论记录', key: 'comments', width: 100, render: () => '—' },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.workOrder, handlers) as DataTableColumns<CrmWorkOrder>[number]
  ];
}

/** 发票记录列（原型：开票日期 / 开票金额 / 发票类型 / 发票经手人 / 录入时间 / 关联订单 / 操作） */
export function buildInvoiceColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmInvoice> {
  return [
    { title: '开票日期', key: 'invoiceDate', width: 130, render: (row: CrmInvoice) => formatCrmDate(row.invoiceDate) },
    { title: '开票金额', key: 'amount', width: 140, render: (row: CrmInvoice) => formatCrmMoney(row.amount) },
    {
      title: '发票类型',
      key: 'invoiceType',
      width: 130,
      render: (row: CrmInvoice) => crmLabel(CRM_INVOICE_TYPE_LABEL, row.invoiceType)
    },
    { title: '发票经手人', key: 'ownerName', width: 120, render: (row: CrmInvoice) => formatCrmText(row.ownerName) },
    {
      title: '录入时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmInvoice) => formatCrmDateTime(row.createTime)
    },
    { title: '关联订单', key: 'orderNo', width: 170, render: (row: CrmInvoice) => formatCrmText(row.orderNo) },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.invoice, handlers) as DataTableColumns<CrmInvoice>[number]
  ];
}

/** 退款记录列（原型：退款编号 / 退款金额 / 退款方式 / 退款日期 / 创建时间 / 关联订单 / 操作） */
export function buildRefundColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmRefund> {
  return [
    { title: '退款编号', key: 'refundNo', width: 170 },
    { title: '退款金额', key: 'amount', width: 140, render: (row: CrmRefund) => formatCrmMoney(row.amount) },
    // 20261029-chenweihua：退款单没有退款方式列（后端包 BP-11），列位保留并显示「—」
    { title: '退款方式', key: 'method', width: 110, render: () => '—' },
    { title: '退款日期', key: 'refundDate', width: 130, render: (row: CrmRefund) => formatCrmDate(row.refundDate) },
    { title: '创建时间', key: 'createTime', width: 170, render: (row: CrmRefund) => formatCrmDateTime(row.createTime) },
    { title: '关联订单', key: 'orderNo', width: 170, render: (row: CrmRefund) => formatCrmText(row.orderNo) },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.refund, handlers) as DataTableColumns<CrmRefund>[number]
  ];
}

/** 费用记录列（原型：费用名称 / 费用金额 / 费用类型 / 发生时间 / 报销状态 / 负责人员 / 操作） */
export function buildExpenseColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmExpense> {
  return [
    // 20261029-chenweihua：费用单没有费用名称列（后端包 BP-11），列位保留并显示「—」
    { title: '费用名称', key: 'expenseName', width: 180, render: () => '—' },
    { title: '费用金额', key: 'amount', width: 140, render: (row: CrmExpense) => formatCrmMoney(row.amount) },
    {
      title: '费用类型',
      key: 'expenseType',
      width: 120,
      render: (row: CrmExpense) => crmLabel(CRM_EXPENSE_TYPE_LABEL, row.expenseType)
    },
    { title: '发生时间', key: 'expenseDate', width: 130, render: (row: CrmExpense) => formatCrmDate(row.expenseDate) },
    {
      title: '报销状态',
      key: 'status',
      width: 110,
      render: (row: CrmExpense) => crmLabel(CRM_EXPENSE_STATUS_LABEL, row.status)
    },
    { title: '负责人员', key: 'ownerName', width: 120, render: (row: CrmExpense) => formatCrmText(row.ownerName) },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.expense, handlers) as DataTableColumns<CrmExpense>[number]
  ];
}

/** 联系人记录列（原型：联系人姓名 / 手机号码 / 角色 / 部门职务 / 生日 / 操作） */
export function buildContactColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmContact> {
  return [
    { title: '联系人姓名', key: 'contactName', width: 120 },
    { title: '手机号码', key: 'phone', width: 140, render: (row: CrmContact) => formatCrmText(row.phone) },
    { title: '角色', key: 'role', width: 110, render: (row: CrmContact) => formatCrmText(row.role) },
    { title: '部门职务', key: 'position', width: 130, render: (row: CrmContact) => formatCrmText(row.position) },
    { title: '生日', key: 'birthday', width: 120, render: (row: CrmContact) => formatCrmDate(row.birthday) },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.contact, handlers) as DataTableColumns<CrmContact>[number]
  ];
}

/** 联系记录列（原型概况信息里的「电话记录」口径） */
export function buildCallColumns(handlers: CustomerDetailHandlers): DataTableColumns<CrmCallRecord> {
  return [
    { title: '通话号码', key: 'calleePhone', width: 150 },
    {
      title: '通话方向',
      key: 'direction',
      width: 100,
      render: (row: CrmCallRecord) => crmLabel(CRM_CALL_DIRECTION_LABEL, row.direction)
    },
    { title: '通话时长', key: 'duration', width: 100, render: (row: CrmCallRecord) => `${row.duration ?? 0}秒` },
    {
      title: '通话状态',
      key: 'status',
      width: 100,
      render: (row: CrmCallRecord) => crmLabel(CRM_CALL_STATUS_LABEL, row.status)
    },
    { title: '通话时间', key: 'callTime', width: 170, render: (row: CrmCallRecord) => formatCrmDateTime(row.callTime) },
    { title: '记录人', key: 'createBy', width: 110, render: (row: CrmCallRecord) => formatCrmText(row.createBy) },
    buildActionColumn(CUSTOMER_DETAIL_ACTION_KEYS.call, handlers) as DataTableColumns<CrmCallRecord>[number]
  ];
}
