/**
 * CMR 客户关系管理中台 —— 前端唯一数据出口（与 docs/20261026-CMR模块-前后端对接契约.md 对齐）
 * 全部接口走 `src/service/request` 的 `request`，不新建 axios 实例（规范 §1.2）；不挂 mock 开关，
 * 静默回退假数据会掩盖真实鉴权/接口错误，后端报错必须原样冒出来。
 * 通用 CRUD 由 `createCrudApi` 工厂生成，保证各资源接口形状一致，不出现 /page 与 /list 的分叉。
 */
import dayjs from 'dayjs';
import { request as flatRequest } from '@/service/request';
import { assertUploadableFile } from '@/utils/upload-guard';
import type {
  CrmApproval,
  CrmApprovalActionCmd,
  CrmApprovalCmd,
  CrmApprovalQuery,
  CrmAttachment,
  CrmBizChangeLog,
  CrmBizComprehensiveVO,
  CrmBizGrowthVO,
  CrmBlessingConfig,
  CrmBlessingConfigCmd,
  CrmBlessingHoliday,
  CrmBlessingHolidayCmd,
  CrmBlessingHolidayQuery,
  CrmBlessingKind,
  CrmCallRecord,
  CrmCallRecordCmd,
  CrmCallRecordQuery,
  CrmCampaign,
  CrmCampaignCmd,
  CrmCampaignLog,
  CrmCampaignQuery,
  CrmCampaignSummaryCmd,
  CrmCommissionVO,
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
  CrmCustomerOwnership,
  CrmCustomerQuery,
  CrmCustomerStatVO,
  CrmCustomerTransferCmd,
  CrmDashboardBundleVO,
  CrmDashboardVO,
  CrmDataScope,
  CrmDealRateVO,
  CrmDocDetail,
  CrmEmailTask,
  CrmEmailTaskCmd,
  CrmEmailTaskQuery,
  CrmEmailTemplate,
  CrmEmailTemplateCmd,
  CrmEmailTemplateQuery,
  CrmEmployeePerformanceVO,
  CrmExpense,
  CrmExpenseCmd,
  CrmExpenseQuery,
  CrmExportRecord,
  CrmExportRecordCmd,
  CrmExportRecordQuery,
  CrmExportTask,
  CrmExportTaskCmd,
  CrmFinanceAnalysisVO,
  CrmFollowup,
  CrmFollowupCmd,
  CrmFollowupQuery,
  CrmForecastVO,
  CrmFunnelVO,
  CrmImportCommit,
  CrmImportModule,
  CrmImportPreview,
  CrmImportRecord,
  CrmImportRecordCmd,
  CrmImportRecordQuery,
  CrmImportTemplate,
  CrmInvoice,
  CrmInvoiceCmd,
  CrmInvoiceQuery,
  CrmLead,
  CrmLeadCmd,
  CrmLeadQuery,
  CrmMassSendAuditCmd,
  CrmOpLogQuery,
  CrmOpportunity,
  CrmOpportunityCmd,
  CrmOpportunityQuery,
  CrmOrder,
  CrmOrderCmd,
  CrmOrderQuery,
  CrmOrderTransferCmd,
  CrmOwnershipQuery,
  CrmPageResult,
  CrmPayment,
  CrmPaymentCmd,
  CrmPaymentPlan,
  CrmPaymentPlanCmd,
  CrmPaymentPlanQuery,
  CrmPaymentQuery,
  CrmPerformanceVO,
  CrmProduct,
  CrmProductCategoryTreeVO,
  CrmProductCmd,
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
  CrmSmsTemplate,
  CrmSmsTemplateCmd,
  CrmSmsTemplateQuery,
  CrmSummaryVO,
  CrmTarget,
  CrmTargetCmd,
  CrmTargetQuery,
  CrmTask,
  CrmTaskAttachment,
  CrmTaskCmd,
  CrmTaskComment,
  CrmTaskCommentCmd,
  CrmTaskQuery,
  CrmTeamMember,
  CrmTemplateCategory,
  CrmTemplateCategoryCmd,
  CrmTemplateCategoryQuery,
  CrmWorkOrder,
  CrmWorkOrderCmd,
  CrmWorkOrderQuery,
  CrmWorkReport,
  CrmWorkReportCmd,
  CrmWorkReportQuery
} from '@/types/api/crms';

/**
 * 解包后的请求函数：`request` 由 createFlatRequest 创建，成功与失败都 resolve 成
 * `{ data, error, response }` 包装对象，直接把包装对象当业务数据会让字段全变 undefined。
 * 故在此一次性解包：error 非空即抛出，成功时只返回内层 data。
 */
