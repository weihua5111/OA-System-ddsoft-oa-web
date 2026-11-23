/**
 * 合同管理模块 API 服务
 * Contract 模块
 *
 * 对接新后端: /system/contract (FlowEngine RuoYi-Vue-Plus-5.X)
 * @author chenweihua - 20260413 对接新后端
 */
import { request as rawRequest } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { ApiResult, PageResult } from '@/types/api/project';
import type {
  CaseProgressItem,
  ChangeDiff,
  ChangeItem,
  ContractDashboardStatistics,
  ContractDetail,
  ContractFile,
  ContractMember,
  ContractQuery,
  ContractSettlementItem,
  ContractSettlementStats,
  ContractStatistics,
  ContractStatusItem,
  DisputeFormData,
  DisputeItem,
  DisputeStats,
  EvidenceFormData,
  EvidenceItem,
  HealthIndicator,
  InvoiceItem,
  PaymentPlanItem,
  PaymentRecord,
  ProgressFormData,
  RiskDistributionItem,
  RiskFormData,
  RiskItem,
  RiskStats,
  RiskTrendItem,
  TaskComment,
  TaskItem,
  WorkOrderItem,
  WorkOrderReplyItem,
  YearContractData
} from './types';

/* ======================================================================
 * 响应信封适配（本文件唯一适配点，合同各页面 51 处判定零改动）
 *
 * 20261104-chenweihua 为什么必须有这一层：
 * 本项目 @/service/request 基于 @sa/axios 的 createFlatRequest，await 之后拿到的是
 * { data, error, response }，其中 data 已被 transform 脱掉 R 的外壳（等于 R.data 本身），
 * 业务失败走 error。而合同页面统一按老约定写：
 *   if (res?.code === '0' || res?.code === 0) { 用 res.data }
 * 扁平返回上没有 code，这个条件恒为 false —— 列表永远空、保存永远提示失败，
 * 看上去像「后端没做好」，实际是判定口径不匹配。
 *
 * 在这一处补回 { code, message, data } 信封，比逐页改 51 处判定可靠得多：
 * 漏改任意一处就是一个静默的空列表；本文件后续新增接口也自动继承同一口径。
 * 刻意保持函数名仍叫 request，让下面所有既有调用点原样穿过这层，不做无谓的批量改名。
 * ==================================================================== */

/** 与原生 request 完全一致的入参类型，不在本文件重复声明一遍 axios 配置 */
type RequestConfig = Parameters<typeof rawRequest>[0];

/** createFlatRequest 的返回形状 */
interface FlatResponse {
  data?: unknown;
  error?: { message?: string } | undefined;
  response?: { data?: { message?: string } } | undefined;
}

/** 失败码：只需与成功码 '0' 不同，页面拿它走 else 分支并弹 message */
const FAIL_CODE = '-1';

/** 从各种错误形状里取一句人能看懂的话，页面直接 res.message 弹提示 */
function pickMessage(error?: { message?: string }, response?: { data?: { message?: string } }): string {
  return error?.message || response?.data?.message || '请求失败';
}

/**
 * 统一请求：成功 code='0'，失败 code='-1' 且 message 可读。
 * 对外不抛异常——合同的每个调用点都读 res.code，抛出去只会把「后端 500」
 * 变成页面里未捕获的 rejection。
 */
async function request<T = unknown>(config: RequestConfig): Promise<ApiResult<T>> {
  let flat: FlatResponse | undefined;
  try {
    flat = (await rawRequest(config)) as FlatResponse;
  } catch (e) {
    return { code: FAIL_CODE, message: pickMessage(e as { message?: string }), data: null as unknown as T };
  }
  if (flat?.error) {
    return { code: FAIL_CODE, message: pickMessage(flat.error, flat.response), data: null as unknown as T };
  }
  return { code: '0', message: '操作成功', data: flat?.data as T };
}

/**
 * 分页负载归一。
 * 后端 PageResult 是 { list, total, pageNo, pageSize }，历史约定是 { rows, total }，
 * 下拉用的简单列表则直接要数组。三种形状在这里收敛成数组，页面只认自己的类型。
 */
function toRows(payload: unknown): ContractDetail[] {
  if (Array.isArray(payload)) return payload as ContractDetail[];
  const obj = payload as { list?: ContractDetail[]; rows?: ContractDetail[] } | undefined;
  return obj?.list ?? obj?.rows ?? [];
}

