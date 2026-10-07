/**
 * 20261007-chenweihua
 * 工作台/受约人/派单/抢单/门禁 接口。
 */
import { request } from '@/service/request';

/** 工作台/受约人待办分页（tab 由后端约定：pending_confirm/pending_service/serving/finished/pending_accept/pending_dispatch/sla_warn） */
export function fetchWorkbenchPending(params: { pageNum?: number; pageSize?: number; tab: string; keyword?: string }) {
  return request<Api.Reservation.PageListResult<Api.Reservation.Order>>({
    url: '/reservation/workbench/pending',
    method: 'get',
    params
  });
}

/** 手动派单 */
export function manualDispatch(data: { orderId: string; providerUserId: string }) {
  return request<null>({
    url: '/reservation/dispatch/manual',
    method: 'post',
    data
  });
}

/** 自动派单，返回派单结果（含候选与命中原因） */
export function autoDispatch(orderId: string) {
  return request<Api.Reservation.DispatchCandidate[]>({
    url: '/reservation/dispatch/auto',
    method: 'post',
    data: { orderId }
  });
}

/** 转派 */
export function transferOrder(data: { orderId: string; toUserId: string; reason: string }) {
  return request<null>({
    url: '/reservation/order/transfer',
    method: 'post',
    data
  });
}

/** 抢单（先到先得，失败后端返回明确错误） */
export function claimGrab(orderId: string) {
  return request<null>({
    url: '/reservation/grab/claim',
    method: 'post',
    data: { orderId }
  });
}

/** 服务执行详情：服务表单 + 签到 + 结果表单 schema */
export function fetchExecuteDetail(orderId: string) {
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
  return request<{ allow: boolean; reason: string; zones?: string; orderId?: string }>({
    url: '/reservation/access/verify',
    method: 'post',
    data
  });
}

/** 出场核销（审计修复：gateId 可选；后端返回核验结果非空） */
export function accessCheckout(data: { orderId: string; gateId?: string }) {
  return request<{ allow: boolean; reason: string; orderId?: string }>({
    url: '/reservation/access/checkout',
    method: 'post',
    data
  });
}

/** 部门统计 */
export function fetchDeptStat(params: { dateFrom: string; dateTo: string; bizForm?: string; deptId?: string }) {
  return request<Api.Reservation.DeptStat[]>({
    url: '/reservation/stat/dept',
    method: 'get',
    params
  });
}

/** BI 面板数据（大屏轮询用） */
export function fetchBiPanel(panelId: string) {
  return request<Api.Reservation.BiPanel>({
    url: '/reservation/bi/panel',
    method: 'get',
    params: { panelId }
  });
}