async function request<T = unknown>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/* 日期归一 */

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
 * 单值归一：NDatePicker 的 `value-format="yyyy-MM-dd"` 只产出纯日期串，
 * 而后端 Jackson 严格按 `yyyy-MM-dd HH:mm:ss` 解析 LocalDateTime，纯日期串会 HTTP 400，这里统一补齐。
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

/**
 * 资源级入参归一表：同名字段在不同资源下后端类型不同，故按资源写而非全局规则。
 * `customer.team` 后端是 String 列（jsonb 文本）⇒ 传数组会反序列化失败（业务 code 400）；
 * `opportunity.team` / `order.team` 后端是 Object（jsonb）⇒ 必须传数组，序列化反而会坏。
 */
const BODY_NORMALIZERS: Record<string, (body: Record<string, unknown>) => void> = {
  customer: body => {
    if (Array.isArray(body.team)) body.team = JSON.stringify(body.team);
  },
  followup: body => {
    if (Array.isArray(body.attachments)) body.attachments = JSON.stringify(body.attachments);
  },
  // task.participants 后端是 String 列（jsonb 文本），同 customer.team 口径
  task: body => {
    if (Array.isArray(body.participants)) body.participants = JSON.stringify(body.participants);
  }
};

/** 浅层归一请求体：只处理顶层字段，嵌套结构（products/team 等）本身不含日期 */
function normalizeBody(body: unknown, res?: string): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  const source = body as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  Object.keys(source).forEach(key => {
    result[key] = normalizeValue(key, source[key]);
  });
  if (res) BODY_NORMALIZERS[res]?.(result);
  return result;
}

/**
 * 把后端 jsonb 文本列还原成前端数组：后端实体用 String 承接 jsonb，契约 §2.1 规定对外是数组。
 * 后端漏挂 `JsonbTextSerializer` 时出参是带引号的 JSON 文本，前端 `.map()` 会抛错，故做防御性还原；
 * 补上序列化器后原样返回数组，两种形态都兼容。
 */
function parseJsonTextArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/* 通用 CRUD 工厂 */

/**
 * 通用 CRUD 工厂：生成资源的标准 6 个接口（契约 §4.2），避免手写几十份函数出现端点分叉。
 * 泛型约束用 `object` 而非 `Record<string, unknown>` —— DTO 用 interface 声明，没有隐式索引签名，会不满足约束。
 */
function createCrudApi<T, Q extends object, C extends object>(res: string, mapItem?: (item: T) => T) {
  return {
    /** 分页列表 */
    page: async (params?: Q) => {
      const data = await request<CrmPageResult<T>>({
        url: `/crm/${res}/page`,
        method: 'get',
        params: (params ?? {}) as Record<string, unknown>
      });
      if (!mapItem || !data) return data;
      return { ...data, rows: data.rows.map(mapItem) };
    },
    /** 全量列表（下拉选择用） */
    list: async (params?: Q) => {
      const data = await request<T[]>({
        url: `/crm/${res}/list`,
        method: 'get',
        params: (params ?? {}) as Record<string, unknown>
      });
      return mapItem && data ? data.map(mapItem) : data;
    },
    /** 详情 */
    detail: async (id: string) => {
      const data = await request<T>({ url: `/crm/${res}/${id}`, method: 'get' });
      return mapItem && data ? mapItem(data) : data;
    },
    /** 新增，返回新 id（字符串） */
    create: (body: C) => request<string>({ url: `/crm/${res}`, method: 'post', data: normalizeBody(body, res) }),
    /** 修改 */
    update: (body: C) =>
      request<undefined>({ url: `/crm/${res}/update`, method: 'post', data: normalizeBody(body, res) }),
    /** 删除（逻辑删除） */
    remove: (id: string) => request<undefined>({ url: `/crm/${res}/${id}/remove`, method: 'post' })
  };
}

/* 置顶 / 取消置顶（BP-14） */

/**
 * 置顶 / 取消置顶（BP-14）：`POST /crm/{domain}/top`，body `{ ids: [], top: boolean }`，
 * 同一端点覆盖行内与批量，权限复用各域 edit 位。
 * 置顶是全局标记（同 is_key），个人置顶需记录表 + EXISTS 子查询，与 CRM「零裸 SQL / 零 XML」约束冲突。
 */
export function setCrmTop(domain: string, ids: string[], top: boolean) {
  return request<number>({ url: `/crm/${domain}/top`, method: 'post', data: { ids, top } });
}

/* 单据详情（BP-04） */

