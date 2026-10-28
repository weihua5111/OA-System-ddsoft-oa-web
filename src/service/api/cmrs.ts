/**
 * CMR 客户关系管理中台 —— 前端唯一数据出口
 *
 * 20261026-chenweihua（与 docs/20261026-CMR模块-前后端对接契约.md 对齐）：
 * - 全部接口走 `src/service/request` 的 `request`，**不新建 axios 实例**（规范 §1.2）。
 * - **不挂 mock 开关**：静默回退假数据会掩盖真实鉴权/接口错误，联调时无法定位；
 *   后端报错必须原样冒出来。
 * - 通用 CRUD 由 `createCrudApi` 工厂生成，保证 27 个资源的接口形状完全一致，
 *   也保证新增资源时不会出现「有的资源是 /page 有的不是」这种分叉。
 */
import dayjs from 'dayjs';
import { request as flatRequest } from '@/service/request';
import type {
  CrmApproval,
  CrmApprovalActionCmd,
  CrmApprovalCmd,
  CrmApprovalQuery,
  CrmCallRecord,
  CrmCallRecordCmd,
  CrmCallRecordQuery,
  CrmCampaign,
  CrmCampaignCmd,
  CrmCampaignQuery,
  CrmCompetitor,
  CrmCompetitorCmd,
  CrmCompetitorQuery,
  CrmContact,
  CrmContactCmd,
  CrmContactQuery,
  CrmCustomer,
  CrmCustomerBatchCmd,
  CrmCustomerCare,
  CrmCustomerCareCmd,
  CrmCustomerCareQuery,
  CrmCustomerCmd,
  CrmCustomerMergeCmd,
  CrmCustomerQuery,
  CrmCustomerStatVO,
  CrmCustomerTransferCmd,
  CrmDashboardVO,
  CrmEmailTask,
  CrmEmailTaskCmd,
  CrmEmailTaskQuery,
  CrmExpense,
  CrmExpenseCmd,
  CrmExpenseQuery,
  CrmExportRecord,
  CrmExportRecordCmd,
  CrmExportRecordQuery,
  CrmExportTask,
  CrmExportTaskCmd,
  CrmFollowup,
  CrmFollowupCmd,
  CrmFollowupQuery,
  CrmForecastVO,
  CrmFunnelVO,
  CrmImportRecord,
  CrmImportRecordCmd,
  CrmImportRecordQuery,
  CrmInvoice,
  CrmInvoiceCmd,
  CrmInvoiceQuery,
  CrmLead,
  CrmLeadCmd,
  CrmLeadQuery,
  CrmMassSendAuditCmd,
  CrmOpportunity,
  CrmOpportunityCmd,
  CrmOpportunityQuery,
  CrmOrder,
  CrmOrderCmd,
  CrmOrderQuery,
  CrmPageResult,
  CrmPayment,
  CrmPaymentCmd,
  CrmPaymentPlan,
  CrmPaymentPlanCmd,
  CrmPaymentPlanQuery,
  CrmPaymentQuery,
  CrmPerformanceVO,
  CrmRankVO,
  CrmRefund,
  CrmRefundCmd,
  CrmRefundQuery,
  CrmReimbursement,
  CrmReimbursementCmd,
  CrmReimbursementQuery,
  CrmReportVO,
  CrmSchedule,
  CrmScheduleCmd,
  CrmScheduleQuery,
  CrmSmsRecord,
  CrmSmsRecordCmd,
  CrmSmsRecordQuery,
  CrmSmsTask,
  CrmSmsTaskCmd,
  CrmSmsTaskQuery,
  CrmSummaryVO,
  CrmTarget,
  CrmTargetCmd,
  CrmTargetQuery,
  CrmTask,
  CrmTaskCmd,
  CrmTaskQuery,
  CrmWorkOrder,
  CrmWorkOrderCmd,
  CrmWorkOrderQuery,
  CrmWorkReport,
  CrmWorkReportCmd,
  CrmWorkReportQuery
} from '@/types/api/cmrs';