/** 分页信息补全：后端字段是 pageNo，前端 PageResult 声明的是 page */
function toPageResult(payload: unknown): PageResult<ContractDetail> {
  const obj = payload as
    | { list?: ContractDetail[]; rows?: ContractDetail[]; total?: number; pageNo?: number; pageSize?: number }
    | undefined;
  const list = obj?.list ?? obj?.rows ?? [];
  return {
    list,
    total: Number(obj?.total ?? list.length),
    page: Number(obj?.pageNo ?? 1),
    pageSize: Number(obj?.pageSize ?? list.length)
  };
}

/* ======================================================================
 * 数值归一（六组子资源的每个读接口都要过一遍）
 *
 * 20261104-chenweihua 后端为防雪花ID丢精度，全局把 Number 序列化成字符串
 * （JacksonConfig 的 Number→String 序列化器 + application.yml 的 write-numbers-as-strings），
 * 于是 amount / taxRate / progress 这些字段到前端是 "113000.00" 这样的字符串。
 * 类型声明却写着 number，TS 不会报错，运行时后果有三个，全是静默的：
 *   1) reduce 求和变成字符串拼接：0 + "113000.00" + "5600.00" => "0113000.005600.00"，
 *      统计卡显示一个不可能的数；
 *   2) amount.toLocaleString() 走的是 String.prototype 版本，千分位与两位小数一起消失；
 *   3) 与数字做大小比较时走隐式转换，遇到空串得 NaN，进度条与百分比直接空白。
 * 因此在这一层把「参与计算的量」还原成 number；ID 一律保持字符串（那正是防精度的部分），
 * 日期后端已按 yyyy-MM-dd[ HH:mm:ss] 出串，与类型声明一致，不动。
 * ==================================================================== */

/** 没值时的兜底：空串、null、undefined、非数字都按 0，绝不让 NaN 顺着 reduce 污染整列合计 */
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** 可空数值：字段本身没传就保持 undefined，别让「未填写」显示成 0 元 */
function numOpt(v: unknown): number | undefined {
  return v === null || v === undefined || v === '' ? undefined : num(v);
}

/** 发票：税率/金额/税额参与统计汇总，必须是 number */
function toInvoice(raw: InvoiceItem): InvoiceItem {
  return { ...raw, taxRate: num(raw.taxRate), amount: num(raw.amount), taxAmount: num(raw.taxAmount) };
}

/** 任务：进度驱动进度条、评论数驱动徽标 */
function toTask(raw: TaskItem): TaskItem {
  return { ...raw, progress: num(raw.progress), commentCount: num(raw.commentCount) };
}

/** 付款计划：批次与比例在表格渲染时参与计算 */
function toPlan(raw: PaymentPlanItem): PaymentPlanItem {
  return {
    ...raw,
    batchNo: numOpt(raw.batchNo),
    sequenceNo: numOpt(raw.sequenceNo),
    ratio: numOpt(raw.ratio),
    amount: numOpt(raw.amount)
  };
}

/** 工单：满意度评分驱动星级组件 */
function toWorkOrder(raw: WorkOrderItem): WorkOrderItem {
  return { ...raw, satisfactionScore: numOpt(raw.satisfactionScore) };
}

/** 变更：金额变更参与「变更后金额」预览 */
function toChange(raw: ChangeItem): ChangeItem {
  return { ...raw, amountChange: numOpt(raw.amountChange) };
}

/** 结算：三个数值一起进结算进度计算 */
function toSettlement(raw: ContractSettlementItem): ContractSettlementItem {
  return {
    ...raw,
    amount: num(raw.amount),
    taxAmount: numOpt(raw.taxAmount),
    taxRate: numOpt(raw.taxRate)
  };
}

/** 收付款记录：金额参与收付统计 */
function toPaymentRecord(raw: PaymentRecord): PaymentRecord {
  return { ...raw, amount: num(raw.amount) };
}

/** 结算统计四数：后端是 Java record，四个 BigDecimal 全部成串 */
function toSettlementStats(raw: unknown): ContractSettlementStats {
  const o = (raw ?? {}) as Record<string, unknown>;
  return {
    totalAmount: num(o.totalAmount),
    settledAmount: num(o.settledAmount),
    pendingAmount: num(o.pendingAmount),
    unsettledAmount: num(o.unsettledAmount)
  };
}

/**
 * 列表读接口统一收尾：失败原样返回让页面弹 message，成功时逐行还原数值。
 * 收敛成一处，是为了不让「忘记 map」这种遗漏分散到 10 个函数里各自发生。
 */
