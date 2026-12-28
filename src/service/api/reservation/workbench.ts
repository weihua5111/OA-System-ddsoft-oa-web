/**
 * 20261007-chenweihua
 * 工作台/受约人/派单/抢单/门禁 接口。
 *
 * 20261007-chenweihua（P4 审计修复）：本文件原先有四处「调用方与后端对不上」的缺陷，
 * 已逐条修正，详见各函数注释。
 *
 * 20261228-chenweihua：接入演示数据层——演示开关开启时走内存库，关闭时走真实后端。
 */
import { request } from '@/service/request';
import { isReservationDemo } from './demo/mode';
import { reservationDemoApi as demoApi } from './demo';

/** 工作台/受约人待办分页（tab 取值见 Api.Reservation.WorkbenchTab，后端逐个映射到状态） */
export function fetchWorkbenchPending(params: {
  pageNum?: number;
  pageSize?: number;
  tab: Api.Reservation.WorkbenchTab | string;
  keyword?: string;
}) {
  if (isReservationDemo()) return demoApi.fetchWorkbenchPending(params);
  return request<Api.Reservation.PageListResult<Api.Reservation.Order>>({
    url: '/reservation/workbench/pending',
    method: 'get',
    params
  });
}

/** 手动派单 */
export function manualDispatch(data: { orderId: string; providerUserId: string }) {
  if (isReservationDemo()) return demoApi.manualDispatch(data);
  return request<null>({
    url: '/reservation/dispatch/manual',
    method: 'post',
    data
  });
}

/**
 * 自动派单（会真实改单：命中候选即建立派单记录并流转订单）。
 * 审计修复：原实现把本接口当作「拉候选」用——打开派单面板就会静默把单派出去，
 * 且返回类型写的是 DispatchCandidate[]，与后端的 DispatchResultVO 也不符。
 * 只读地看候选请用 {@link fetchDispatchCandidates}。
 */
export function autoDispatch(orderId: string) {
  if (isReservationDemo()) return demoApi.autoDispatch(orderId);
  return request<Api.Reservation.DispatchResult>({
    url: '/reservation/dispatch/auto',
    method: 'post',
    data: { orderId }
  });
}

/**
 * 派单候选（只读）。
 * 审计修复：`GET /reservation/dispatch/candidates` 才是派单面板该调的接口——
 * 它与 auto 共用同一套 DispatchEngine 规则链，但只算不写。
 */
export function fetchDispatchCandidates(orderId: string) {
  if (isReservationDemo()) return demoApi.fetchDispatchCandidates(orderId);
  return request<Api.Reservation.DispatchCandidate[]>({
    url: '/reservation/dispatch/candidates',
    method: 'get',
    params: { orderId }
  });
}

/** 转派 */
export function transferOrder(data: { orderId: string; toUserId: string; reason: string }) {
  if (isReservationDemo()) return demoApi.transferOrder(data);
  return request<null>({
    url: '/reservation/order/transfer',
    method: 'post',
    data
  });
}

/** 抢单（先到先得，失败后端返回明确错误） */
export function claimGrab(orderId: string) {
  if (isReservationDemo()) return demoApi.claimGrab(orderId);
  return request<null>({
    url: '/reservation/grab/claim',
    method: 'post',
    data: { orderId }
  });
}

/**
 * 抢单池列表。
 * 审计修复：抢单池页原先用 `workbench/pending?tab=grab_pool` 拉数据，而后端 workbenchTab
 * 不认识 grab_pool → 走「未知 Tab 不加条件」分支，把全量订单当成可抢单渲染，
 * 用户能在任意单上点「抢单」。本接口（GET /reservation/grab/pool）只回池内条目，
 * 且带 grabDeadline / remainSec，口径正确。
 */
export function fetchGrabPool(limit?: number) {
  if (isReservationDemo()) return demoApi.fetchGrabPool(limit);
  return request<Api.Reservation.GrabPoolItem[]>({
    url: '/reservation/grab/pool',
    method: 'get',
    params: limit ? { limit } : undefined
  });
}

/**
 * 排队队列（大屏/现场指引）。
 * 审计修复：大屏原先用 `workbench/pending?tab=queue_waiting|queue_calling|queue_passed`
 * 分三次拉队列，同样是不被识别的 Tab → 三个队列拿到同一份全量单。
 * 改为一次拿全量再按 status（waiting/calling/passed/done）分组，请求数从 3 降到 1。
 */
export function fetchQueueList(queueType?: string) {
  if (isReservationDemo()) return demoApi.fetchQueueList(queueType);
  return request<Api.Reservation.QueueTicket[]>({
    url: '/reservation/queue/list',
    method: 'get',
    params: queueType ? { queueType } : undefined
  });
}

/** 叫号 */
export function callQueue(data: { ticketNo: string; windowId?: string }) {
  if (isReservationDemo()) return demoApi.callQueue(data);
  return request<null>({
    url: '/reservation/queue/call',
    method: 'post',
    data
  });
}

/** 过号（policy：requeue / void / reschedule） */
export function passQueue(data: { ticketNo: string; policy: string }) {
  if (isReservationDemo()) return demoApi.passQueue(data);
  return request<null>({
    url: '/reservation/queue/passed',
    method: 'post',
    data
  });
}

