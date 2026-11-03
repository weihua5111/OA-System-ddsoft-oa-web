/**
 * 财务域列表筛选模型与查询参数构造
 *
 * 20261026-chenweihua：六个财务页面的筛选位几乎同构（关键字 / 状态 / 日期区间），
 * 差别只在「状态」枚举与日期语义，所以转换逻辑收在这里 ——
 * 各页面各拼一次参数，早晚会漏掉一个字段，表现为「下拉选了但筛不出来」且极难定位。
 *
 * 20261027-chenweihua：筛选位按**原型逐页对齐**重排过一次 ——
 * 原来六个页面共用一套「关键字 / 客户 / 状态 / 日期」的字段，
 * 与原型《回款管理》《回款计划》《发票管理》《费用管理》《退款管理》《全部报销单》
 * 的实际筛选位并不一致（例如回款计划原型要的是「订单所属人员 + 订单所属部门」，
 * 原来给的是「客户名称」）。现在每个页面的筛选模型独立，名字与原型一致。
 *
 * 20261027-chenweihua：**后端没有的筛选位也保留在模型里**，但标了注释说明。
 * 保留是为了结构 1:1（页面上控件齐全），注释是为了不让后来的人以为它已经生效 ——
 * 页面上这些控件会显示「后端暂未接入」标记，行为是禁用。
 */
import type {
  CrmExpenseQuery,
  CrmExpenseStatus,
  CrmExpenseType,
  CrmFinanceDocStatus,
  CrmInvoiceQuery,
  CrmInvoiceType,
  CrmOverdueStatus,
  CrmPaymentMethod,
  CrmPaymentPlanQuery,
  CrmPaymentPlanStatus,
  CrmPaymentQuery,
  CrmPaymentType,
  CrmRefundQuery,
  CrmReimbursementQuery
} from '@/types/api/crms';

/** 日期区间（yyyy-MM-dd ~ yyyy-MM-dd） */
export type FinanceDateRange = [string, string] | null;

/**
 * 回款单筛选（原型《回款管理》）。
 *
 * 20261027-chenweihua：
 * - 主筛选行 = 搜索关键词 / 审批状态 / 审批完成时间 / 付款方式 / 逾期状态；
 * - 高级搜索面板 = 搜索关键词 / 订单所属人员 / 回款日期 / 审批状态 / 回款类型 /
 *   付款方式 / 审批完成时间 / 逾期状态 / 订单所属部门 / 审批提交时间。
 * 两者共用同一份筛选状态（一个字段只能有一个区间），所以合成一个模型。
 *
 * 20261030-chenweihua（BP-11）：这十个条件**后端现在全部支持** ——
 * 回款类型 / 逾期状态 / 订单所属部门 / 审批提交时间 / 审批完成时间
 * 分别落到 payment_type、订单级逾期聚合、dept_id、apply_time、approve_time。
 */
export interface PaymentFilters {
  keyword: string;
  status: CrmFinanceDocStatus | null;
  method: CrmPaymentMethod | null;
  /** 逾期状态：normal 正常 / overdue 逾期 */
  overdueStatus: CrmOverdueStatus | null;
  /** 回款日期（高级搜索位）：后端按 payment_date 过滤 */
  dateRange: FinanceDateRange;
  /** 订单所属人员：后端按 owner_id 过滤，可用于「订单所属人员」 */
  ownerId: string | null;
  /** 订单所属部门：后端按 dept_id 过滤 */
  deptId: string | null;
  /** 回款类型：full 全款 / partial 部分回款 */
  paymentType: CrmPaymentType | null;
  /** 审批完成时间：后端按 approve_time 过滤 */
  approveFinishRange: FinanceDateRange;
  /** 审批提交时间：后端按 apply_time 过滤 */
  submitDateRange: FinanceDateRange;
}

/**
 * 回款计划筛选（原型《回款计划》）。
 *
 * 20261027-chenweihua：搜索关键词 / 回款状态 / 计划回款日期 / 订单所属人员 / 订单所属部门。
 * 20261030-chenweihua（BP-11）：「订单所属部门」现在也支持了 —— 后端补了 dept_id 列。
 */
export interface PaymentPlanFilters {
  keyword: string;
  status: CrmPaymentPlanStatus | null;
  /** 计划回款日期：后端支持 */
  dateRange: FinanceDateRange;
  /** 订单所属人员：后端按 owner_id 过滤 */
  ownerId: string | null;
  /** 订单所属部门：后端按 dept_id 过滤 */
  deptId: string | null;
}