async function getList<T>(config: RequestConfig, normalize: (row: T) => T): Promise<ApiResult<T[]>> {
  const res = await request<T[]>(config);
  if (res.code === FAIL_CODE) return res;
  return { ...res, data: ((res.data as T[] | undefined) ?? []).map(normalize) };
}

/** 单条读接口统一收尾 */
async function getOne<T>(config: RequestConfig, normalize: (raw: unknown) => T): Promise<ApiResult<T>> {
  const res = await request<T>(config);
  if (res.code === FAIL_CODE) return res;
  return { ...res, data: normalize(res.data) };
}

// API基础路径 - 对接新后端 /system/contract
const BASE_URL = '/system/contract';

/** ========== 合同管理接口 ========== */

/**
 * 获取合同列表（分页）
 * 20261104-chenweihua 后端分页对象是 { list, total, pageNo, pageSize }，历史写法是 { rows, total }，
 * 本函数的调用方（列表页、合同选择器）一律按数组使用；在这里收敛成数组，
 * 页面就不用再判一次 rows/list —— 之前正是这一处判漏了，列表才永远为空。
 */
export async function fetchContractList(params: ContractQuery): Promise<ApiResult<ContractDetail[]>> {
  // 20261104-chenweihua 泛型必须写死：request<unknown> 时失败分支原样返回的 res 是
  // ApiResult<unknown>，与声明的返回类型不兼容（vue-tsc TS2322）。
  const res = await request<ContractDetail[]>({
    url: `${BASE_URL}/list`,
    method: 'get',
    params: {
      ...params,
      pageNum: params.pageNum || params.pageNo,
      pageSize: params.pageSize
    }
  });
  return res.code === FAIL_CODE ? res : { ...res, data: toRows(res.data) };
}

/**
 * 获取合同列表（带分页信息）
 * 需要 total 渲染分页器的调用方用这个，分页字段一并归一到前端的 page 命名。
 */
export async function fetchContractListWithPage(params: ContractQuery): Promise<ApiResult<PageResult<ContractDetail>>> {
  const res = await request<PageResult<ContractDetail>>({
    url: `${BASE_URL}/list`,
    method: 'get',
    params: {
      ...params,
      pageNum: params.pageNum || params.pageNo,
      pageSize: params.pageSize
    }
  });
  return res.code === FAIL_CODE ? res : { ...res, data: toPageResult(res.data) };
}

/**
 * 获取合同详情
 */
export function fetchContractDetail(id: string): Promise<ApiResult<ContractDetail>> {
  return request({
    url: `${BASE_URL}/${id}`,
    method: 'get'
  });
}

/**
 * 保存合同（新增/编辑）
 * 新后端: POST 新增, PUT 更新
 */
export function saveContract(data: Record<string, unknown>): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}`,
    method: data.id ? 'put' : 'post',
    data
  });
}

/**
 * 删除合同
 */
export function deleteContract(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/${id}`,
    method: 'delete'
  });
}

/**
 * 批量删除合同
 */
export function batchDeleteContract(ids: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/${ids}`,
    method: 'delete'
  });
}

/**
 * 获取合同编号 - 新后端 /system/contract/generateNo
 */
export function fetchContractNo(): Promise<ApiResult<string>> {
  return request({
    url: `${BASE_URL}/generateNo`,
    method: 'get'
  });
}

/** ========== 合同首页接口 ========== */

/**
 * 获取合同首页统计数据
 */
export function fetchContractDashboard(): Promise<ApiResult<ContractDashboardStatistics>> {
  return request({
    url: `${BASE_URL}/statistics`,
    method: 'get'
  });
}

/**
 * 获取合同财务数据（按季度）
 */
export function fetchContractPrice(quarter?: number): Promise<ApiResult<ContractStatistics>> {
  return request({
    url: `${BASE_URL}/statistics/price`,
    method: 'get',
    params: { quarter }
  });
}

/**
 * 获取年度合同量
 */
export function fetchYearContractCount(year?: string): Promise<ApiResult<YearContractData>> {
  return request({
    url: `${BASE_URL}/statistics/yearCount`,
    method: 'get',
    params: { year }
  });
}

/**
 * 获取合同健康度指标
 */
export function fetchHealthIndicator(year?: string): Promise<ApiResult<HealthIndicator[]>> {
  return request({
    url: `${BASE_URL}/statistics/health`,
    method: 'get',
    params: { year }
  });
}

/**
 * 获取合同状态统计列表
 */
export function fetchContractStatusList(): Promise<ApiResult<ContractStatusItem[]>> {
  return request({
    url: `${BASE_URL}/statistics/status`,
    method: 'get'
  });
}

/** ========== 付款计划接口 ========== */

/**
 * 获取付款计划列表
 */
export function fetchPaymentPlanList(contractId: string): Promise<ApiResult<PaymentPlanItem[]>> {
  return getList<PaymentPlanItem>({ url: `${BASE_URL}/paymentPlan/${contractId}`, method: 'get' }, toPlan);
}

/**
 * 保存付款计划
 */
export function savePaymentPlan(data: PaymentPlanItem & { contractId: string }): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentPlan/${data.contractId}`,
    method: 'post',
    data
  });
}

