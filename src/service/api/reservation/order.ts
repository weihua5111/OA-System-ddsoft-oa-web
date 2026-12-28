/**
 * 20261007-chenweihua
 * 订单链路接口：提交/查询/取消/改约/审批/确认/评价/外部免登/排队。
 *
 * 20261228-chenweihua：接入演示数据层——演示开关开启时走内存库（写操作即时生效），
 * 关闭时走真实后端；函数签名与返回形状保持不变。
 */
import { request } from '@/service/request';
import { isReservationDemo } from './demo/mode';
import { reservationDemoApi as demoApi } from './demo';

/** 提交预约申请，返回订单 id */
export function submitOrder(data: Record<string, unknown>) {
  if (isReservationDemo()) return demoApi.submitOrder(data);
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
  if (isReservationDemo()) return demoApi.fetchOrderPage(params);
  return request<Api.Reservation.PageListResult<Api.Reservation.Order>>({
    url: '/reservation/order/page',
    method: 'get',
    params
  });
}

/** 订单详情：步骤条/时间轴/动作列表/表单快照/凭证均由此返回 */
export function fetchOrderDetail(id: string) {
  if (isReservationDemo()) return demoApi.fetchOrderDetail(id);
  return request<Api.Reservation.OrderDetail>({
    url: `/reservation/order/${id}`,
    method: 'get'
  });
}

/** 取消订单（强制填原因） */
export function cancelOrder(data: { id: string; reason: string }) {
  if (isReservationDemo()) return demoApi.cancelOrder(data);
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
  if (isReservationDemo()) return demoApi.rescheduleOrder(data);
  return request<null>({
    url: '/reservation/order/reschedule',
    method: 'post',
    data
  });
}

/** 审批/受理（approved=false 时 comment 必填） */
export function approvalOrder(data: { id: string; approved: boolean; comment?: string }) {
  if (isReservationDemo()) return demoApi.approvalOrder(data);
  return request<null>({
    url: '/reservation/order/approval',
    method: 'post',
    data
  });
}

/**
 * 受理 / 受理驳回。
 * 20261009-audit 补齐：后端 OrderController 此前无受理接口，submitted 态订单
 * 下发的 accept/reject 动作无落点（接口未实现缺口），本期后端新增
 * POST /reservation/order/accept，这里同步补上封装。
 */
export function acceptOrder(data: { id: string; accepted: boolean; comment?: string }) {
  if (isReservationDemo()) return demoApi.acceptOrder(data);
  return request<null>({
    url: '/reservation/order/accept',
    method: 'post',
    data
  });
}

/**
 * 双确认（申请人/受约人/结果三处通用，confirmType 缺省时后端按状态推断）。
 * 20261009-audit：原封装只传 id，provider_reject（拒单需必填意见）无表达途径，
 * 扩展为可选 confirmType/accepted/opinion，与后端 OrderConfirmCmd 契约对齐。
 */
export function confirmOrder(data: {
  id: string;
  confirmType?: 'provider' | 'applicant' | 'result' | string;
  accepted?: boolean;
  opinion?: string;
}) {
  if (isReservationDemo()) return demoApi.confirmOrder(data);
  return request<null>({
    url: '/reservation/order/confirm',
    method: 'post',
    data
  });
}

/**
 * 周期预约提交。
 * 20261007-chenweihua（P3-4 契约对齐）：后端返回 RecurringSubmitResultVO
 * （childOrderIds + skipped 跳过原因），与旧 string[] 不兼容——被跳过的期次
 * 必须让用户看到「哪几期没约上、为什么」，否则约了一半还以为是全成功。
 */
export function submitRecurringOrder(data: Record<string, unknown>) {
  if (isReservationDemo()) return demoApi.submitRecurringOrder(data);
  return request<Api.Reservation.RecurringSubmitResult>({
    url: '/reservation/recurring/submit',
    method: 'post',
    data
  });
}

/**
 * 提交评价。
 * 20261007-chenweihua（P4 审计修复）：原实现 POST /reservation/order/review，
 * 后端实际是 `POST /reservation/review/{orderId}`（ExecuteController），路径与字段名都不符：
 *   score        → overallScore
 *   tags(string[]) → tags(JSON 字符串)
 * 且需带 targetType（service/provider）。原实现必然 404，评价功能整体不可用。
 */