/**
 * 解包后的请求函数。
 *
 * 20261026-chenweihua：`request` 由 createFlatRequest 创建，成功与失败都 resolve 成
 * `{ data, error, response }` 包装对象（仅业务 code 非 0/200 才 re-throw）。
 * 直接把包装对象当业务数据用会让所有字段变 undefined —— 列表恒空、新建后回显垃圾。
 * 故在此一次性解包：error 非空即抛出，成功时只返回内层 data。
 */
async function request<T = unknown>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/* ============================ 日期归一 ============================ */

/** 需要归一为 `yyyy-MM-dd HH:mm:ss` 的字段（后端 LocalDateTime 严格按此格式反序列化） */
const DATETIME_FIELDS = new Set([
  'lastFollowupTime',
  'nextFollowupTime',
  'convertTime',
  'followTime',
  'applyTime',
  'approveTime',
  'startTime',
  'endTime',
  'finishTime',
  'deadline',
  'submitTime',
  'auditTime',
  'sendTime',
  'callTime',
  'importTime',
  'exportTime'
]);

/** 需要归一为 `yyyy-MM-dd` 的字段（后端 LocalDate） */
const DATE_FIELDS = new Set([
  'establishDate',
  'protectExpireDate',
  'expectedCloseDate',
  'actualCloseDate',
  'orderDate',
  'deliveryDate',
  'planDate',
  'paymentDate',
  'refundDate',
  'invoiceDate',
  'expenseDate',
  'birthday',
  'periodStart',
  'periodEnd'
]);

/**
 * 单值归一。
 *
 * 20261026-chenweihua：前端 NDatePicker 的 `value-format="yyyy-MM-dd"` 只产出纯日期串，
 * 而后端 Jackson 严格按 `yyyy-MM-dd HH:mm:ss` 解析 LocalDateTime，纯日期串会被判非法 → HTTP 400。
 * 这里统一补齐，避免每个页面各写一遍（collab-task 已踩过这个坑）。
 */