/**
 * 删除付款计划
 */
export function deletePaymentPlan(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentPlan/${id}`,
    method: 'delete'
  });
}

/** ========== 付款记录接口 ========== */

/**
 * 获取付款记录列表
 */
export function fetchPaymentRecordList(contractId: string): Promise<ApiResult<PaymentRecord[]>> {
  return getList<PaymentRecord>({ url: `${BASE_URL}/paymentRecord/${contractId}`, method: 'get' }, toPaymentRecord);
}

/**
 * 添加付款记录
 */
export function addPaymentRecord(data: PaymentRecord): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentRecord`,
    method: 'post',
    data
  });
}

/**
 * 删除付款记录
 */
export function deletePaymentRecord(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentRecord/${id}`,
    method: 'delete'
  });
}

/** ========== 文件上传接口 ========== */

/**
 * 上传合同附件
 */
export async function uploadContractFile(
  file: File,
  contractId?: string
): Promise<
  ApiResult<{
    name: string;
    url: string;
    relativeUrl: string;
  }>
> {
  // 20261123-chenweihua：文件本体统一走 /admin/file_upload/direct（模块 contract），
  // 这里只做业务登记——后端校验 fileHref 必须落在 contract 目录。
  const info: any = await uploadFile(file, 'contract');
  const res: any = await request({
    url: `${BASE_URL}/file/upload`,
    method: 'post',
    params: {
      fileName: info?.fileName || file.name,
      fileHref: info?.fileHref,
      contractId: contractId || undefined
    }
  });
  return res;
}

/**
 * 删除合同附件
 */
export function deleteContractFile(fileId: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/file/${fileId}`,
    method: 'delete'
  });
}

/** ========== 项目相关接口 ========== */

/**
 * 获取项目列表（用于合同关联项目）
 */
export function fetchProjectList(): Promise<ApiResult<Array<{ id: string; name: string }>>> {
  return request({
    url: '/oa/project/list',
    method: 'get'
  });
}

/** ========== 合同列表接口 ========== */

/**
 * 获取合同列表（简单列表，用于下拉选择）
 * 走的是分页接口，返回体是 { list, total, pageNo, pageSize }，
 * 下拉只认数组，这里归一后返回——直接把分页对象丢给 select 的 options 会当场报错。
 */
export async function fetchSimpleContractList(): Promise<ApiResult<ContractDetail[]>> {
  const res = await request<ContractDetail[]>({
    url: `${BASE_URL}/list`,
    method: 'get',
    params: { pageNum: 1, pageSize: 100 }
  });
  return res.code === FAIL_CODE ? res : { ...res, data: toRows(res.data) };
}

/** ========== 合同导入导出接口 ========== */

/**
 * 导出与模板的地址以常量导出，而不是包一层函数：
 * 全站 Excel 下载统一用 useDownload().download()（src/hooks/business/download.ts），
 * 它自己发请求、自己处理 blob / 文件名 / 加载态 / 错误提示，本层的 request 反而拿不到响应头。
 * 后端对应 @PostMapping + 表单参数，与该 hook 的发送方式一致。
 */
export const CONTRACT_EXPORT_URL = `${BASE_URL}/export`;
export const CONTRACT_IMPORT_TEMPLATE_URL = `${BASE_URL}/importTemplate`;

/**
 * 导入合同（POST /system/contract/importData）
 * 后端同步解析并整批落库，返回一句结果文案（成功 x 条，失败 y 条 + 明细），前端原样展示。
 * updateSupport=true 时合同编号已存在则覆盖更新，false 则该行报错。
 */