/**
 * 发票筛选（原型《发票管理》）。
 *
 * 20261027-chenweihua：搜索关键词 / 开票日期 / 票据类型 / 订单所属人员 / 发票经手人员。
 * 20261030-chenweihua（BP-11）：「订单所属人员」现在也支持了 ——
 * 后端补了 order_owner_id 入参与 order_owner_name 回填。
 */
export interface InvoiceFilters {
  keyword: string;
  invoiceType: CrmInvoiceType | null;
  /** 开票日期：后端支持 */
  dateRange: FinanceDateRange;
  /** 发票经手人员：后端按 owner_id 过滤 */
  ownerId: string | null;
  /** 订单所属人员：后端按 order_owner_id 过滤 */
  orderOwnerId: string | null;
}

/**
 * 费用筛选（原型《费用管理》）。
 *
 * 20261027-chenweihua：搜索关键词 / 发生时间 / 费用类型 / 负责人员 / 报销状态 ——
 * 这五个筛选位后端**全部支持**，是财务域里后端最齐的一个页面。
 * 20261030-chenweihua（BP-11）：另加了「费用名称」（后端按 expense_name 模糊匹配）。
 */
export interface ExpenseFilters {
  keyword: string;
  expenseType: CrmExpenseType | null;
  status: CrmExpenseStatus | null;
  /** 发生时间：后端支持 */
  dateRange: FinanceDateRange;
  /** 负责人员：后端按 owner_id 过滤 */
  ownerId: string | null;
  /** 费用名称：后端按 expense_name 模糊匹配（20261030-chenweihua（BP-11）） */
  expenseName: string | null;
  /**
   * 关联客户 / 关联商机：隐含筛选位。
   *
   * 20261027-chenweihua：原型的筛选行里没有这两个控件，但费用页支持从商机页
   * 「添加费用」深链进来，那时要按商机过滤 —— 所以这两个字段留在模型里，
   * 只在深链进来时被写入，筛选行不露出。
   */
  customerId: string | null;
  opportunityId: string | null;
}

/**
 * 退款单筛选（原型《退款管理》）。
 *
 * 20261027-chenweihua：搜索关键词 / 退款日期 / 负责人员 / 提交时间 / 审批状态。
 * 20261030-chenweihua（BP-11）：「提交时间」现在也支持了 —— 后端补了 apply_time 列。
 */
export interface RefundFilters {
  keyword: string;
  status: CrmFinanceDocStatus | null;
  /** 退款日期：后端支持 */
  dateRange: FinanceDateRange;
  /** 负责人员：后端按 owner_id 过滤 */
  ownerId: string | null;
  /** 提交时间：后端按 apply_time 过滤 */
  submitDateRange: FinanceDateRange;
}

/**
 * 报销单筛选（原型《全部报销单》）。
 *
 * 20261027-chenweihua：搜索关键词 / 提交时间 / 审批状态 / 报销人员 / 报销部门 ——
 * 五个筛选位后端**全部支持**（报销单有 dept_id 与 applicant_id 两列）。
 */
export interface ReimbursementFilters {
  keyword: string;
  status: CrmFinanceDocStatus | null;
  /** 提交时间：后端按 apply_time 过滤 */
  dateRange: FinanceDateRange;
  /** 报销人员：后端按 applicant_id 过滤 */
  applicantId: string | null;
  /** 报销部门：后端按 dept_id 过滤 */
  deptId: string | null;
}

/* ------------------------------------------------------------------ */
/* 空筛选态                                                            */
/* ------------------------------------------------------------------ */

export function createPaymentFilters(): PaymentFilters {
  return {
    keyword: '',
    status: null,
    method: null,
    overdueStatus: null,
    dateRange: null,
    ownerId: null,
    deptId: null,
    paymentType: null,
    approveFinishRange: null,
    submitDateRange: null
  };
}

export function createPaymentPlanFilters(): PaymentPlanFilters {
  return { keyword: '', status: null, dateRange: null, ownerId: null, deptId: null };
}

export function createInvoiceFilters(): InvoiceFilters {
  return { keyword: '', invoiceType: null, dateRange: null, ownerId: null, orderOwnerId: null };
}

export function createExpenseFilters(): ExpenseFilters {
  return {
    keyword: '',
    expenseType: null,
    status: null,
    dateRange: null,
    ownerId: null,
    expenseName: null,
    customerId: null,
    opportunityId: null
  };
}