/**
 * 单据详情请求工厂（BP-04）：与 `createCrudApi` 的 `detail` 不同，一次返回
 * 「单据主体 + 当前状态 + 可执行动作 + 审批轨迹」，前端不必按状态猜能做什么。
 */
function createDocDetailApi<T>(res: string) {
  return (id: string) => request<CrmDocDetail<T>>({ url: `/crm/${res}/${id}/detail`, method: 'get' });
}

/** 订单详情（含可执行动作与审批轨迹） */
export const getCrmOrderDetail = createDocDetailApi<CrmOrder>('order');

/** 回款单详情 */
export const getCrmPaymentDetail = createDocDetailApi<CrmPayment>('payment');

/** 退款单详情 */
export const getCrmRefundDetail = createDocDetailApi<CrmRefund>('refund');

/** 报销单详情 */
export const getCrmReimbursementDetail = createDocDetailApi<CrmReimbursement>('reimbursement');

/** 工单详情 */
export const getCrmWorkOrderDetail = createDocDetailApi<CrmWorkOrder>('work-order');

/**
 * 任务详情：doc.attachments / doc.participants 做 jsonb 文本 → 数组的防御性还原，
 * 详情页附件表格与参与人员可直接渲染。
 */
export async function getCrmTaskDetail(id: string): Promise<CrmDocDetail<CrmTask>> {
  const detail = await createDocDetailApi<CrmTask>('task')(id);
  return detail?.doc ? { ...detail, doc: mapTaskJsonFields(detail.doc) } : detail;
}

/**
 * 登记任务附件：文件本体先走统一上传（uploadFile(file, 'crm')），成功后把元数据提交到这里；
 * id/上传人/上传时间由后端生成。
 */
export function addCrmTaskAttachment(id: string, body: { name: string; url: string; size?: number | null }) {
  return request<undefined>({ url: `/crm/task/${id}/attachment`, method: 'post', data: body });
}

/** 移除任务附件（按附件 id，只删登记不删磁盘文件） */
export function removeCrmTaskAttachment(id: string, attachmentId: string) {
  return request<undefined>({ url: `/crm/task/${id}/attachment/${attachmentId}/remove`, method: 'post' });
}

/**
 * 订单转他人审批（BP-04）：1 级审批人可把单子转给 2 级审批人。
 */
export function transferCrmOrderApproval(
  id: string,
  body: { approverId: string; approverName?: string; reason?: string }
) {
  return request<undefined>({ url: `/crm/order/${id}/transfer-approval`, method: 'post', data: body });
}

/**
 * 开始处理任务（BP-04）：not_started → doing 的唯一正路，缺该端点时任务只能取消或删除。
 */
export function startCrmTask(id: string) {
  return request<undefined>({ url: `/crm/task/${id}/start`, method: 'post' });
}

/**
 * 标记任务未完成（BP-04）：不能复用 finish —— finish 只会把状态写成 finished。
 */
export function unfinishCrmTask(id: string, result?: string) {
  return request<undefined>({ url: `/crm/task/${id}/unfinish`, method: 'post', data: { result } });
}

/* 任务评论（两级回复，免审核） */

/** 评论分页：一级评论 + 子回复 + 点赞数/已赞态（服务端批量装配） */
export function fetchCrmTaskCommentPage(taskId: string, pageNum: number, pageSize: number) {
  return request<CrmPageResult<CrmTaskComment>>({
    url: `/crm/task/${taskId}/comment/page`,
    method: 'get',
    params: { pageNum, pageSize }
  });
}

/** 发表评论/回复（免审核直接可见），返回评论 id（字符串） */
export function addCrmTaskComment(taskId: string, body: CrmTaskCommentCmd) {
  return request<string>({ url: `/crm/task/${taskId}/comment`, method: 'post', data: body });
}

/** 删除评论（本人或管理员，一级评论级联删子回复；越权拦截在后端） */
export function removeCrmTaskComment(commentId: string) {
  return request<undefined>({ url: `/crm/task/comment/${commentId}/remove`, method: 'post' });
}

/** 点赞/取消点赞（幂等切换），返回 1=已赞 0=已取消 */
export function likeCrmTaskComment(commentId: string) {
  return request<number>({ url: `/crm/task/comment/${commentId}/like`, method: 'post' });
}

/** 置顶/取消置顶（管理员）；flag 走 query 参数（后端 @RequestParam） */
export function topCrmTaskComment(commentId: string, flag: '0' | '1') {
  return request<undefined>({ url: `/crm/task/comment/${commentId}/top`, method: 'post', params: { flag } });
}