export function importContractData(file: File, updateSupport = false): Promise<ApiResult<string>> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('updateSupport', String(updateSupport));

  return request({
    url: `${BASE_URL}/importData`,
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/** ========== 发票管理接口 ========== */

/**
 * 获取发票列表
 */
export function fetchInvoiceList(contractId: string): Promise<ApiResult<InvoiceItem[]>> {
  return getList<InvoiceItem>({ url: `${BASE_URL}/invoice/${contractId}`, method: 'get' }, toInvoice);
}

/**
 * 保存发票
 */
export function saveInvoice(data: InvoiceItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/invoice`,
    method: 'post',
    data
  });
}

/**
 * 删除发票
 */
export function deleteInvoice(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/invoice/${id}`,
    method: 'delete'
  });
}

/** ========== 合同任务接口 ========== */

/**
 * 获取任务列表
 */
export function fetchTaskList(contractId: string): Promise<ApiResult<TaskItem[]>> {
  return getList<TaskItem>({ url: `${BASE_URL}/task/${contractId}`, method: 'get' }, toTask);
}

/**
 * 保存任务
 */
export function saveTask(data: TaskItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task`,
    method: 'post',
    data
  });
}

/**
 * 删除任务
 */
export function deleteTask(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task/${id}`,
    method: 'delete'
  });
}

/**
 * 更新任务状态
 */
export function updateTaskStatus(id: string, status: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task/${id}/status`,
    method: 'put',
    data: { status }
  });
}

/**
 * 获取任务评论列表
 */
export function fetchTaskCommentList(taskId: string): Promise<ApiResult<TaskComment[]>> {
  return request({
    url: `${BASE_URL}/task/${taskId}/comment`,
    method: 'get'
  });
}

/**
 * 添加任务评论
 *
 * 20261105-chenweihua 入参收窄成 { taskId, content }：后端只取正文，
 * 评论人 userId/userName 一律由登录态覆盖（实测前端传「冒名者」会被忽略），
 * id/createTime 也是服务端生成。原先标成完整 TaskComment 会逼调用方造假数据才过编译。
 */
export function addTaskComment(data: Pick<TaskComment, 'taskId' | 'content'>): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task/${data.taskId}/comment`,
    method: 'post',
    data
  });
}

/** ========== 合同工单接口 ========== */

/**
 * 获取工单列表
 */
export function fetchWorkOrderList(contractId: string): Promise<ApiResult<WorkOrderItem[]>> {
  return getList<WorkOrderItem>({ url: `${BASE_URL}/workOrder/${contractId}`, method: 'get' }, toWorkOrder);
}

/**
 * 保存工单
 */
export function saveWorkOrder(data: WorkOrderItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/workOrder`,
    method: 'post',
    data
  });
}

/**
 * 删除工单
 */
export function deleteWorkOrder(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/workOrder/${id}`,
    method: 'delete'
  });
}

/**
 * 评价工单
 */
export function evaluateWorkOrder(id: string, score: number, comment: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/workOrder/${id}/evaluate`,
    method: 'post',
    data: { score, comment }
  });
}

/** ========== 工单回复接口（处理进展时间轴） ========== */

/**
 * 获取某工单的全部回复
 *
 * 20261105-chenweihua 需求「工单任何人都可以一直回复、回复是时间轴的方式显示」。
 * 后端按 create_time 正序下发（最早的在最上面），这里不再排序，也不套 toXxx：
 * 时间轴只读展示，没有参与数值计算的字段，同 fetchTaskCommentList 的口径。
 * 接口只验登录，不需要 oa:contract:* 权限，任何账号都能读。
 */
export function fetchWorkOrderReplies(workOrderId: string): Promise<ApiResult<WorkOrderReplyItem[]>> {
  return request({
    url: `${BASE_URL}/workOrder/${workOrderId}/replies`,
    method: 'get'
  });
}

/**
 * 追加工单回复
 *
 * 入参收窄成 { workOrderId, content }（同 addTaskComment）：后端只取正文，
 * id 由雪花生成、contractId 从工单反查、回复人与时间一律服务端写入，
 * 标成完整 WorkOrderReplyItem 反而会逼调用方造假数据才过编译。
 *
 * 必须走这个专用接口，不能拿 saveWorkOrder 冒充：本模块的 POST 是整行覆盖语义，
 * 用整单覆盖去追加一条回复会把工单没带上的列写成 NULL，而且工单表里根本没有回复正文。
 */
export function addWorkOrderReply(data: Pick<WorkOrderReplyItem, 'workOrderId' | 'content'>): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/workOrder/${data.workOrderId}/reply`,
    method: 'post',
    data
  });
}