function normalizeValue(key: string, value: unknown): unknown {
  if (value === null || value === undefined || value === '') return value;

  if (DATETIME_FIELDS.has(key)) {
    if (typeof value === 'number') return dayjs(value).format('YYYY-MM-DD HH:mm:ss');
    if (typeof value === 'string') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value} 00:00:00`;
      const parsed = dayjs(value);
      return parsed.isValid() ? parsed.format('YYYY-MM-DD HH:mm:ss') : value;
    }
    return value;
  }

  if (DATE_FIELDS.has(key)) {
    if (typeof value === 'number') return dayjs(value).format('YYYY-MM-DD');
    if (typeof value === 'string') {
      const parsed = dayjs(value);
      return parsed.isValid() ? parsed.format('YYYY-MM-DD') : value;
    }
    return value;
  }

  return value;
}

/** 浅层归一请求体：只处理顶层字段，嵌套结构（products/team 等）本身不含日期 */
function normalizeBody(body: unknown): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  const source = body as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  Object.keys(source).forEach(key => {
    result[key] = normalizeValue(key, source[key]);
  });
  return result;
}

/* ============================ 通用 CRUD 工厂 ============================ */

/**
 * 生成资源的标准 6 个接口。
 *
 * 20261026-chenweihua：接口形状由后端契约统一规定（契约 §4.2），
 * 用工厂生成而不是手写 27×6 个函数 —— 手写 162 个几乎一样的函数，
 * 一定会出现某个资源漏了 `/list` 或把 remove 写成 DELETE 的分叉。
 */
/**
 * 通用 CRUD 工厂。
 *
 * 20261026-chenweihua：泛型约束用 `object` 而不是 `Record<string, unknown>` ——
 * `Record<string, unknown>` 要求类型带索引签名，而 DTO 用 `interface` 声明
 * （interface 没有隐式索引签名），27 个资源的 Query 全部会报
 * 「does not satisfy the constraint 'Record<string, unknown>'」。
 */
function createCrudApi<T, Q extends object, C extends object>(res: string) {
  return {
    /** 分页列表 */
    page: (params?: Q) =>
      request<CrmPageResult<T>>({
        url: `/crm/${res}/page`,
        method: 'get',
        params: (params ?? {}) as Record<string, unknown>
      }),
    /** 全量列表（下拉选择用） */
    list: (params?: Q) =>
      request<T[]>({
        url: `/crm/${res}/list`,
        method: 'get',
        params: (params ?? {}) as Record<string, unknown>
      }),
    /** 详情 */
    detail: (id: string) => request<T>({ url: `/crm/${res}/${id}`, method: 'get' }),
    /** 新增，返回新 id（字符串） */
    create: (body: C) => request<string>({ url: `/crm/${res}`, method: 'post', data: normalizeBody(body) }),
    /** 修改 */
    update: (body: C) => request<undefined>({ url: `/crm/${res}/update`, method: 'post', data: normalizeBody(body) }),
    /** 删除（逻辑删除） */
    remove: (id: string) => request<undefined>({ url: `/crm/${res}/${id}/remove`, method: 'post' })
  };
}

/* ============================ 客户域 ============================ */

export const crmCustomerApi = createCrudApi<CrmCustomer, CrmCustomerQuery, CrmCustomerCmd>('customer');

/** 客户转移 */
export function transferCrmCustomer(id: string, body: CrmCustomerTransferCmd) {
  return request<undefined>({ url: `/crm/customer/${id}/transfer`, method: 'post', data: body });
}

/** 移入公海 */
export function moveCrmCustomerToPublic(id: string, reason?: string) {
  return request<undefined>({ url: `/crm/customer/${id}/to-public`, method: 'post', data: { reason } });
}

/** 从公海领取 */
export function claimCrmCustomer(id: string) {
  return request<undefined>({ url: `/crm/customer/${id}/claim`, method: 'post' });
}

/** 设为重点客户 / 取消重点 */
export function setCrmCustomerKey(id: string, isKey: boolean) {
  return request<undefined>({ url: `/crm/customer/${id}/key`, method: 'post', data: { isKey } });
}

/** 合并客户 */
export function mergeCrmCustomer(body: CrmCustomerMergeCmd) {
  return request<undefined>({ url: '/crm/customer/merge', method: 'post', data: body });
}

/** 批量编辑客户 */
export function batchUpdateCrmCustomer(body: CrmCustomerBatchCmd) {
  return request<undefined>({ url: '/crm/customer/batch', method: 'post', data: body });
}

export const crmLeadApi = createCrudApi<CrmLead, CrmLeadQuery, CrmLeadCmd>('lead');

/** 线索转客户，返回新客户 id */
export function convertCrmLead(id: string) {
  return request<string>({ url: `/crm/lead/${id}/convert`, method: 'post' });
}

/** 领取公共线索 */
export function claimCrmLead(id: string) {
  return request<undefined>({ url: `/crm/lead/${id}/claim`, method: 'post' });
}

/** 转移线索 */
export function transferCrmLead(id: string, body: CrmCustomerTransferCmd) {
  return request<undefined>({ url: `/crm/lead/${id}/transfer`, method: 'post', data: body });
}

export const crmContactApi = createCrudApi<CrmContact, CrmContactQuery, CrmContactCmd>('contact');

export const crmFollowupApi = createCrudApi<CrmFollowup, CrmFollowupQuery, CrmFollowupCmd>('followup');

/* ============================ 商机 / 订单 / 审批 ============================ */

export const crmOpportunityApi = createCrudApi<CrmOpportunity, CrmOpportunityQuery, CrmOpportunityCmd>('opportunity');

/** 转移商机 */
export function transferCrmOpportunity(id: string, body: CrmCustomerTransferCmd) {
  return request<undefined>({ url: `/crm/opportunity/${id}/transfer`, method: 'post', data: body });
}

/** 商机转订单，返回新订单 id */
export function convertCrmOpportunityToOrder(id: string) {
  return request<string>({ url: `/crm/opportunity/${id}/to-order`, method: 'post' });
}

export const crmOrderApi = createCrudApi<CrmOrder, CrmOrderQuery, CrmOrderCmd>('order');

/** 订单提交审批 */
export function submitCrmOrder(id: string) {
  return request<undefined>({ url: `/crm/order/${id}/submit`, method: 'post' });
}

/** 订单审批 */
export function approveCrmOrder(id: string, body: CrmApprovalActionCmd) {
  return request<undefined>({ url: `/crm/order/${id}/approve`, method: 'post', data: body });
}

export const crmApprovalApi = createCrudApi<CrmApproval, CrmApprovalQuery, CrmApprovalCmd>('approval');

/** 审批单审批 */
export function approveCrmApproval(id: string, body: CrmApprovalActionCmd) {
  return request<undefined>({ url: `/crm/approval/${id}/approve`, method: 'post', data: body });
}

/** 审批单撤销 */
export function revokeCrmApproval(id: string) {
  return request<undefined>({ url: `/crm/approval/${id}/revoke`, method: 'post' });
}

/* ============================ 财务域 ============================ */

export const crmPaymentPlanApi = createCrudApi<CrmPaymentPlan, CrmPaymentPlanQuery, CrmPaymentPlanCmd>('payment-plan');

/** 逾期回款计划 */
export function fetchOverdueCrmPaymentPlans() {
  return request<CrmPaymentPlan[]>({ url: '/crm/payment-plan/overdue', method: 'get' });
}

export const crmPaymentApi = createCrudApi<CrmPayment, CrmPaymentQuery, CrmPaymentCmd>('payment');

/** 回款单提交审批 */
export function submitCrmPayment(id: string) {
  return request<undefined>({ url: `/crm/payment/${id}/submit`, method: 'post' });
}

/** 回款单审批 */
export function approveCrmPayment(id: string, body: CrmApprovalActionCmd) {
  return request<undefined>({ url: `/crm/payment/${id}/approve`, method: 'post', data: body });
}

export const crmRefundApi = createCrudApi<CrmRefund, CrmRefundQuery, CrmRefundCmd>('refund');

/** 退款单提交审批 */
export function submitCrmRefund(id: string) {
  return request<undefined>({ url: `/crm/refund/${id}/submit`, method: 'post' });
}

/** 退款单审批 */
export function approveCrmRefund(id: string, body: CrmApprovalActionCmd) {
  return request<undefined>({ url: `/crm/refund/${id}/approve`, method: 'post', data: body });
}

export const crmInvoiceApi = createCrudApi<CrmInvoice, CrmInvoiceQuery, CrmInvoiceCmd>('invoice');

/** 作废发票 */
export function voidCrmInvoice(id: string) {
  return request<undefined>({ url: `/crm/invoice/${id}/void`, method: 'post' });
}

export const crmExpenseApi = createCrudApi<CrmExpense, CrmExpenseQuery, CrmExpenseCmd>('expense');

/** 费用关联报销单 */
export function reimburseCrmExpense(id: string, reimbursementId: string) {
  return request<undefined>({ url: `/crm/expense/${id}/reimburse`, method: 'post', data: { reimbursementId } });
}

export const crmReimbursementApi = createCrudApi<CrmReimbursement, CrmReimbursementQuery, CrmReimbursementCmd>(
  'reimbursement'
);

/** 报销单提交审批 */
export function submitCrmReimbursement(id: string) {
  return request<undefined>({ url: `/crm/reimbursement/${id}/submit`, method: 'post' });
}

/** 报销单审批 */
export function approveCrmReimbursement(id: string, body: CrmApprovalActionCmd) {
  return request<undefined>({ url: `/crm/reimbursement/${id}/approve`, method: 'post', data: body });
}

/* ============================ 工单 / 办公域 ============================ */

export const crmWorkOrderApi = createCrudApi<CrmWorkOrder, CrmWorkOrderQuery, CrmWorkOrderCmd>('work-order');

/** 完结工单 */
export function finishCrmWorkOrder(id: string, result?: string) {
  return request<undefined>({ url: `/crm/work-order/${id}/finish`, method: 'post', data: { result } });
}

/** 退回工单 */
export function returnCrmWorkOrder(id: string, remark?: string) {
  return request<undefined>({ url: `/crm/work-order/${id}/return`, method: 'post', data: { remark } });
}

/** 转他人处理 */
export function transferCrmWorkOrder(id: string, body: { handlerId: string; handlerName?: string; remark?: string }) {
  return request<undefined>({ url: `/crm/work-order/${id}/transfer`, method: 'post', data: body });
}

export const crmTaskApi = createCrudApi<CrmTask, CrmTaskQuery, CrmTaskCmd>('task');

/** 完成任务 */
export function finishCrmTask(id: string, result?: string) {
  return request<undefined>({ url: `/crm/task/${id}/finish`, method: 'post', data: { result } });
}

/** 取消任务 */
export function cancelCrmTask(id: string) {
  return request<undefined>({ url: `/crm/task/${id}/cancel`, method: 'post' });
}

export const crmScheduleApi = createCrudApi<CrmSchedule, CrmScheduleQuery, CrmScheduleCmd>('schedule');

/** 取消日程 */
export function cancelCrmSchedule(id: string) {
  return request<undefined>({ url: `/crm/schedule/${id}/cancel`, method: 'post' });
}

export const crmWorkReportApi = createCrudApi<CrmWorkReport, CrmWorkReportQuery, CrmWorkReportCmd>('work-report');

/* ============================ 营销域 ============================ */

export const crmTargetApi = createCrudApi<CrmTarget, CrmTargetQuery, CrmTargetCmd>('target');

export const crmCampaignApi = createCrudApi<CrmCampaign, CrmCampaignQuery, CrmCampaignCmd>('campaign');

/**
 * 营销活动状态流转。
 *
 * 20261026-chenweihua：状态必须放在 **body** 里 ——
 * 后端 `CampaignController.changeStatus` 是 `@RequestBody CampaignStatusCmd`，
 * 放 query string 会直接 400（Required request body is missing）。
 */
export function changeCrmCampaignStatus(id: string, status: string) {
  return request<undefined>({ url: `/crm/campaign/${id}/status`, method: 'post', data: { status } });
}

export const crmCompetitorApi = createCrudApi<CrmCompetitor, CrmCompetitorQuery, CrmCompetitorCmd>('competitor');

export const crmCustomerCareApi = createCrudApi<CrmCustomerCare, CrmCustomerCareQuery, CrmCustomerCareCmd>(
  'customer-care'
);

/**
 * 提交短信群发审核。
 *
 * 20261026-chenweihua：群发状态机是「未提交 → 待审核 → 待发送 → 已发送」，
 * 提交与审核是两个动作 —— 只有审核人点「审核通过」才会真的进入待发送。
 */
export function submitCrmSmsTask(id: string) {
  return request<undefined>({ url: `/crm/sms-task/${id}/submit`, method: 'post' });
}

/** 提交邮件群发审核 */
export function submitCrmEmailTask(id: string) {
  return request<undefined>({ url: `/crm/email-task/${id}/submit`, method: 'post' });
}

/** 撤销群发（待审核 / 待发送可撤销） */
export function revokeCrmSmsTask(id: string) {
  return request<undefined>({ url: `/crm/sms-task/${id}/revoke`, method: 'post' });
}

/** 撤销邮件群发 */
export function revokeCrmEmailTask(id: string) {
  return request<undefined>({ url: `/crm/email-task/${id}/revoke`, method: 'post' });
}

/** 客户关怀处理 */ export function handleCrmCustomerCare(
  id: string,
  body: { status: string; wishContent?: string | null; sendChannel?: string | null }
) {
  return request<undefined>({ url: `/crm/customer-care/${id}/handle`, method: 'post', data: body });
}

/* ============================ 群发 / 记录域 ============================ */

export const crmSmsTaskApi = createCrudApi<CrmSmsTask, CrmSmsTaskQuery, CrmSmsTaskCmd>('sms-task');

/** 短信群发审核 */
export function auditCrmSmsTask(id: string, body: CrmMassSendAuditCmd) {
  return request<undefined>({ url: `/crm/sms-task/${id}/audit`, method: 'post', data: body });
}

export const crmEmailTaskApi = createCrudApi<CrmEmailTask, CrmEmailTaskQuery, CrmEmailTaskCmd>('email-task');

/** 邮件群发审核 */
export function auditCrmEmailTask(id: string, body: CrmMassSendAuditCmd) {
  return request<undefined>({ url: `/crm/email-task/${id}/audit`, method: 'post', data: body });
}

export const crmCallRecordApi = createCrudApi<CrmCallRecord, CrmCallRecordQuery, CrmCallRecordCmd>('call-record');

export const crmSmsRecordApi = createCrudApi<CrmSmsRecord, CrmSmsRecordQuery, CrmSmsRecordCmd>('sms-record');

export const crmImportRecordApi = createCrudApi<CrmImportRecord, CrmImportRecordQuery, CrmImportRecordCmd>(
  'import-record'
);

export const crmExportRecordApi = createCrudApi<CrmExportRecord, CrmExportRecordQuery, CrmExportRecordCmd>(
  'export-record'
);

/**
 * 全量导出任务接口（原型「导出处理中」）
 *
 * 20261026-chenweihua：导出是异步任务，不是同步下载 ——
 * 后端建一条 processing 记录就返回 id，文件在后台生成，
 * 前端轮询 detail 看进度，到 100 才有「下载导出文件」。
 * 所以这三个方法不能并进 createCrudApi：crud 的 detail 走 GET /{id}，
 * 而「提交任务」是另一个动作（POST /export），语义也不同。
 */
export const crmExportApi = {
  /** 提交导出任务，立即返回导出记录 id */
  createTask(params: CrmExportTaskCmd) {
    return request<string>({ url: '/crm/export-record/export', method: 'post', data: params });
  },
  /** 查询导出任务进度 */
  detail(id: string) {
    return request<CrmExportTask>({ url: `/crm/export-record/${id}`, method: 'get' });
  },
  /** 下载导出文件的地址 */
  downloadUrl(id: string) {
    return `/crm/export-record/${id}/download`;
  }
};

/* ============================ 统计 ============================ */

/** 工作台概览 */
export function fetchCrmDashboard() {
  return request<CrmDashboardVO>({ url: '/crm/stat/dashboard', method: 'get' });
}

/** 销售漏斗 */
export function fetchCrmFunnel(params?: { dateStart?: string | null; dateEnd?: string | null }) {
  return request<CrmFunnelVO[]>({ url: '/crm/stat/funnel', method: 'get', params: params ?? {} });
}

/** 销售预测 */
export function fetchCrmForecast(params?: { year?: number | null }) {
  return request<CrmForecastVO[]>({ url: '/crm/stat/forecast', method: 'get', params: params ?? {} });
}

/** 业绩完成度 */
export function fetchCrmPerformance(params?: { year?: number | null; quarter?: number | null }) {
  return request<CrmPerformanceVO[]>({ url: '/crm/stat/performance', method: 'get', params: params ?? {} });
}

/** 销售排名 */
export function fetchCrmRank(params?: {
  dimension?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
}) {
  return request<CrmRankVO[]>({ url: '/crm/stat/rank', method: 'get', params: params ?? {} });
}

/**
 * 客户数据分析。
 *
 * 20261027-chenweihua：客户属性分析页要按维度分别取数并带上日期区间 ——
 * 后端 /crm/stat/customer 的 dateStart / dateEnd 落在客户创建时间上。
 */
export function fetchCrmCustomerStat(params?: {
  dimension?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
}) {
  return request<CrmCustomerStatVO[]>({ url: '/crm/stat/customer', method: 'get', params: params ?? {} });
}

/** 综合数据统计 */
export function fetchCrmSummary() {
  return request<CrmSummaryVO>({ url: '/crm/stat/summary', method: 'get' });
}

/**
 * 通用报表查询。
 *
 * 20261026-chenweihua：原型的报表页有 50 张上下，逐张建接口会让后端背 50 份重复代码。
 * 这里用「一个端点 + report key」：后端按 key 分派取数并回列定义，
 * 前端按 key 渲染 —— 报表页面的结构由 report key 决定，不由接口数量决定。
 */
export function fetchCrmReport(params: {
  report: string;
  /** 指标（个人排名 / 部门排名这类页面靠指标切列） */
  metric?: string | null;
  /** 统计维度（客户状态 / 客户来源 / 行业…） */
  dimension?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
  ownerId?: string | null;
  deptId?: string | null;
  pageNum?: number;
  pageSize?: number;
}) {
  return request<CrmReportVO>({ url: '/crm/stat/report', method: 'get', params: params as Record<string, unknown> });
}