/**
 * 催办待办。
 * 入参是待办 id（fe_rsv_order_task.id），不是订单 id；
 * 20261009-audit：后端 workbenchPending 已对派单员三 Tab 行补 taskId，工作台页已接出按钮。
 */
export function urgeWorkbenchTask(taskId: string, reason?: string) {
  if (isReservationDemo()) return demoApi.urgeWorkbenchTask(taskId, reason);
  return request<null>({
    url: `/reservation/workbench/${taskId}/urge`,
    method: 'post',
    params: reason ? { reason } : undefined
  });
}

/**
 * 加入候补（时段满时）。
 * 返回候补条目（含 seq 位次 / aheadCount 前面还有几位）。
 */
export function joinWaiting(data: { slotId: string; resourceId?: string }) {
  if (isReservationDemo()) return demoApi.joinWaiting(data);
  return request<Api.Reservation.Waiting>({
    url: `/reservation/waiting/${data.slotId}`,
    method: 'post',
    data: { resourceId: data.resourceId }
  });
}

/** 候补队列（某时段），按加入顺序，含状态与确认窗口 */
export function fetchWaitingList(slotId: string) {
  if (isReservationDemo()) return demoApi.fetchWaitingList(slotId);
  return request<Api.Reservation.Waiting[]>({
    url: '/reservation/waiting/list',
    method: 'get',
    params: { slotId }
  });
}

/**
 * 受约人处理任务（接单/拒单/转派）。
 * 20261009-audit 补齐：ProviderController 的 POST /reservation/provider/{taskId}/handle
 * 已实现 accept/reject/transfer 三分支，前端此前从未封装——provider 页没有接单/拒单按钮，
 * 受约人在 ASSIGNED 态页面只显示改期/改人，实际承接动作走不通。
 * reject 时 opinion 必填（后端 handleTask → confirmProvider 强校验）。
 */
export function handleProviderTask(data: {
  taskId: string;
  action: 'accept' | 'reject' | 'transfer';
  opinion?: string;
}) {
  if (isReservationDemo()) return demoApi.handleProviderTask(data);
  return request<null>({
    url: `/reservation/provider/${data.taskId}/handle`,
    method: 'post',
    params: { action: data.action, opinion: data.opinion }
  });
}

/** 服务执行详情：服务表单 + 签到 + 结果表单 schema */
export function fetchExecuteDetail(orderId: string) {
  if (isReservationDemo()) return demoApi.fetchExecuteDetail(orderId);
  return request<Api.Reservation.OrderDetail>({
    url: '/reservation/execute/detail',
    method: 'get',
    params: { orderId }
  });
}

/** 服务执行提交：服务记录 + 结果 + 附件 */
export function submitExecute(data: {
  orderId: string;
  formData: Record<string, unknown>;
  resultData: Record<string, unknown>;
  attachments: string[];
}) {
  if (isReservationDemo()) return demoApi.submitExecute(data);
  return request<null>({
    url: '/reservation/execute/submit',
    method: 'post',
    data
  });
}

/** 门禁核验（核验设备调用，匿名）。审计修复：gateId 可选；返回含 zones，与后端 AccessVerifyResultVO 对齐 */
export function accessVerify(data: {
  token?: string;
  dynamicToken?: string;
  idNo?: string;
  gateId?: string;
  verifyMode: string;
  deviceIp?: string;
}) {
  if (isReservationDemo()) return demoApi.accessVerify(data);
  return request<{ allow: boolean; reason: string; zones?: string; orderId?: string }>({
    url: '/reservation/access/verify',
    method: 'post',
    data
  });
}

/** 出场核销（审计修复：gateId 可选；后端返回核验结果非空） */
export function accessCheckout(data: { orderId: string; gateId?: string }) {
  if (isReservationDemo()) return demoApi.accessCheckout(data);
  return request<{ allow: boolean; reason: string; orderId?: string }>({
    url: '/reservation/access/checkout',
    method: 'post',
    data
  });
}

/** 部门统计 */
export function fetchDeptStat(params: { dateFrom: string; dateTo: string; bizForm?: string; deptId?: string }) {
  if (isReservationDemo()) return demoApi.fetchDeptStat(params);
  return request<Api.Reservation.DeptStat[]>({
    url: '/reservation/stat/dept',
    method: 'get',
    params
  });
}

/**
 * 部门统计导出（真 xlsx）。
 * 20261009-audit：导出走 useDownload 的 download(url, params, filename)，
 * 它需要的是路径字符串而不是 request config，因此这里只导出常量；
 * 但路径仍归属本出口，避免页面把接口字面量抄进 .vue（此前 stat 页就是直接写死的）。
 */
export const STAT_EXPORT_URL = '/reservation/stat/export';

/** BI 面板数据（大屏轮询用） */
export function fetchBiPanel(panelId: string) {
  if (isReservationDemo()) return demoApi.fetchBiPanel(panelId);
  return request<Api.Reservation.BiPanel>({
    url: '/reservation/bi/panel',
    method: 'get',
    params: { panelId }
  });
}