/** 加精/取消加精（管理员） */
export function eliteCrmTaskComment(commentId: string, flag: '0' | '1') {
  return request<undefined>({ url: `/crm/task/comment/${commentId}/elite`, method: 'post', params: { flag } });
}

/** 采纳/取消采纳（任务创建人或管理员） */
export function acceptCrmTaskComment(commentId: string, flag: '0' | '1') {
  return request<undefined>({ url: `/crm/task/comment/${commentId}/accept`, method: 'post', params: { flag } });
}

/* 客户域 */

/**
 * 客户的协作人还原成数组：后端 `FeCrmCustomer.team` 是 String 列（jsonb 文本），
 * 契约对外形状是数组，不还原则 `customer.team.map(...)` 抛错。
 */
function mapCustomerTeam(customer: CrmCustomer): CrmCustomer {
  if (!customer) return customer;
  return { ...customer, team: parseJsonTextArray<CrmTeamMember>(customer.team) };
}

export const crmCustomerApi = createCrudApi<CrmCustomer, CrmCustomerQuery, CrmCustomerCmd>('customer', mapCustomerTeam);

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

/**
 * 操作日志查询参数：去掉空值 —— 后端时间参数是 `yyyy-MM-dd HH:mm:ss`，
 * 发 `timeStart=`（空串）或 `null` 会被 Spring 当成非法日期解析并 500。
 */
function opLogParams(params?: CrmOpLogQuery | CrmOwnershipQuery): Record<string, unknown> {
  const source: Record<string, unknown> = { pageNum: 1, pageSize: 50, ...(params ?? {}) };
  const result: Record<string, unknown> = {};
  Object.keys(source).forEach(key => {
    const value = source[key];
    if (value === null || value === undefined || value === '') return;
    result[key] = value;
  });
  return result;
}

/**
 * 线索操作日志（BP-12）：时间参数是 `yyyy-MM-dd HH:mm:ss` 而非时间戳 ——
 * 不走请求体的日期归一，必须自己格式化。
 */
export function getCrmLeadOpLog(id: string, params?: CrmOpLogQuery) {
  return request<CrmPageResult<CrmBizChangeLog>>({
    url: `/crm/lead/${id}/op-log`,
    method: 'get',
    params: opLogParams(params)
  });
}

/**
 * 联系人操作日志（BP-12）：联系人详情「联系人动态」中资料变更的数据源。
 */
export function getCrmContactOpLog(id: string, params?: CrmOpLogQuery) {
  return request<CrmPageResult<CrmBizChangeLog>>({
    url: `/crm/contact/${id}/op-log`,
    method: 'get',
    params: opLogParams(params)
  });
}

/**
 * 客户归属记录（BP-10）：数据源 fe_crm_customer_ownership，
 * 列含目前/原来归属、客户类型与状态、所属行业、保护起止、操作方式与操作人。
 */
export function getCrmCustomerOwnership(id: string, params?: CrmOwnershipQuery) {
  return request<CrmPageResult<CrmCustomerOwnership>>({
    url: `/crm/customer/${id}/ownership`,
    method: 'get',
    params: opLogParams(params)
  });
}

/**
 * 客户操作日志（BP-10）：同时是「客户动态」里「资料」类的数据源。
 */
export function getCrmCustomerChanges(id: string, params?: CrmOpLogQuery) {
  return request<CrmPageResult<CrmBizChangeLog>>({
    url: `/crm/customer/${id}/changes`,
    method: 'get',
    params: opLogParams(params)
  });
}

/**
 * 移入垃圾客户池（BP-10）：进池后仍在垃圾客户页可见，可被领取或移回公海。
 */
export function trashCrmCustomer(id: string, reason?: string) {
  return request<undefined>({ url: `/crm/customer/${id}/trash`, method: 'post', data: { reason } });
}

/**
 * 跟进记录的附件还原成数组：同 `mapCustomerTeam`，后端 `FeCrmFollowup.attachments`
 * 是 String 列（jsonb 文本），契约对外形状是数组。
 */
function mapFollowupAttachments(followup: CrmFollowup): CrmFollowup {
  if (!followup) return followup;
  return { ...followup, attachments: parseJsonTextArray<CrmAttachment>(followup.attachments) };
}

export const crmFollowupApi = createCrudApi<CrmFollowup, CrmFollowupQuery, CrmFollowupCmd>(
  'followup',
  mapFollowupAttachments
);

/* 商机 / 订单 / 审批 */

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

/**
 * 订单转移：转移是独立端点，不走 update ——
 * 后端要留痕（变更流水）并按勾选连带转移关联记录。
 */