export function createRefundFilters(): RefundFilters {
  return { keyword: '', status: null, dateRange: null, ownerId: null, submitDateRange: null };
}

export function createReimbursementFilters(): ReimbursementFilters {
  return { keyword: '', status: null, dateRange: null, applicantId: null, deptId: null };
}

/** 分页入参（六个页面共用） */
export interface FinancePageInput {
  pageNum: number;
  pageSize: number;
}

/* ------------------------------------------------------------------ */
/* 查询参数构造                                                        */
/* ------------------------------------------------------------------ */

/**
 * 日期区间 → 后端的时间戳入参（左闭 00:00:00，右闭 23:59:59）。
 *
 * 20261030-chenweihua（BP-11）：后端这些列是 timestamp，
 * 查询参数是 LocalDateTime —— Spring 只认 ISO 的 `2026-10-01T00:00:00`，
 * 传 `2026-10-01 00:00:00`（空格分隔）会直接 400。
 */
function toTimestampRange(range: FinanceDateRange): { start: string; end: string } | null {
  if (!range) return null;
  return { start: `${range[0]}T00:00:00`, end: `${range[1]}T23:59:59` };
}

/**
 * 回款单查询参数。
 *
 * 20261027-chenweihua：只有后端真有入参的条件才往下传 ——
 * 把审批完成时间、回款类型这类后端不认的字段塞进 query，
 * 后端要么忽略要么报错，用户看到的都是「筛了没反应」，比不传更难查。
 *
 * 20261030-chenweihua（BP-11）：十个条件后端现在全部支持，筛选位不再是摆设。
 */
export function buildPaymentQuery(filters: PaymentFilters, page: FinancePageInput): CrmPaymentQuery {
  const query: CrmPaymentQuery = {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  if (filters.method) query.method = filters.method;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.deptId) query.deptId = filters.deptId;
  if (filters.paymentType) query.paymentType = filters.paymentType;
  if (filters.overdueStatus) query.overdueStatus = filters.overdueStatus;
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
  }
  const approveRange = toTimestampRange(filters.approveFinishRange);
  if (approveRange) {
    query.approveTimeStart = approveRange.start;
    query.approveTimeEnd = approveRange.end;
  }
  const submitRange = toTimestampRange(filters.submitDateRange);
  if (submitRange) {
    query.applyTimeStart = submitRange.start;
    query.applyTimeEnd = submitRange.end;
  }
  return query;
}

/** 回款计划查询参数：日期语义是「计划回款日期」 */
export function buildPaymentPlanQuery(filters: PaymentPlanFilters, page: FinancePageInput): CrmPaymentPlanQuery {
  const query: CrmPaymentPlanQuery = {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.deptId) query.deptId = filters.deptId;
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
  }
  return query;
}

/** 退款单查询参数：日期语义是「退款日期」 */
export function buildRefundQuery(filters: RefundFilters, page: FinancePageInput): CrmRefundQuery {
  const query: CrmRefundQuery = {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
  }
  const submitRange = toTimestampRange(filters.submitDateRange);
  if (submitRange) {
    query.applyTimeStart = submitRange.start;
    query.applyTimeEnd = submitRange.end;
  }
  return query;
}

/** 发票查询参数：日期语义是「开票日期」 */
export function buildInvoiceQuery(filters: InvoiceFilters, page: FinancePageInput): CrmInvoiceQuery {
  const query: CrmInvoiceQuery = {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.invoiceType) query.invoiceType = filters.invoiceType;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.orderOwnerId) query.orderOwnerId = filters.orderOwnerId;
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
  }
  return query;
}

/** 费用查询参数：日期语义是「费用发生日期」 */
export function buildExpenseQuery(filters: ExpenseFilters, page: FinancePageInput): CrmExpenseQuery {
  const query: CrmExpenseQuery = {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.expenseType) query.expenseType = filters.expenseType;
  if (filters.status) query.status = filters.status;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.expenseName) query.expenseName = filters.expenseName;
  if (filters.customerId) query.customerId = filters.customerId;
  if (filters.opportunityId) query.opportunityId = filters.opportunityId;
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
  }
  return query;
}

/** 报销单查询参数：日期语义是「申请时间」 */
export function buildReimbursementQuery(filters: ReimbursementFilters, page: FinancePageInput): CrmReimbursementQuery {
  const query: CrmReimbursementQuery = {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  if (filters.applicantId) query.applicantId = filters.applicantId;
  if (filters.deptId) query.deptId = filters.deptId;
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
  }
  return query;
}
