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
  CrmPaymentMethod,
  CrmPaymentPlanQuery,
  CrmPaymentPlanStatus,
  CrmPaymentQuery,
  CrmRefundQuery,
  CrmReimbursementQuery
} from '@/types/api/cmrs';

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
 * 后端不支持的：**审批完成时间**与**审批提交时间**（fe_crm_payment 没有这两个时间列）、
 * **回款类型**（没有该字段）、**订单所属部门**（没有 dept_id 列）、**逾期状态**（没有该字段）。
 */
export interface PaymentFilters {
  keyword: string;
  status: CrmFinanceDocStatus | null;
  method: CrmPaymentMethod | null;
  /** 逾期状态：后端暂无字段（BP 包补） */
  overdueStatus: string | null;
  /** 回款日期（高级搜索位）：后端支持 */
  dateRange: FinanceDateRange;
  /** 订单所属人员：后端按 owner_id 过滤，可用于「订单所属人员」 */
  ownerId: string | null;
  /** 订单所属部门：后端无 dept_id 列（BP 包补） */
  deptId: string | null;
  /** 回款类型：后端无该字段（BP 包补） */
  paymentType: string | null;
  /** 审批完成时间：后端无该列（BP 包补） */
  approveFinishRange: FinanceDateRange;
  /** 审批提交时间：后端无该列（BP 包补） */
  submitDateRange: FinanceDateRange;
}

/**
 * 回款计划筛选（原型《回款计划》）。
 *
 * 20261027-chenweihua：搜索关键词 / 回款状态 / 计划回款日期 / 订单所属人员 / 订单所属部门。
 * 后端不支持的只有「订单所属部门」（fe_crm_payment_plan 无 dept_id 列）。
 */
export interface PaymentPlanFilters {
  keyword: string;
  status: CrmPaymentPlanStatus | null;
  /** 计划回款日期：后端支持 */
  dateRange: FinanceDateRange;
  /** 订单所属人员：后端按 owner_id 过滤 */
  ownerId: string | null;
  /** 订单所属部门：后端无 dept_id 列（BP 包补） */
  deptId: string | null;
}

/**
 * 发票筛选（原型《发票管理》）。
 *
 * 20261027-chenweihua：搜索关键词 / 开票日期 / 票据类型 / 订单所属人员 / 发票经手人员。
 * - 「发票经手人员」落到 owner_id，后端支持；
 * - 「订单所属人员」要按**订单**的负责人过滤，后端只有发票自己的 owner_id，
 *   没有「按订单负责人过滤」的入参 —— 页面上标为后端暂未接入。
 */
export interface InvoiceFilters {
  keyword: string;
  invoiceType: CrmInvoiceType | null;
  /** 开票日期：后端支持 */
  dateRange: FinanceDateRange;
  /** 发票经手人员：后端按 owner_id 过滤 */
  ownerId: string | null;
  /** 订单所属人员：后端无对应入参（BP 包补） */
  orderOwnerId: string | null;
}

/**
 * 费用筛选（原型《费用管理》）。
 *
 * 20261027-chenweihua：搜索关键词 / 发生时间 / 费用类型 / 负责人员 / 报销状态 ——
 * 这五个筛选位后端**全部支持**，是财务域里后端最齐的一个页面。
 */
export interface ExpenseFilters {
  keyword: string;
  expenseType: CrmExpenseType | null;
  status: CrmExpenseStatus | null;
  /** 发生时间：后端支持 */
  dateRange: FinanceDateRange;
  /** 负责人员：后端按 owner_id 过滤 */
  ownerId: string | null;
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
 * 后端不支持的只有「提交时间」（fe_crm_refund 无 apply_time 列）。
 */
export interface RefundFilters {
  keyword: string;
  status: CrmFinanceDocStatus | null;
  /** 退款日期：后端支持 */
  dateRange: FinanceDateRange;
  /** 负责人员：后端按 owner_id 过滤 */
  ownerId: string | null;
  /** 提交时间：后端无该列（BP 包补） */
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
 * 回款单查询参数。
 *
 * 20261027-chenweihua：只有后端真有入参的条件才往下传 ——
 * 把审批完成时间、回款类型这类后端不认的字段塞进 query，
 * 后端要么忽略要么报错，用户看到的都是「筛了没反应」，比不传更难查。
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
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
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