export function transferCrmOrder(id: string, body: CrmOrderTransferCmd) {
  return request<undefined>({ url: `/crm/order/${id}/transfer`, method: 'post', data: body });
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

/* 财务域 */

export const crmPaymentPlanApi = createCrudApi<CrmPaymentPlan, CrmPaymentPlanQuery, CrmPaymentPlanCmd>('payment-plan');

/**
 * 逾期回款计划：必须带 `scope` —— 契约 §2.2 要求所有列表接口接受该参数，
 * 不带就成了「后端全量、页面按我的」，同一页两个数字对不上。
 */
export function fetchOverdueCrmPaymentPlans(scope?: CrmDataScope) {
  return request<CrmPaymentPlan[]>({
    url: '/crm/payment-plan/overdue',
    method: 'get',
    params: scope ? { scope } : undefined
  });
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

/* 工单 / 办公域 */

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

/**
 * 任务 jsonb 文本 → 数组（attachments / participants）：后端已挂 JsonbTextSerializer 输出真数组，
 * 这里再兜一层历史文本形态。
 */
function mapTaskJsonFields(task: CrmTask): CrmTask {
  return {
    ...task,
    attachments: parseJsonTextArray<CrmTaskAttachment>(task.attachments),
    participants: parseJsonTextArray<CrmTeamMember>(task.participants)
  };
}

export const crmTaskApi = createCrudApi<CrmTask, CrmTaskQuery, CrmTaskCmd>('task', mapTaskJsonFields);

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

/* 营销域 */

export const crmTargetApi = createCrudApi<CrmTarget, CrmTargetQuery, CrmTargetCmd>('target');

export const crmCampaignApi = createCrudApi<CrmCampaign, CrmCampaignQuery, CrmCampaignCmd>('campaign');

/**
 * 营销活动状态流转：状态必须放 body —— 后端 `CampaignController.changeStatus`
 * 是 `@RequestBody CampaignStatusCmd`，放 query string 会 400（Required request body is missing）。
 */
export function changeCrmCampaignStatus(id: string, status: string) {
  return request<undefined>({ url: `/crm/campaign/${id}/status`, method: 'post', data: { status } });
}

/**
 * 活动总结（实际成本 / 实际收入 / 总结描述）：只有活动负责人能总结，
 * 越权由后端拒绝并原样冒出来，前端不做「按钮隐藏即拦截」的假校验。
 */
export function summarizeCrmCampaign(id: string, body: CrmCampaignSummaryCmd) {
  return request<undefined>({ url: `/crm/campaign/${id}/summary`, method: 'post', data: body });
}

/**
 * 活动日志：日志是活动的子资源，路径挂在活动下面；分页参数显式传，
 * 不复用 createCrudApi —— 它的 /page 是活动自己的列表。
 */
export const crmCampaignLogApi = {
  page: (campaignId: string, pageNum: number, pageSize: number) =>
    request<CrmPageResult<CrmCampaignLog>>({
      url: `/crm/campaign/${campaignId}/log/page`,
      method: 'get',
      params: { pageNum, pageSize }
    }),
  create: (campaignId: string, content: string) =>
    request<string>({ url: `/crm/campaign/${campaignId}/log`, method: 'post', data: { content } }),
  remove: (logId: string) => request<undefined>({ url: `/crm/campaign/log/${logId}/remove`, method: 'post' })
};

export const crmCompetitorApi = createCrudApi<CrmCompetitor, CrmCompetitorQuery, CrmCompetitorCmd>('competitor');

export const crmCustomerCareApi = createCrudApi<CrmCustomerCare, CrmCustomerCareQuery, CrmCustomerCareCmd>(
  'customer-care'
);

/**
 * 提交短信群发审核：群发状态机是「未提交 → 待审核 → 待发送 → 已发送」，
 * 提交与审核是两个动作，审核通过才进入待发送。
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

/**
 * 客户关怀处理（BP-07）：receiver 留空时由服务端按发送渠道从联系人资料里取；
 * sendStatus 留空表示没有发送结果（电话渠道），落库为 null。
 */
export function handleCrmCustomerCare(
  id: string,
  body: {
    status: string;
    wishContent?: string | null;
    sendChannel?: string | null;
    receiver?: string | null;
    sendStatus?: string | null;
  }
) {
  return request<undefined>({ url: `/crm/customer-care/${id}/handle`, method: 'post', data: body });
}

/* 群发 / 记录域 */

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

/**
 * 发送短信群发（待发送 → 已发送）：落库模拟，未接真实通道（CRM 模块未依赖 SMS4J、
 * 也无服务商配置，通道对接属 BP-06 范围），前端在按钮上如实标注。
 */
export function sendCrmSmsTask(id: string) {
  return request<undefined>({ url: `/crm/sms-task/${id}/send`, method: 'post' });
}

/** 发送邮件群发（待发送 → 已发送）；同样是落库模拟，未接真实通道 */
export function sendCrmEmailTask(id: string) {
  return request<undefined>({ url: `/crm/email-task/${id}/send`, method: 'post' });
}

/* 模板库 / 自动祝福（BP-07） */

/**
 * 模板分类接口：短信与邮件分类在同一张表，用 categoryType 区分 ——
 * 列表接口必须带 categoryType，否则两个渠道的分类会混在一起。
 * page / detail 端点契约 §4.9.2 已规定，后端补齐后这里恢复 createCrudApi 展开。
 */
export const crmTemplateCategoryApi = {
  ...createCrudApi<CrmTemplateCategory, CrmTemplateCategoryQuery, CrmTemplateCategoryCmd>('template-category'),
  /** 分类列表（分类管理面板用） */
  list: (params?: CrmTemplateCategoryQuery) =>
    request<CrmTemplateCategory[]>({
      url: '/crm/template-category/list',
      method: 'get',
      params: (params ?? {}) as Record<string, unknown>
    })
};

/** 短信模板接口 */
export const crmSmsTemplateApi = {
  ...createCrudApi<CrmSmsTemplate, CrmSmsTemplateQuery, CrmSmsTemplateCmd>('sms-template'),
  /** 模板库选择面板用的选项列表（带所属分类列） */
  options: () => request<CrmSmsTemplate[]>({ url: '/crm/sms-template/options', method: 'get' })
};

/** 邮件模板接口 */
export const crmEmailTemplateApi = {
  ...createCrudApi<CrmEmailTemplate, CrmEmailTemplateQuery, CrmEmailTemplateCmd>('email-template'),
  /** 模板库选择面板用的选项列表（带所属分类列） */
  options: () => request<CrmEmailTemplate[]>({ url: '/crm/email-template/options', method: 'get' })
};

/**
 * 自动祝福功能设置接口：一档一条（生日 / 节假日），不是通用 CRUD ——
 * 取用 GET /{kind}，保存 POST 同一资源（按 kind upsert）。
 */
export const crmBlessingConfigApi = {
  /** 取某一档的配置（没保存过时后端返回默认配置，不是 404） */
  get: (kind: CrmBlessingKind) => request<CrmBlessingConfig>({ url: `/crm/blessing-config/${kind}`, method: 'get' }),
  /** 保存某一档的配置 */
  save: (body: CrmBlessingConfigCmd) =>
    request<string>({ url: '/crm/blessing-config', method: 'post', data: normalizeBody(body) })
};

/** 节假日清单接口 */
export const crmBlessingHolidayApi = createCrudApi<CrmBlessingHoliday, CrmBlessingHolidayQuery, CrmBlessingHolidayCmd>(
  'blessing-holiday'
);

export const crmCallRecordApi = createCrudApi<CrmCallRecord, CrmCallRecordQuery, CrmCallRecordCmd>('call-record');

export const crmSmsRecordApi = createCrudApi<CrmSmsRecord, CrmSmsRecordQuery, CrmSmsRecordCmd>('sms-record');

export const crmImportRecordApi = createCrudApi<CrmImportRecord, CrmImportRecordQuery, CrmImportRecordCmd>(
  'import-record'
);

/* 批量导入流程（BP-06） */

/**
 * 取导入模板描述（BP-06）：表头从后端取，不在前端写死 ——
 * 两份表头一旦对不上，用户会看到「下载的模板」与「预览的列」不一致。
 */
export function fetchCrmImportTemplate(module: string) {
  return request<CrmImportTemplate>({
    url: `/crm/import/${module}/template`,
    method: 'get',
    // 模块未接入是预期内的业务分支（后端回 code=400 加说明，由向导在弹窗里常驻提示），
    // 不加这一项会先弹一句全局「请求失败」，与弹窗说明重复。
    skipGlobalError: true
  });
}

/**
 * 取批量导入模块清单（BP-06）：清单由后端声明（域枚举 + 已接入注册表），
 * 前端不再维护「哪些模块支持导入」的常量，避免两份清单对不上（按钮能点、点了说没接入）。
 */
export function fetchCrmImportModules() {
  return request<CrmImportModule[]>({ url: '/crm/import/modules', method: 'get' });
}

/**
 * 上传文件并预览（BP-06）：文件在服务端解析，前端不引 xlsx 库 ——
 * 省包体，且「前端认识的表头」与「后端解析的表头」必须一致。
 */
export function previewCrmImport(module: string, file: File) {
  // 上传前拦截可执行/脚本类文件
  assertUploadableFile(file);
  const form = new FormData();
  form.append('file', file);
  return request<CrmImportPreview>({ url: `/crm/import/${module}/preview`, method: 'post', data: form });
}

/** 入库（BP-06）：用第 2 步预览返回的 importId */
export function commitCrmImport(importId: string) {
  return request<CrmImportCommit>({ url: `/crm/import/commit/${importId}`, method: 'post' });
}

export const crmExportRecordApi = createCrudApi<CrmExportRecord, CrmExportRecordQuery, CrmExportRecordCmd>(
  'export-record'
);

/**
 * 全量导出任务接口（原型「导出处理中」）：导出是异步任务，后端建一条 processing 记录就返回 id，
 * 文件后台生成，前端轮询 detail 看进度。
 * 不能并进 createCrudApi —— crud 的 detail 是 GET /{id}，提交任务是另一个动作（POST /export）。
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

/* 统计 */

/** 工作台概览 */
export function fetchCrmDashboard() {
  return request<CrmDashboardVO>({ url: '/crm/stat/dashboard', method: 'get' });
}

/** 工作台统计聚合：概览 + 漏斗 + 排名 + 六条趋势一次返回 */
export function fetchCrmDashboardBundle(params: {
  dateStart?: string | null;
  dateEnd?: string | null;
  trendStart?: string | null;
  trendEnd?: string | null;
  rankDimension?: string | null;
  rankGroupBy?: string | null;
}) {
  return request<CrmDashboardBundleVO>({ url: '/crm/stat/dashboard-bundle', method: 'get', params });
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

/**
 * 销售排名：dimension 是指标口径（8 个指标集的 key，或旧的 amount / count / customer），
 * groupBy 是分组维度（personal / dept），两者不能混用一个入参。
 */
export function fetchCrmRank(params?: {
  /** 指标口径 */
  dimension?: string | null;
  /** 分组维度：personal（按人）/ dept（按部门） */
  groupBy?: string | null;
  /** 人员筛选（归属人 id） */
  ownerId?: string | null;
  /** 部门筛选（部门 id） */
  deptId?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
}) {
  return request<CrmRankVO[]>({ url: '/crm/stat/rank', method: 'get', params: params ?? {} });
}

/**
 * 员工绩效（原型《员工绩效》20 列，BP-05）：由本端点一次给出，
 * 不再靠销售排名端点的几个口径在前端拼。
 */
export function fetchCrmEmployeePerformance(params?: {
  /** 人员筛选（归属人 id） */
  ownerId?: string | null;
  /** 部门筛选（部门 id） */
  deptId?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
}) {
  return request<CrmEmployeePerformanceVO[]>({
    url: '/crm/stat/employee-performance',
    method: 'get',
    params: params ?? {}
  });
}

/**
 * 业绩提成（原型《业绩提成》，BP-05a-2）：行粒度 = 人 × 月，返回列表而非分页对象；
 * 前端按月份筛选时把月份转成 dateStart / dateEnd 传入。
 */
export function fetchCrmCommission(params?: {
  /** 人员筛选（归属人 id，雪花 id 字符串） */
  ownerId?: string | null;
  /** 部门筛选（部门 id，雪花 id 字符串） */
  deptId?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
}) {
  return request<CrmCommissionVO[]>({
    url: '/crm/stat/commission',
    method: 'get',
    params: params ?? {}
  });
}

/**
 * 客户数据分析：按维度分别取数并带日期区间，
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
 * 通用报表查询：一个端点 + report key —— 后端按 key 分派取数并回列定义，
 * 前端按 key 渲染，避免为几十张报表建几十份重复接口。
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
  /** 年份（目标 / 金额类报表按年过滤） */
  year?: number | null;
  /** 月份（1~12，销售漏斗与销售预测按统计期间过滤） */
  month?: number | null;
  /** 状态筛选（线索 / 客户 / 订单 / 商机各自的状态码） */
  status?: string | null;
  /** 来源筛选（线索 / 客户 / 商机来源） */
  source?: string | null;
  /** 阶段筛选（商机阶段） */
  stage?: string | null;
  pageNum?: number;
  pageSize?: number;
}) {
  return request<CrmReportVO>({ url: '/crm/stat/report', method: 'get', params: params as Record<string, unknown> });
}

/**
 * 客户成交率分析（BP-13）：三个比率分别是「当月首次成交客户数 ÷ 当月新增客户数」、
 * 「当月续约客户数 ÷ 截至上月有过成交的客户数」、「当月流失客户数 ÷ 截至当月累计客户数」；
 * 分母为 0 时后端返回 null（页面显示「—」），不返回 0。
 */
export function fetchCrmDealRate(params?: {
  /** 统计年份，为空取当前年 */
  year?: number | null;
  deptId?: string | null;
  ownerId?: string | null;
}) {
  return request<CrmDealRateVO[]>({ url: '/crm/stat/deal-rate', method: 'get', params: params ?? {} });
}

/**
 * 业务综合统计（BP-13）：按月 + 按指标，指标 code 为
 * followup / followupCustomer / dealOrder / dealAmount / dealProduct / cost / profit / refund / received，
 * 另有 newCustomer / newLead / newOpportunity / newOrder 四个月度原始值指标（工作台迷你趋势图用）。
 */
export function fetchCrmBizComprehensive(params?: {
  metric?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
  deptId?: string | null;
  ownerId?: string | null;
}) {
  return request<CrmBizComprehensiveVO[]>({
    url: '/crm/stat/biz-comprehensive',
    method: 'get',
    params: params ?? {}
  });
}

/**
 * 财务数据分析：按年 × 按月，成交金额 / 销售成本 / 销售利润三系列同行返回。
 * 口径与《业务综合统计》的三个金额指标同源；当月无数据按 0 返回（后端恒给 12 行）。
 */
export function fetchCrmFinanceAnalysis(params?: {
  /** 统计年份，为空取当年 */
  year?: number | null;
  deptId?: string | null;
  ownerId?: string | null;
}) {
  return request<CrmFinanceAnalysisVO[]>({ url: '/crm/stat/finance-analysis', method: 'get', params: params ?? {} });
}

/**
 * 业务增长统计（BP-13）：按年 + 按月 + 按指标的增长率，rateType 为 yoy 同比 / mom 环比，
 * 基数为 0 时后端返回 null（页面显示「—」）。
 * 年份用逗号分隔下发：后端接的是 `@RequestParam List<Integer> years`，
 * axios 默认序列化成 `years[]=…` 参数名对不上（后端只回当前年），Spring 能拆逗号串，故自己拼。
 */
export function fetchCrmBizGrowth(params?: {
  metric?: string | null;
  rateType?: string | null;
  /** 要展示的年份 */
  years?: number[] | null;
  deptId?: string | null;
  ownerId?: string | null;
}) {
  const query: Record<string, unknown> = { ...(params ?? {}) };
  if (Array.isArray(params?.years)) {
    query.years = params.years.join(',');
  }
  return request<CrmBizGrowthVO[]>({ url: '/crm/stat/biz-growth', method: 'get', params: query });
}

/* 产品主数据（BP-13） */

/** 产品分页列表 */
export function fetchCrmProductPage(params: {
  pageNum?: number;
  pageSize?: number;
  /** 关键词：产品名称 / 编号 */
  keyword?: string | null;
  /** 分类 id（后端会自动连同其下级分类一起展开） */
  categoryId?: string | null;
  /** 状态：active 启用 / inactive 停用（留给维护页做状态筛选） */
  status?: string | null;
}) {
  return request<CrmPageResult<CrmProduct>>({
    url: '/crm/product/page',
    method: 'get',
    params: params as Record<string, unknown>
  });
}

/** 产品列表（下拉选择用） */
export function fetchCrmProductList(params?: { keyword?: string | null; categoryId?: string | null }) {
  return request<CrmProduct[]>({ url: '/crm/product/list', method: 'get', params: params ?? {} });
}

/** 产品分类树（三级） */
export function fetchCrmProductCategoryTree() {
  return request<CrmProductCategoryTreeVO[]>({ url: '/crm/product/category/tree', method: 'get' });
}

/** 新建产品 */
export function createCrmProduct(cmd: CrmProductCmd) {
  return request<string>({ url: '/crm/product', method: 'post', data: cmd });
}

/**
 * 修改产品：主键走 `id` 字段（后端 `ProductCmd` 自带 id，`update` 端点靠它定位），
 * 不是放在 URL 上 —— 与 `@PostMapping("/update")` 对齐。
 */
export function updateCrmProduct(cmd: CrmProductCmd & { id: string }) {
  return request<void>({ url: '/crm/product/update', method: 'post', data: cmd });
}

/** 删除产品（逻辑删除），id 在 URL 上 */
export function removeCrmProduct(id: string) {
  return request<void>({ url: `/crm/product/${id}/remove`, method: 'post' });
}