export function submitReview(data: {
  orderId: string;
  score: number;
  tags: string[];
  content: string;
  anonymous?: boolean;
  targetType?: 'service' | 'provider';
  targetId?: string;
}) {
  if (isReservationDemo()) return demoApi.submitReview(data);
  return request<null>({
    url: `/reservation/review/${data.orderId}`,
    method: 'post',
    data: {
      targetType: data.targetType ?? 'service',
      targetId: data.targetId,
      overallScore: data.score,
      tags: JSON.stringify(data.tags ?? []),
      content: data.content,
      anonymous: data.anonymous ?? false
    }
  });
}

/** 签到（二维码/核销码/定位/手动四模式） */
export function checkin(data: { orderId: string; mode: string; qrToken?: string; lat?: number; lng?: number }) {
  if (isReservationDemo()) return demoApi.checkin(data);
  return request<null>({
    url: '/reservation/checkin',
    method: 'post',
    data
  });
}

/** 取号 */
export function takeQueueTicket(orderId: string) {
  if (isReservationDemo()) return demoApi.takeQueueTicket(orderId);
  return request<string>({
    url: '/reservation/queue/ticket',
    method: 'post',
    data: { orderId }
  });
}

/**
 * 外部人员：发验证码（匿名）
 * 20261007-chenweihua：后端签名为 @RequestParam，必须走 params（查询串）而不是 data（JSON 体），
 * 否则 Spring 读不到参数直接 400「Required request parameter 'mobile' is not present」。
 */
export function sendExternalCode(mobile: string) {
  if (isReservationDemo()) return demoApi.sendExternalCode(mobile);
  return request<null>({
    url: '/reservation/external/send-code',
    method: 'post',
    params: { mobile }
  });
}

/** 外部人员：验证码登录（匿名），返回 token。同样走 params，理由同上 */
export function externalLogin(data: { mobile: string; code: string }) {
  if (isReservationDemo()) return demoApi.externalLogin(data);
  return request<string>({
    url: '/reservation/external/login',
    method: 'post',
    params: data
  });
}

/**
 * 外部人员：查我的单（匿名）
 * 20261007-chenweihua：token 为必填。后端已把「只带 mobile」判为越权——
 * 手机号可被枚举，仅凭手机号就能拉到他人全部预约。token 由 externalLogin 返回，调用方需留存。
 */
export function fetchExternalOrders(mobile: string, token: string) {
  if (isReservationDemo()) return demoApi.fetchExternalOrders(mobile, token);
  return request<Api.Reservation.ExternalOrder[]>({
    url: '/reservation/external/orders',
    method: 'get',
    params: { mobile, token }
  });
}

/**
 * 线下收款确认（收费员/申请人）。
 * 20261007-chenweihua（P4 审计修复）：后端 PayController 自始就提供 /reservation/pay/confirm，
 * 前端却从未封装——待支付订单在 UI 上没有出口，只能等超时取消。
 * channel 取值 offline/transfer/wechat/alipay/union。
 */
export function payConfirm(data: { orderId: string; amount: number; channel: string; tradeNo?: string }) {
  if (isReservationDemo()) return demoApi.payConfirm(data);
  return request<null>({
    url: '/reservation/pay/confirm',
    method: 'post',
    data
  });
}

/** 退费（仅后端取消自动触发与管理端独立通道；前端预留封装） */
export function refundOrder(data: { orderId: string; refundFee?: number; reason: string }) {
  if (isReservationDemo()) return demoApi.refundOrder(data);
  return request<null>({
    url: '/reservation/pay/refund',
    method: 'post',
    data
  });
}

/** 订单支付流水（详情页支付区块展示） */
export function fetchOrderPayList(orderId: string) {
  if (isReservationDemo()) return demoApi.fetchOrderPayList(orderId);
  return request<Api.Reservation.OrderPay[]>({
    url: '/reservation/pay/list',
    method: 'get',
    params: { orderId }
  });
}

/**
 * 管理员重开订单（唯一的逆向流转通道，强制原因）。
 * 20261009-audit：后端 OrderController#reopen 早已实现（reopen 补清位重校验 +
 * credential reissue），前端从未封装——终态订单（取消/驳回/过期）在台账页无法重新开放。
 */
export function reopenOrder(data: { id: string; reason: string }) {
  if (isReservationDemo()) return demoApi.reopenOrder(data);
  return request<null>({
    url: `/reservation/order/${data.id}/reopen`,
    method: 'post',
    params: { reason: data.reason }
  });
}
