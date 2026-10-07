/**
 * 20261007-chenweihua
 * 订单链路接口：提交/查询/取消/改约/审批/确认/评价/外部免登/排队。
 */
import { request } from '@/service/request';

/** 提交预约申请，返回订单 id */
export function submitOrder(data: Record<string, unknown>) {
  return request<string>({
    url: '/reservation/order/submit',
    method: 'post',
    data
  });
}

/** 订单分页（台账/我的单据共用） */
export function fetchOrderPage(params: {
  pageNum?: number;
  pageSize?: number;
  bizForm?: string;
  status?: string;
  orderNo?: string;
  applicantName?: string;
  deptId?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  return request<Api.Reservation.PageListResult<Api.Reservation.Order>>({
    url: '/reservation/order/page',
    method: 'get',
    params
  });
}

/** 订单详情：步骤条/时间轴/动作列表/表单快照/凭证均由此返回 */
export function fetchOrderDetail(id: string) {
  return request<Api.Reservation.OrderDetail>({
    url: `/reservation/order/${id}`,
    method: 'get'
  });
}

/** 取消订单（强制填原因） */
export function cancelOrder(data: { id: string; reason: string }) {
  return request<null>({
    url: '/reservation/order/cancel',
    method: 'post',
    data
  });
}

/** 改约 */
export function rescheduleOrder(data: {
  id: string;
  newSlotId?: string;
  newResourceId?: string;
  changeFields: string[];
}) {
  return request<null>({
    url: '/reservation/order/reschedule',
    method: 'post',
    data
  });
}

/** 审批/受理（approved=false 时 comment 必填） */
export function approvalOrder(data: { id: string; approved: boolean; comment?: string }) {
  return request<null>({
    url: '/reservation/order/approval',
    method: 'post',
    data
  });
}

/** 双确认（申请人/受约人通用） */
export function confirmOrder(id: string) {
  return request<null>({
    url: '/reservation/order/confirm',
    method: 'post',
    data: { id }
  });
}

/** 周期预约提交，返回子单 id 列表 + 失败原因由后端聚合 */
export function submitRecurringOrder(data: Record<string, unknown>) {
  return request<string[]>({
    url: '/reservation/recurring/submit',
    method: 'post',
    data
  });
}

/** 提交评价 */
export function submitReview(data: {
  orderId: string;
  score: number;
  tags: string[];
  content: string;
  anonymous?: boolean;
}) {
  return request<null>({
    url: '/reservation/order/review',
    method: 'post',
    data
  });
}

/** 签到（二维码/核销码/定位/手动四模式） */
export function checkin(data: { orderId: string; mode: string; qrToken?: string; lat?: number; lng?: number }) {
  return request<null>({
    url: '/reservation/checkin',
    method: 'post',
    data
  });
}

/** 取号 */
export function takeQueueTicket(orderId: string) {
  return request<string>({
    url: '/reservation/queue/ticket',
    method: 'post',
    data: { orderId }
  });
}

/** 外部人员：发验证码（匿名） */
export function sendExternalCode(mobile: string) {
  return request<null>({
    url: '/reservation/external/send-code',
    method: 'post',
    data: { mobile }
  });
}

/** 外部人员：验证码登录（匿名），返回 token */
export function externalLogin(data: { mobile: string; code: string }) {
  return request<string>({
    url: '/reservation/external/login',
    method: 'post',
    data
  });
}

/** 外部人员：凭手机号查我的单（匿名，后端校验归属） */
export function fetchExternalOrders(mobile: string) {
  return request<Api.Reservation.ExternalOrder[]>({
    url: '/reservation/external/orders',
    method: 'get',
    params: { mobile }
  });
}