/** ========== 合同变更接口 ========== */

/**
 * 获取变更列表
 */
export function fetchChangeList(contractId: string): Promise<ApiResult<ChangeItem[]>> {
  return getList<ChangeItem>({ url: `${BASE_URL}/change/${contractId}`, method: 'get' }, toChange);
}

/**
 * 获取变更详情
 */
export function fetchChangeDetail(id: string): Promise<ApiResult<ChangeItem & { diffList: ChangeDiff[] }>> {
  return getOne<ChangeItem & { diffList: ChangeDiff[] }>(
    { url: `${BASE_URL}/change/detail/${id}`, method: 'get' },
    raw => {
      const o = (raw ?? {}) as ChangeItem & { diffList?: ChangeDiff[] };
      // 后端未产生差异行时给空数组，页面直接 v-for，不必每处再判一次 undefined
      return { ...toChange(o), diffList: Array.isArray(o.diffList) ? o.diffList : [] };
    }
  );
}

/**
 * 保存变更
 *
 * 20261104-chenweihua diffList 随主行一并提交（后端整表覆盖差异子行）：
 * 不传 = 本次不动差异；传空数组 = 清空差异。类型上标成可选，正是为了区分这两种。
 * 20261105-chenweihua 入参去掉 changeTypeName / statusName 并让 id 可选：
 * 这俩是后端 decorateChange 现算的派生列（实体上 @TableField(exist = false)），传了也不入库，
 * 留在类型里只会逼调用方造假数据才过编译；id 由服务端生成，新建时本就没有。
 */
export function saveChange(
  data: Omit<ChangeItem, 'id' | 'changeTypeName' | 'statusName'> & {
    id?: string;
    diffList?: ChangeDiff[];
  }
): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change`,
    method: 'post',
    data
  });
}

/**
 * 删除变更
 */
export function deleteChange(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change/${id}`,
    method: 'delete'
  });
}

/**
 * 提交变更
 */
export function submitChange(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change/${id}/submit`,
    method: 'post'
  });
}

/**
 * 审批变更
 */
export function approveChange(id: string, approved: boolean, comment: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change/${id}/approve`,
    method: 'post',
    data: { approved, comment }
  });
}

/** ========== 合同结算接口（扩展）========== */

/**
 * 获取结算列表
 */
export function fetchSettlementList(contractId: string): Promise<ApiResult<ContractSettlementItem[]>> {
  return getList<ContractSettlementItem>({ url: `${BASE_URL}/settlement/${contractId}`, method: 'get' }, toSettlement);
}

/**
 * 获取结算统计数据
 */
export function fetchSettlementStats(contractId: string): Promise<ApiResult<ContractSettlementStats>> {
  return getOne<ContractSettlementStats>(
    { url: `${BASE_URL}/settlement/${contractId}/stats`, method: 'get' },
    toSettlementStats
  );
}

/**
 * 保存结算
 */
export function saveSettlement(data: ContractSettlementItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/settlement`,
    method: 'post',
    data
  });
}

/**
 * 删除结算
 */
export function deleteSettlement(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/settlement/${id}`,
    method: 'delete'
  });
}

/**
 * 提交结算
 */
export function submitSettlement(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/settlement/${id}/submit`,
    method: 'post'
  });
}

/** ========== 合同风险接口 ========== */

/**
 * 风险：数值归一。riskValue 驱动等级标签颜色、统计全来自 stats 接口。
 */
function toRisk(raw: RiskItem): RiskItem {
  return { ...raw, probability: num(raw.probability), impact: num(raw.impact), riskValue: num(raw.riskValue) };
}

/** 风险统计：七个口径一次扫描出来的 int，全部还原成 number（后端可能出串） */
function toRiskStats(raw: unknown): RiskStats {
  const o = (raw ?? {}) as Record<string, unknown>;
  return {
    totalRisks: num(o.totalRisks),
    extremeRisks: num(o.extremeRisks),
    highRisks: num(o.highRisks),
    mediumRisks: num(o.mediumRisks),
    lowRisks: num(o.lowRisks),
    resolvedRisks: num(o.resolvedRisks),
    handlingRisks: num(o.handlingRisks)
  };
}

/** 风险分布：count/percentage 参与柱条宽度与占比显示 */
function toRiskDistribution(raw: RiskDistributionItem): RiskDistributionItem {
  return { ...raw, count: num(raw.count), percentage: num(raw.percentage) };
}

/** 风险趋势：三折线数据点 */
function toRiskTrend(raw: RiskTrendItem): RiskTrendItem {
  return {
    ...raw,
    newRisks: num(raw.newRisks),
    resolvedRisks: num(raw.resolvedRisks),
    totalRisks: num(raw.totalRisks)
  };
}

/**
 * 获取风险列表
 *
 * 对应后端: GET /system/contract/risk/{contractId}
 */
export function fetchRiskList(contractId: string): Promise<ApiResult<RiskItem[]>> {
  return getList<RiskItem>({ url: `${BASE_URL}/risk/${contractId}`, method: 'get' }, toRisk);
}

/**
 * 获取风险详情
 *
 * 对应后端: GET /system/contract/risk/detail/{id}
 */
export function fetchRiskDetail(id: string): Promise<ApiResult<RiskItem>> {
  return getOne<RiskItem>({ url: `${BASE_URL}/risk/detail/${id}`, method: 'get' }, raw => toRisk(raw as RiskItem));
}

/**
 * 保存风险
 *
 * 20261106-chenweihua level/riskValue 一律由后端派生（riskValue = probability × impact，
 * level 按 20/15/10 阈值推导），前端只提交评估输入与处理信息，不传等级。
 * 对应后端: POST /system/contract/risk
 */
export function saveRisk(
  data: Omit<RiskFormData, 'level' | 'dueDate'> & { contractId: string; dueDate: string | null }
): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/risk`,
    method: 'post',
    data
  });
}

/**
 * 删除风险
 *
 * 对应后端: DELETE /system/contract/risk/{id}
 */
export function deleteRisk(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/risk/${id}`,
    method: 'delete'
  });
}

/**
 * 标记风险已解决
 *
 * 20261106-chenweihua 只允许 pending/handling/assessed -> resolved，服务端同时写 resolve_date。
 * 对应后端: POST /system/contract/risk/{id}/resolve
 */
export function resolveRisk(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/risk/${id}/resolve`,
    method: 'post'
  });
}

/**
 * 获取风险统计
 *
 * 对应后端: GET /system/contract/risk/{contractId}/stats
 */
export function fetchRiskStats(contractId: string): Promise<ApiResult<RiskStats>> {
  return getOne<RiskStats>({ url: `${BASE_URL}/risk/${contractId}/stats`, method: 'get' }, toRiskStats);
}

/**
 * 获取风险分布
 *
 * 对应后端: GET /system/contract/risk/{contractId}/distribution
 */
export function fetchRiskDistribution(contractId: string): Promise<ApiResult<RiskDistributionItem[]>> {
  return getList<RiskDistributionItem>(
    { url: `${BASE_URL}/risk/${contractId}/distribution`, method: 'get' },
    toRiskDistribution
  );
}

/**
 * 获取风险趋势
 *
 * 对应后端: GET /system/contract/risk/{contractId}/trend
 */
export function fetchRiskTrend(contractId: string): Promise<ApiResult<RiskTrendItem[]>> {
  return getList<RiskTrendItem>({ url: `${BASE_URL}/risk/${contractId}/trend`, method: 'get' }, toRiskTrend);
}

/**
 * 风险智能识别（扫描候选风险，不落库）
 *
 * 对应后端: GET /system/contract/risk/{contractId}/scan
 * 返回 { candidates, cases }：候选风险列表 + 命中历史案例。
 */
export function scanRisks(contractId: string): Promise<ApiResult<{ candidates: RiskItem[]; cases: unknown[] }>> {
  return request({
    url: `${BASE_URL}/risk/${contractId}/scan`,
    method: 'get'
  });
}

/** ========== 合同纠纷接口 ========== */

/**
 * 纠纷：数值归一。涉案金额/律师费驱动统计与展示。
 */
function toDispute(raw: DisputeItem): DisputeItem {
  return { ...raw, disputeAmount: numOpt(raw.disputeAmount), lawyerFee: numOpt(raw.lawyerFee) };
}

/** 纠纷统计：六个口径一次扫描（COUNT(*) FILTER + COALESCE(SUM)） */
function toDisputeStats(raw: unknown): DisputeStats {
  const o = (raw ?? {}) as Record<string, unknown>;
  return {
    totalCases: num(o.totalCases),
    negotiatingCount: num(o.negotiatingCount),
    litigatingCount: num(o.litigatingCount),
    arbitratingCount: num(o.arbitratingCount),
    closedCount: num(o.closedCount),
    totalDisputeAmount: num(o.totalDisputeAmount)
  };
}

/** 证据：fileSize 驱动文件大小展示 */
function toEvidence(raw: EvidenceItem): EvidenceItem {
  return { ...raw, fileSize: numOpt(raw.fileSize) };
}

/**
 * 获取纠纷列表
 *
 * 对应后端: GET /system/contract/dispute/{contractId}
 */
export function fetchDisputeList(contractId: string): Promise<ApiResult<DisputeItem[]>> {
  return getList<DisputeItem>({ url: `${BASE_URL}/dispute/${contractId}`, method: 'get' }, toDispute);
}

/**
 * 获取纠纷详情
 *
 * 对应后端: GET /system/contract/dispute/detail/{id}
 */
export function fetchDisputeDetail(id: string): Promise<ApiResult<DisputeItem>> {
  return getOne<DisputeItem>({ url: `${BASE_URL}/dispute/detail/${id}`, method: 'get' }, raw =>
    toDispute(raw as DisputeItem)
  );
}

/**
 * 保存纠纷
 *
 * 20261106-chenweihua disputeNo（LF+日期+流水）由服务端生成；经办人由前端选人后传
 * handlerId + handlerName；involvedParties 是逗号分隔文本直接落 String 列。
 * 对应后端: POST /system/contract/dispute
 */
export function saveDispute(
  data: Omit<DisputeFormData, 'hearingDate'> & { contractId: string; hearingDate: string | null }
): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/dispute`,
    method: 'post',
    data
  });
}

/**
 * 删除纠纷
 *
 * 20261106-chenweihua 服务端级联删除该纠纷下的证据与进度记录。
 * 对应后端: DELETE /system/contract/dispute/{id}
 */
export function deleteDispute(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/dispute/${id}`,
    method: 'delete'
  });
}

/**
 * 获取纠纷统计
 *
 * 对应后端: GET /system/contract/dispute/{contractId}/stats
 */
export function fetchDisputeStats(contractId: string): Promise<ApiResult<DisputeStats>> {
  return getOne<DisputeStats>({ url: `${BASE_URL}/dispute/${contractId}/stats`, method: 'get' }, toDisputeStats);
}

/**
 * 获取某纠纷的证据列表
 *
 * 对应后端: GET /system/contract/evidence/{disputeId}
 */
export function fetchEvidenceList(disputeId: string): Promise<ApiResult<EvidenceItem[]>> {
  return getList<EvidenceItem>({ url: `${BASE_URL}/evidence/${disputeId}`, method: 'get' }, toEvidence);
}

/**
 * 保存证据
 *
 * 20261106-chenweihua 文件本体走 POST /system/contract/file/upload（uploadContractFile），
 * 本接口只登记 filePath/fileName/fileSize 等业务元数据；上传人/上传日期由服务端取登录态。
 * 对应后端: POST /system/contract/evidence
 */
export function saveEvidence(
  data: EvidenceFormData & {
    disputeId: string;
    contractId: string;
    filePath: string;
    fileName: string;
    fileSize: number;
  }
): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/evidence`,
    method: 'post',
    data
  });
}

/**
 * 删除证据
 *
 * 对应后端: DELETE /system/contract/evidence/{id}
 */
export function deleteEvidence(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/evidence/${id}`,
    method: 'delete'
  });
}

/**
 * 获取某纠纷的案件进度列表
 *
 * 对应后端: GET /system/contract/caseProgress/{disputeId}
 */
export function fetchCaseProgressList(disputeId: string): Promise<ApiResult<CaseProgressItem[]>> {
  return getList<CaseProgressItem>({ url: `${BASE_URL}/caseProgress/${disputeId}`, method: 'get' }, raw => raw);
}

/**
 * 保存案件进度
 *
 * 20261106-chenweihua 操作人/操作时间由服务端取登录态；contractId 从纠纷反查冗余。
 * 对应后端: POST /system/contract/caseProgress
 */
export function saveCaseProgress(
  data: Omit<ProgressFormData, 'progressDate'> & { disputeId: string; progressDate: string | null }
): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/caseProgress`,
    method: 'post',
    data
  });
}

/**
 * 删除案件进度
 *
 * 对应后端: DELETE /system/contract/caseProgress/{id}
 */
export function deleteCaseProgress(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/caseProgress/${id}`,
    method: 'delete'
  });
}
