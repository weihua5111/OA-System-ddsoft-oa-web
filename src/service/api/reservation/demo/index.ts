/**
 * 20261228-chenweihua
 * 预约演示接口实现：覆盖 service / portal / order / workbench / credential / admin 全部导出函数。
 *
 * 依赖：demo/store.ts、demo/seed.ts、demo/helpers.ts
 * 被依赖：src/service/api/reservation/*.ts（isReservationDemo() 为真时走这里）
 * 约束：
 *   1. 所有函数返回扁平请求形状（demoOk/demoFail），与真实 request<T> 同构；
 *   2. 订单/配置的写操作直接变更内存库，页面重新查询即见结果，不需要刷新浏览器；
 *   3. 不外泄任何真实敏感值（支付渠道只回掩码）。
 */
import {
  applyOrderStatus,
  demoDb,
  findOrder,
  findService,
  getRuntime,
  nextId,
  nowText,
  pageOf,
  pushTrace,
  removeRow,
  upsertRow
} from './store';
import {
  STATUS_COLORS,
  STATUS_LABELS,
  buildActions,
  buildSteps,
  fmtDateTime,
  fmtDay,
  makeCredential,
  pad2
} from './seed';
import { demoFail, demoOk } from './helpers';
import type { DemoOrderRow, DemoServiceRow } from './types';

type OrderStatus = Api.Reservation.OrderStatus;
type BizForm = Api.Reservation.BizForm;

/* ---------------- 通用小工具 ---------------- */

function maskValue(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.length <= 4) return `${s.slice(0, 1)}***`;
  return `${s.slice(0, 2)}${'*'.repeat(Math.max(2, s.length - 4))}${s.slice(-2)}`;
}

function pickOrder(id: unknown): DemoOrderRow | undefined {
  return findOrder(String(id ?? ''));
}

function defaultCandidates(): Api.Reservation.DispatchCandidate[] {
  return [
    {
      userId: 'u-zhang',
      userName: '张伟（运维工程师）',
      loadToday: 2,
      score: 92,
      distanceKm: 1.2,
      matchReason: '能力匹配 + 距离最近',
      tags: ['桌面运维', '网络']
    },
    {
      userId: 'u-li',
      userName: '李娜（运维工程师）',
      loadToday: 4,
      score: 85,
      distanceKm: 2.4,
      matchReason: '能力匹配',
      tags: ['桌面运维']
    },
    {
      userId: 'u-wang',
      userName: '王强（维修技师）',
      loadToday: 1,
      score: 88,
      distanceKm: 0.8,
      matchReason: '负载最低',
      tags: ['空调', '水电']
    },
    {
      userId: 'u-zhao',
      userName: '赵敏（保洁员）',
      loadToday: 3,
      score: 80,
      distanceKm: 1.9,
      matchReason: '区域匹配',
      tags: ['保洁']
    }
  ];
}

function applyFormRules() {
  return [
    { type: 'input', field: 'contact', title: '联系人', props: { placeholder: '请输入联系人' } },
    { type: 'input', field: 'mobile', title: '联系电话', props: { placeholder: '请输入手机号' } },
    { type: 'textarea', field: 'purpose', title: '用途说明', props: { placeholder: '请简要说明用途' } }
  ];
}

function newOrderId(): string {
  demoDb.nextSeq += 1;
  return String(6000 + demoDb.nextSeq);
}

function newOrderNo(id: string): string {
  const d = new Date();
  return `RS${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${id}`;
}

/* ---------------- service 域 ---------------- */

function serviceCatalog(params: {
  pageNum?: number;
  pageSize?: number;
  sceneId?: string;
  bizForm?: string;
  keyword?: string;
}) {
  const kw = String(params.keyword ?? '')
    .trim()
    .toLowerCase();
  const list = demoDb.services.filter(s => {
    if (params.sceneId && s.sceneId !== params.sceneId) return false;
    if (params.bizForm && s.bizForm !== params.bizForm) return false;
    if (kw) {
      const hay = `${s.name}${s.summary ?? ''}${s.description ?? ''}${s.sceneName ?? ''}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
  return demoOk(pageOf(list, { pageNum: params.pageNum, pageSize: params.pageSize }));
}

function serviceDetail(id: string) {
  const svc = findService(id);
  if (!svc) return demoFail<Api.Reservation.ServiceCatalogItem>('服务不存在');
  return demoOk(svc);
}

function fetchResources(params: {
  pageNum?: number;
  pageSize?: number;
  serviceId?: string;
  type?: string;
  keyword?: string;
}) {
  const list = demoDb.resources.filter(r => {
    if (params.serviceId && String(r.serviceId ?? '') !== String(params.serviceId)) return false;
    if (params.type && r.resourceType !== params.type) return false;
    return true;
  });
  return demoOk(pageOf(list, { pageNum: params.pageNum, pageSize: params.pageSize, keyword: params.keyword }));
}

function fetchKb(params: { pageNum?: number; pageSize?: number; faultCodeId?: string; keyword?: string }) {
  const list = demoDb.kb.filter(k => !params.faultCodeId || k.faultCodeId === params.faultCodeId);
  return demoOk(pageOf(list, { pageNum: params.pageNum, pageSize: params.pageSize, keyword: params.keyword }));
}

function fetchFaultCodeTree() {
  return demoOk(demoDb.faultCodes);
}

/* ---------------- portal 域 ---------------- */

function fetchPortalConfig(portalKey: string) {
  const cfg = demoDb.portals[portalKey] ?? demoDb.portals.booking;
  return demoOk(cfg);
}

function fetchServiceRuntimeConfig(serviceId: string) {
  return demoOk(getRuntime(serviceId));
}

function fetchSlots(params: { serviceId: string; dateFrom: string; dateTo: string; resourceId?: string }) {
  const list = demoDb.slots.filter(s => {
    if (String(s.serviceId) !== String(params.serviceId)) return false;
    if (params.resourceId && s.resourceId !== params.resourceId) return false;
    const day = s.slotTime.slice(0, 10);
    if (params.dateFrom && day < params.dateFrom) return false;
    if (params.dateTo && day > params.dateTo) return false;
    return true;
  });
  return demoOk(list);
}

/* ---------------- order 域 ---------------- */

interface SubmittedOrderCtx {
  svc: DemoServiceRow;
  rt: Api.Reservation.ServiceRuntimeConfig;
  slot: Api.Reservation.Slot | undefined;
  data: Record<string, unknown>;
  formData: Record<string, unknown>;
  id: string;
  created: Date;
}

function buildSubmittedOrder(ctx: SubmittedOrderCtx): DemoOrderRow {
  const { svc, rt, slot, data, formData, id, created } = ctx;
  const now = fmtDateTime(created);
  const applicantName = String(formData.contact ?? data.applicantName ?? '当前登录用户');
  const start = slot ? slot.slotTime : fmtDateTime(created);
  const end = slot ? slot.endTime : fmtDateTime(new Date(created.getTime() + 3600_000));
  const slaFirstResponseAt = rt.needAccept
    ? fmtDateTime(new Date(created.getTime() + (rt.sla?.firstResponseMin ?? 30) * 60_000))
    : undefined;
  return {
    id,
    orderNo: newOrderNo(id),
    bizForm: svc.bizForm,
    serviceId: svc.id,
    taskId: `task-${id}`,
    status: 'submitted',
    serviceName: svc.name,
    applicantName,
    deptName: String(data.deptName ?? '行政部'),
    slotTime: start,
    endTime: end,
    prio: String(data.prio ?? 'normal'),
    slaFirstResponseAt,
    slaResolveAt: fmtDateTime(new Date(created.getTime() + (rt.sla?.resolveMin ?? 240) * 60_000)),
    createTime: now,
    steps: buildSteps('submitted', rt),
    traces: [
      {
        action: 'submit',
        statusLabel: '提交申请',
        operator: applicantName,
        time: now,
        remark: String(formData.purpose ?? '')
      }
    ],
    actions: buildActions('submitted'),
    applyFormSnapshot: {
      rules: applyFormRules(),
      values: { contact: applicantName, mobile: String(formData.mobile ?? ''), purpose: String(formData.purpose ?? '') }
    },
    applicantMobile: String(formData.mobile ?? ''),
    resourceId: data.resourceId ? String(data.resourceId) : slot?.resourceId,
    slotId: slot?.id
  };
}

function submitOrder(data: Record<string, unknown>) {
  const serviceId = String(data.serviceId ?? '');
  const svc = findService(serviceId);
  if (!svc) return demoFail<string>('服务不存在，无法提交预约');
  const rt = getRuntime(serviceId);
  const slot = data.slotId ? demoDb.slots.find(s => s.id === String(data.slotId)) : undefined;
  if (slot) {
    if (slot.remain <= 0) return demoFail<string>('所选时段已约满，请选择其他时段或加入候补');
    slot.bookedCount += 1;
    slot.remain = Math.max(0, slot.capacity - slot.bookedCount);
  }
  const formData = (data.formData as Record<string, unknown> | undefined) ?? {};
  const id = newOrderId();
  const order = buildSubmittedOrder({ svc, rt, slot, data, formData, id, created: new Date() });
  demoDb.orders.unshift(order);
  return demoOk(id);
}

function fetchOrderPage(params: {
  pageNum?: number;
  pageSize?: number;
  bizForm?: string;
  status?: string;
  orderNo?: string;
  applicantName?: string;
  deptId?: string;
  dateFrom?: string;
  dateTo?: string;
  keyword?: string;
}) {
  let list = [...demoDb.orders];
  if (params.bizForm) list = list.filter(o => o.bizForm === params.bizForm);
  if (params.status) list = list.filter(o => o.status === params.status);
  if (params.orderNo) list = list.filter(o => o.orderNo.includes(String(params.orderNo)));
  if (params.applicantName) list = list.filter(o => (o.applicantName ?? '').includes(String(params.applicantName)));
  if (params.dateFrom) list = list.filter(o => o.createTime.slice(0, 10) >= String(params.dateFrom));
  if (params.dateTo) list = list.filter(o => o.createTime.slice(0, 10) <= String(params.dateTo));
  const kw = String(params.keyword ?? '')
    .trim()
    .toLowerCase();
  if (kw) {
    list = list.filter(o => `${o.orderNo}${o.serviceName}${o.applicantName ?? ''}`.toLowerCase().includes(kw));
  }
  return demoOk(pageOf(list, { pageNum: params.pageNum, pageSize: params.pageSize }));
}

function fetchOrderDetail(id: string) {
  const order = pickOrder(id);
  if (!order) return demoFail<Api.Reservation.OrderDetail>('订单不存在');
  return demoOk(order);
}

function cancelOrder(data: { id: string; reason: string }) {
  const order = pickOrder(data.id);
  if (!order) return demoFail<null>('订单不存在');
  applyOrderStatus(order, 'cancelled');
  order.cancelReason = data.reason;
  pushTrace(order, 'cancel', '取消预约', order.applicantName ?? '申请人', data.reason);
  return demoOk(null);
}

function rescheduleOrder(data: { id: string; newSlotId?: string; newResourceId?: string; changeFields: string[] }) {
  const order = pickOrder(data.id);
  if (!order) return demoFail<null>('订单不存在');
  const slot = data.newSlotId ? demoDb.slots.find(s => s.id === data.newSlotId) : undefined;
  if (slot) {
    order.slotTime = slot.slotTime;
    order.endTime = slot.endTime;
    order.slotId = slot.id;
    order.resourceId = slot.resourceId;
  }
  if (data.newResourceId) order.resourceId = data.newResourceId;
  pushTrace(order, 'reschedule', '改约成功', '系统', slot ? `新时段 ${slot.slotTime}` : undefined);
  return demoOk(null);
}

function approvalOrder(data: { id: string; approved: boolean; comment?: string }) {
  const order = pickOrder(data.id);
  if (!order) return demoFail<null>('订单不存在');
  if (data.approved) {
    // 20261228-chenweihua：原实现无条件写回 accepted，accepted 态点「通过审批」状态不推进，
    // 动作列表仍是「通过审批/审批驳回」。按运行时配置推进到下一步。
    if (order.status === 'accepted') {
      const rt = getRuntime(order.serviceId ?? '');
      if (rt.needDispatch) {
        order.providerUserName ??= '待定受约人';
        applyOrderStatus(order, 'assigned');
      } else if (rt.needPay) {
        applyOrderStatus(order, 'pending_payment');
      } else {
        applyOrderStatus(order, 'confirmed');
      }
    } else {
      applyOrderStatus(order, 'accepted');
    }
    pushTrace(order, 'approve', '审批通过', '调度员-刘敏');
  } else {
    applyOrderStatus(order, 'rejected');
    order.rejectReason = data.comment ?? '审批驳回';
    pushTrace(order, 'reject_approval', '审批驳回', '调度员-刘敏', data.comment);
  }
  return demoOk(null);
}

function acceptOrder(data: { id: string; accepted: boolean; comment?: string }) {
  const order = pickOrder(data.id);
  if (!order) return demoFail<null>('订单不存在');
  if (data.accepted) {
    applyOrderStatus(order, 'accepted');
    pushTrace(order, 'accept', '受理通过', '调度员-刘敏');
  } else {
    applyOrderStatus(order, 'rejected');
    order.rejectReason = data.comment ?? '受理驳回';
    pushTrace(order, 'reject', '受理驳回', '调度员-刘敏', data.comment);
  }
  return demoOk(null);
}

function applyConfirmReject(order: DemoOrderRow, ctx: { confirmType: string; opinion?: string }) {
  applyOrderStatus(order, 'rejected');
  order.rejectReason = ctx.opinion ?? '拒单';
  const isProvider = ctx.confirmType === 'provider';
  pushTrace(
    order,
    isProvider ? 'provider_reject' : 'reject',
    isProvider ? '受约人拒单' : '已拒绝',
    order.providerUserName ?? '受约人',
    ctx.opinion
  );
}

function confirmOrder(data: { id: string; confirmType?: string; accepted?: boolean; opinion?: string }) {
  const order = pickOrder(data.id);
  if (!order) return demoFail<null>('订单不存在');
  const confirmType = data.confirmType ?? (order.status === 'assigned' ? 'provider' : 'applicant');
  if (data.accepted === false) {
    applyConfirmReject(order, { confirmType, opinion: data.opinion });
    return demoOk(null);
  }
  const rt = getRuntime(order.serviceId ?? '');
  if (confirmType === 'provider') {
    if (order.status === 'assigned') {
      applyOrderStatus(order, 'provider_confirmed');
      pushTrace(order, 'provider_confirm', '受约人已确认', order.providerUserName ?? '受约人');
    } else {
      applyOrderStatus(order, 'confirmed');
      pushTrace(order, 'confirm', '预约成立', order.providerUserName ?? '受约人');
    }
    return demoOk(null);
  }
  // 结果确认 / 申请人确认
  if (order.status === 'finished' || confirmType === 'result') {
    applyOrderStatus(order, rt.needReview ? 'result_confirmed' : 'completed');
    pushTrace(order, 'result', '结果已确认', order.applicantName ?? '申请人');
    return demoOk(null);
  }
  if (order.status === 'servicing') {
    applyOrderStatus(order, 'finished');
    pushTrace(order, 'finish', '服务完成，待确认结果', order.providerUserName ?? '服务人员');
    return demoOk(null);
  }
  applyOrderStatus(order, 'confirmed');
  pushTrace(order, 'confirm', '预约成立', order.applicantName ?? '申请人');
  return demoOk(null);
}

function recurringDates(data: Record<string, unknown>): string[] {
  const mode = String(data.mode ?? 'weekly');
  const startStr = String(data.startDate ?? fmtDay(new Date()));
  const parts = startStr.split('-').map(Number);
  const start = new Date(parts[0] ?? new Date().getFullYear(), (parts[1] ?? 1) - 1, parts[2] ?? 1);
  const count = Math.max(1, Math.min(24, Number(data.repeatCount ?? 4) || 4));
  const weekDays = Array.isArray(data.weekDays) ? (data.weekDays as number[]).map(Number) : [start.getDay()];
  const out: string[] = [];
  if (mode === 'daily') {
    for (let i = 0; i < count; i += 1) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      out.push(fmtDay(d));
    }
    return out;
  }
  for (let w = 0; out.length < count && w < count * 3; w += 1) {
    for (const wd of [...weekDays].sort((a, b) => a - b)) {
      const offset = w * 7 + ((wd - start.getDay() + 7) % 7);
      const d = new Date(start);
      d.setDate(start.getDate() + offset);
      if (d >= start && out.length < count) out.push(fmtDay(d));
    }
  }
  return out;
}

function submitRecurringOrder(data: Record<string, unknown>) {
  const serviceId = String(data.serviceId ?? '');
  const svc = findService(serviceId);
  if (!svc) return demoFail<Api.Reservation.RecurringSubmitResult>('请先选择服务');
  const rt = getRuntime(serviceId);
  demoDb.nextSeq += 1;
  const parentOrderId = `parent-${demoDb.nextSeq}`;
  const dates = recurringDates(data);
  const childOrderIds: string[] = [];
  const skipped: Array<{ date: string; reason: string }> = [];
  for (const date of dates) {
    // 演示：周末/节假日闭馆日跳过，展示「部分成功」提示
    if (svc.id === '1' && new Date(`${date}T00:00:00`).getDay() === 0) {
      skipped.push({ date, reason: '周日会议室闭馆' });
    } else {
      const id = newOrderId();
      const now = nowText();
      const order: DemoOrderRow = {
        id,
        orderNo: newOrderNo(id),
        bizForm: svc.bizForm,
        serviceId,
        taskId: `task-${id}`,
        status: 'submitted',
        serviceName: svc.name,
        applicantName: '当前登录用户',
        deptName: '行政部',
        slotTime: `${date} 09:00`,
        endTime: `${date} 10:00`,
        prio: 'normal',
        createTime: now,
        steps: buildSteps('submitted', rt),
        traces: [
          {
            action: 'submit',
            statusLabel: '周期预约提交',
            operator: '当前登录用户',
            time: now,
            remark: `周期单 ${parentOrderId}`
          }
        ],
        actions: buildActions('submitted'),
        applyFormSnapshot: { rules: applyFormRules(), values: { contact: '当前登录用户', purpose: '周期预约' } }
      };
      demoDb.orders.unshift(order);
      childOrderIds.push(id);
    }
  }
  return demoOk({ parentOrderId, childOrderIds, skipped });
}

function submitReview(data: { orderId: string; score: number; tags: string[]; content: string; anonymous?: boolean }) {
  const order = pickOrder(data.orderId);
  if (!order) return demoFail<null>('订单不存在');
  demoDb.reviews.unshift({
    orderId: data.orderId,
    score: Number(data.score ?? 5),
    content: data.content,
    tags: data.tags ?? [],
    anonymous: data.anonymous,
    createTime: nowText()
  });
  order.reviewScore = Number(data.score ?? 5);
  const rt = getRuntime(order.serviceId ?? '');
  if (rt.needReview && order.status !== 'completed') applyOrderStatus(order, 'completed');
  pushTrace(order, 'review', '提交评价', order.applicantName ?? '申请人', `评分 ${data.score}`);
  return demoOk(null);
}

function checkin(data: { orderId: string; mode: string }) {
  const order = pickOrder(data.orderId);
  if (!order) return demoFail<null>('订单不存在');
  if (['confirmed', 'ready', 'provider_confirmed'].includes(order.status)) {
    applyOrderStatus(order, 'servicing');
  }
  pushTrace(order, 'checkin', '签到成功', order.applicantName ?? '申请人', `方式：${data.mode}`);
  return demoOk(null);
}

function takeQueueTicket(orderId: string) {
  const order = pickOrder(orderId);
  if (!order) return demoFail<string>('订单不存在');
  const count = demoDb.queueTickets.length + 1;
  const ticketNo = `A${String(count).padStart(3, '0')}`;
  demoDb.queueTickets.push({
    id: nextId('q'),
    ticketNo,
    orderId,
    queueType: order.bizForm,
    windowId: '1号窗口',
    callCount: 0,
    status: 'waiting',
    statusLabel: '等待中',
    createTime: nowText()
  });
  return demoOk(ticketNo);
}

function sendExternalCode(mobile: string) {
  if (!String(mobile ?? '').trim()) return demoFail<null>('请输入手机号');
  return demoOk(null);
}

function externalLogin(data: { mobile: string; code: string }) {
  if (!String(data.mobile ?? '').trim()) return demoFail<string>('请输入手机号');
  if (!String(data.code ?? '').trim()) return demoFail<string>('请输入验证码');
  return demoOk(`ext-token-${data.mobile}`);
}

function fetchExternalOrders(mobile: string, token: string) {
  if (!String(token ?? '').trim()) return demoFail<Api.Reservation.ExternalOrder[]>('缺少查询凭证，请先登录');
  // 20261228-chenweihua：无匹配时不再回落任意前 3 张订单，否则任意手机号都能看到别人的预约
  const matched = demoDb.orders.filter(o => o.applicantMobile === mobile);
  return demoOk(
    matched.slice(0, 10).map<Api.Reservation.ExternalOrder>(o => ({
      id: o.id,
      orderNo: o.orderNo,
      bizForm: o.bizForm,
      status: o.status,
      serviceName: o.serviceName,
      slotTime: o.slotTime,
      credential: o.credential
    }))
  );
}

function payConfirm(data: { orderId: string; amount: number; channel: string; tradeNo?: string }) {
  const order = pickOrder(data.orderId);
  if (!order) return demoFail<null>('订单不存在');
  const now = nowText();
  demoDb.pays.unshift({
    id: nextId('pay'),
    orderId: order.id,
    orderNo: order.orderNo,
    amount: Number(data.amount ?? 0),
    direction: 'pay',
    payChannel: data.channel,
    tradeNo: data.tradeNo || `T${Date.now()}`,
    status: 'success',
    paidTime: now,
    createTime: now
  });
  if (order.status === 'pending_payment') {
    applyOrderStatus(order, getRuntime(order.serviceId ?? '').needDispatch ? 'confirmed' : 'ready');
  }
  pushTrace(order, 'pay', '收款确认成功', '收费员', `金额 ¥${Number(data.amount ?? 0).toFixed(2)}`);
  return demoOk(null);
}

function refundOrder(data: { orderId: string; refundFee?: number; reason: string }) {
  const order = pickOrder(data.orderId);
  if (!order) return demoFail<null>('订单不存在');
  const now = nowText();
  demoDb.pays.unshift({
    id: nextId('pay'),
    orderId: order.id,
    orderNo: order.orderNo,
    amount: 0,
    direction: 'refund',
    refundFee: data.refundFee ?? 0,
    refundRule: data.reason,
    status: 'success',
    refundTime: now,
    createTime: now
  });
  pushTrace(order, 'refund', '退费成功', '财务', data.reason);
  return demoOk(null);
}

function fetchOrderPayList(orderId: string) {
  return demoOk(demoDb.pays.filter(p => p.orderId === orderId));
}

function reopenOrder(data: { id: string; reason: string }) {
  const order = pickOrder(data.id);
  if (!order) return demoFail<null>('订单不存在');
  order.cancelReason = undefined;
  order.rejectReason = undefined;
  applyOrderStatus(order, 'submitted');
  pushTrace(order, 'reopen', '管理员重开', '管理员', data.reason);
  return demoOk(null);
}

/* ---------------- workbench 域 ---------------- */

const TAB_STATUSES: Record<string, OrderStatus[]> = {
  pending_accept: ['submitted'],
  pending_dispatch: ['accepted'],
  pending_confirm: ['assigned'],
  pending_service: ['provider_confirmed', 'confirmed', 'ready'],
  serving: ['servicing'],
  finished: ['finished', 'result_confirmed', 'completed']
};

function fetchWorkbenchPending(params: { pageNum?: number; pageSize?: number; tab: string; keyword?: string }) {
  let list = [...demoDb.orders];
  if (params.tab === 'sla_warn') {
    list = list.filter(
      o =>
        !['completed', 'cancelled', 'rejected', 'expired', 'noshow', 'passed'].includes(o.status) &&
        ['high', 'urgent'].includes(o.prio ?? 'normal')
    );
  } else {
    const statuses = TAB_STATUSES[params.tab] ?? [];
    list = statuses.length ? list.filter(o => statuses.includes(o.status)) : list;
  }
  const kw = String(params.keyword ?? '')
    .trim()
    .toLowerCase();
  if (kw) {
    list = list.filter(o => `${o.orderNo}${o.serviceName}${o.applicantName ?? ''}`.toLowerCase().includes(kw));
  }
  return demoOk(pageOf(list, { pageNum: params.pageNum, pageSize: params.pageSize }));
}

function manualDispatch(data: { orderId: string; providerUserId: string }) {
  const order = pickOrder(data.orderId);
  if (!order) return demoFail<null>('订单不存在');
  const candidates = demoDb.dispatchCandidates[order.id] ?? defaultCandidates();
  const target = candidates.find(c => c.userId === data.providerUserId);
  order.providerUserName = target?.userName ?? String(data.providerUserId);
  applyOrderStatus(order, 'assigned');
  pushTrace(order, 'dispatch', `手动派单给 ${order.providerUserName}`, '调度员-刘敏');
  return demoOk(null);
}

function autoDispatch(orderId: string) {
  const order = pickOrder(orderId);
  if (!order) return demoFail<Api.Reservation.DispatchResult>('订单不存在');
  const candidates = demoDb.dispatchCandidates[order.id] ?? defaultCandidates();
  const top = candidates[0];
  if (!top) return demoOk({ outcome: 'in_pool' as const, reason: '暂无可用候选，已进入抢单池' });
  order.providerUserName = top.userName;
  applyOrderStatus(order, 'assigned');
  pushTrace(order, 'dispatch', `自动派单给 ${top.userName}`, '系统自动派单', top.matchReason);
  return demoOk<Api.Reservation.DispatchResult>({
    outcome: 'assigned',
    providerUserId: top.userId,
    providerName: top.userName,
    taskId: order.taskId ?? `task-${order.id}`,
    reason: top.matchReason
  });
}

function fetchDispatchCandidates(orderId: string) {
  return demoOk(demoDb.dispatchCandidates[orderId] ?? defaultCandidates());
}

function transferOrder(data: { orderId: string; toUserId: string; reason: string }) {
  const order = pickOrder(data.orderId);
  if (!order) return demoFail<null>('订单不存在');
  const candidates = demoDb.dispatchCandidates[order.id] ?? defaultCandidates();
  const target = candidates.find(c => c.userId === data.toUserId);
  const name = target?.userName ?? String(data.toUserId);
  order.providerUserName = name;
  pushTrace(order, 'transfer', `转派给 ${name}`, '调度员-刘敏', data.reason);
  return demoOk(null);
}

function claimGrab(orderId: string) {
  const idx = demoDb.grabPool.findIndex(g => g.orderId === orderId);
  if (idx < 0) return demoFail<null>('该订单已被抢走或已下架');
  const order = pickOrder(orderId);
  if (!order) return demoFail<null>('订单不存在');
  demoDb.grabPool.splice(idx, 1);
  order.providerUserName = '当前受约人（演示）';
  applyOrderStatus(order, 'provider_confirmed');
  pushTrace(order, 'grab', '抢单成功', '当前受约人（演示）');
  return demoOk(null);
}

function fetchGrabPool(limit?: number) {
  // 20261228-chenweihua：remainSec 按 grabDeadline 实时计算；原先写死 3600，
  // 页面每 30s 重载一次就会把本地已递减的倒计时重置回 60:00，永不归零
  const now = Date.now();
  const items = demoDb.grabPool.map(item => {
    const deadline = new Date(String(item.grabDeadline ?? '').replace(' ', 'T')).getTime();
    const remainSec = Number.isFinite(deadline) ? Math.max(0, Math.floor((deadline - now) / 1000)) : item.remainSec;
    return { ...item, remainSec };
  });
  return demoOk(items.slice(0, limit ?? 50));
}

function fetchQueueList(queueType?: string) {
  const list = queueType ? demoDb.queueTickets.filter(t => t.queueType === queueType) : demoDb.queueTickets;
  return demoOk([...list]);
}

function callQueue(data: { ticketNo: string; windowId?: string }) {
  const ticket = demoDb.queueTickets.find(t => t.ticketNo === data.ticketNo);
  if (!ticket) return demoFail<null>('队列票不存在');
  ticket.status = 'calling';
  ticket.statusLabel = '叫号中';
  ticket.callCount = (ticket.callCount ?? 0) + 1;
  ticket.windowId = data.windowId || ticket.windowId || '1号窗口';
  return demoOk(null);
}

function passQueue(data: { ticketNo: string; policy: string }) {
  const ticket = demoDb.queueTickets.find(t => t.ticketNo === data.ticketNo);
  if (!ticket) return demoFail<null>('队列票不存在');
  if (data.policy === 'requeue') {
    ticket.status = 'waiting';
    ticket.statusLabel = '重新排队';
  } else if (data.policy === 'reschedule') {
    ticket.status = 'passed';
    ticket.statusLabel = '已过号（待改约）';
  } else {
    ticket.status = 'passed';
    ticket.statusLabel = '已过号';
  }
  return demoOk(null);
}

function urgeWorkbenchTask(taskId: string, reason?: string) {
  const order = demoDb.orders.find(o => o.taskId === taskId || o.id === taskId || `task-${o.id}` === taskId);
  if (order) pushTrace(order, 'urge', '催办', '调度员-刘敏', reason);
  return demoOk(null);
}

function joinWaiting(data: { slotId: string; resourceId?: string }) {
  const existing = demoDb.waitings.filter(w => w.slotId === data.slotId && w.status === 'waiting');
  const entry: Api.Reservation.Waiting = {
    id: nextId('w'),
    slotId: data.slotId,
    resourceId: data.resourceId,
    seq: existing.length + 1,
    aheadCount: existing.length,
    status: 'waiting',
    offerExpireTime: fmtDateTime(new Date(Date.now() + 2 * 3600_000))
  };
  demoDb.waitings.push(entry);
  return demoOk(entry);
}

function fetchWaitingList(slotId: string) {
  return demoOk(demoDb.waitings.filter(w => w.slotId === slotId));
}

function handleProviderTask(data: { taskId: string; action: 'accept' | 'reject' | 'transfer'; opinion?: string }) {
  const order =
    demoDb.orders.find(o => o.taskId === data.taskId) ??
    demoDb.orders.find(o => `task-${o.id}` === data.taskId) ??
    pickOrder(data.taskId);
  if (!order) return demoFail<null>('待办任务不存在');
  if (data.action === 'accept') {
    applyOrderStatus(order, order.status === 'assigned' ? 'provider_confirmed' : 'confirmed');
    pushTrace(order, 'provider_confirm', '受约人已接单', order.providerUserName ?? '受约人');
  } else if (data.action === 'reject') {
    if (!data.opinion) return demoFail<null>('拒单必须填写意见');
    applyOrderStatus(order, 'rejected');
    order.rejectReason = data.opinion;
    pushTrace(order, 'provider_reject', '受约人拒单', order.providerUserName ?? '受约人', data.opinion);
  } else {
    pushTrace(order, 'transfer', '受约人申请转派', order.providerUserName ?? '受约人', data.opinion);
  }
  return demoOk(null);
}

function fetchExecuteDetail(orderId: string) {
  const order = pickOrder(orderId);
  if (!order) return demoFail<Api.Reservation.OrderDetail>('订单不存在');
  return demoOk(order);
}

function submitExecute(data: {
  orderId: string;
  formData: Record<string, unknown>;
  resultData: Record<string, unknown>;
  attachments: string[];
}) {
  const order = pickOrder(data.orderId);
  if (!order) return demoFail<null>('订单不存在');
  order.serviceFormSnapshot = {
    rules: [
      { type: 'input', field: 'summary', title: '服务记录' },
      { type: 'textarea', field: 'result', title: '处理结果' }
    ],
    values: { ...data.formData, ...data.resultData, attachments: data.attachments }
  };
  order.fulfill = {
    actualStartAt: order.fulfill?.actualStartAt ?? order.slotTime,
    actualEndAt: nowText(),
    remark: String(data.resultData?.result ?? data.formData?.summary ?? '服务完成')
  };
  applyOrderStatus(order, 'finished');
  pushTrace(order, 'finish', '服务完成，待确认结果', order.providerUserName ?? '服务人员');
  return demoOk(null);
}

function accessVerify(data: {
  token?: string;
  dynamicToken?: string;
  idNo?: string;
  gateId?: string;
  verifyMode: string;
}) {
  const token = String(data.dynamicToken || data.token || '').trim();
  if (token === 'deny' || token.toUpperCase() === 'INVALID') {
    return demoOk({ allow: false, reason: '凭证无效或已过期', zones: '', orderId: undefined });
  }
  if (token) {
    const credEntry = Object.entries(demoDb.credentials).find(([, c]) => c.qrToken === token);
    if (credEntry) {
      return demoOk({ allow: true, reason: '凭证核验通过，允许通行', zones: 'A区,B区,C区', orderId: credEntry[0] });
    }
    const orderByToken = demoDb.orders.find(o => o.id === token || o.orderNo === token);
    if (orderByToken) {
      return demoOk({
        allow: true,
        reason: '订单凭证核验通过，允许通行',
        zones: 'A区,B区,C区',
        orderId: orderByToken.id
      });
    }
  }
  const idNo = String(data.idNo ?? '').trim();
  if (idNo) {
    const order = demoDb.orders[0];
    return demoOk({ allow: true, reason: '身份证件核验通过，允许通行', zones: 'A区,B区', orderId: order?.id });
  }
  return demoOk({ allow: false, reason: '未识别到有效凭证，请出示二维码或输入证件号', zones: '' });
}

function accessCheckout(data: { orderId: string; gateId?: string }) {
  const order = pickOrder(data.orderId);
  if (!order) return demoOk({ allow: false, reason: '订单不存在，无法核销', orderId: data.orderId });
  applyOrderStatus(order, 'completed');
  pushTrace(order, 'checkout', '出场核销成功', `闸机 ${data.gateId ?? '默认闸机'}`, '');
  return demoOk({ allow: true, reason: '出场核销成功', orderId: order.id });
}

function fetchDeptStat(params: { dateFrom: string; dateTo: string; bizForm?: string; deptId?: string }) {
  let list = [...demoDb.orders];
  if (params.dateFrom) list = list.filter(o => o.createTime.slice(0, 10) >= params.dateFrom);
  if (params.dateTo) list = list.filter(o => o.createTime.slice(0, 10) <= params.dateTo);
  if (params.bizForm) list = list.filter(o => o.bizForm === params.bizForm);
  const map = new Map<string, Api.Reservation.DeptStat & { scoreSum: number; scoreCount: number }>();
  for (const o of list) {
    const dept = o.deptName ?? '未分配部门';
    if (!map.has(dept)) {
      map.set(dept, {
        deptId: dept,
        deptName: dept,
        total: 0,
        completed: 0,
        cancelled: 0,
        noshow: 0,
        completeRate: 0,
        scoreSum: 0,
        scoreCount: 0
      });
    }
    const row = map.get(dept)!;
    row.total += 1;
    if (o.status === 'completed') row.completed += 1;
    if (o.status === 'cancelled' || o.status === 'rejected' || o.status === 'expired') row.cancelled += 1;
    if (o.status === 'noshow') row.noshow += 1;
    const review = demoDb.reviews.find(r => r.orderId === o.id);
    if (review) {
      row.scoreSum += review.score;
      row.scoreCount += 1;
    }
  }
  const rows = [...map.values()].map(row => {
    const { scoreSum, scoreCount, ...base } = row;
    return {
      ...base,
      avgScore: scoreCount ? Number((scoreSum / scoreCount).toFixed(1)) : undefined,
      completeRate: row.total ? Math.round((row.completed / row.total) * 100) : 0
    } satisfies Api.Reservation.DeptStat;
  });
  return demoOk(rows);
}

function fetchBiPanel(panelId: string) {
  const orders = demoDb.orders;
  const active = orders.filter(
    o => !['completed', 'cancelled', 'rejected', 'expired', 'noshow', 'passed'].includes(o.status)
  );
  const completed = orders.filter(o => o.status === 'completed');
  const today = fmtDay(new Date());
  const todayCount = orders.filter(o => o.createTime.slice(0, 10) === today).length;
  const reviews = demoDb.reviews;
  const avgScore = reviews.length ? Number((reviews.reduce((s, r) => s + r.score, 0) / reviews.length).toFixed(1)) : 0;
  const completionRate = orders.length ? Math.round((completed.length / orders.length) * 100) : 0;
  const trend = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const day = fmtDay(d);
    const count = orders.filter(
      o => o.createTime.slice(0, 10) === day || (o.slotTime ?? '').slice(0, 10) === day
    ).length;
    // 20261228-chenweihua：返回完整日期（YYYY-MM-DD），大屏模板自己 slice(5) 取 MM-DD；
    // 原先这里已截成 MM-DD，模板再截一次变成空串
    return { date: day, value: count };
  });
  const serviceCount = new Map<string, number>();
  for (const o of orders) serviceCount.set(o.serviceName, (serviceCount.get(o.serviceName) ?? 0) + 1);
  const rank = [...serviceCount.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const alerts: Api.Reservation.BiPanel['alerts'] = [];
  const urgent = orders.filter(o => o.prio === 'urgent' && active.includes(o));
  for (const o of urgent.slice(0, 2)) {
    alerts.push({ level: 'error', text: `紧急单 ${o.orderNo}（${o.serviceName}）待处理`, time: o.createTime });
  }
  const waiting = demoDb.queueTickets.filter(t => t.status === 'waiting').length;
  if (waiting > 0) alerts.push({ level: 'warn', text: `当前排队等待 ${waiting} 人，请关注叫号进度`, time: nowText() });
  const fullSlots = demoDb.slots.filter(s => s.remain <= 0).length;
  if (fullSlots > 0)
    alerts.push({ level: 'warn', text: `${fullSlots} 个时段已约满，建议开启候补或增加排班`, time: nowText() });
  return demoOk<Api.Reservation.BiPanel>({
    panelId,
    title: '预约运营驾驶舱',
    kpis: [
      { key: 'today', label: '今日预约', value: todayCount, unit: '单', trend: 12 },
      { key: 'active', label: '进行中', value: active.length, unit: '单', trend: 4 },
      { key: 'completed', label: '完成率', value: completionRate, unit: '%', trend: 2 },
      { key: 'score', label: '平均满意度', value: avgScore, unit: '分', trend: 1 },
      { key: 'grab', label: '抢单池', value: demoDb.grabPool.length, unit: '单', trend: -1 },
      { key: 'queue', label: '排队等待', value: waiting, unit: '人', trend: 0 }
    ],
    trend,
    rank,
    alerts
  });
}

/* ---------------- credential 域 ---------------- */

function fetchCredential(orderId: string) {
  const order = pickOrder(orderId);
  // 20261228-chenweihua：空/不存在订单号不要凭空签发凭证
  if (!order) return demoFail<Api.Reservation.Credential>('订单不存在，无法出示凭证');
  let cred = demoDb.credentials[orderId] ?? order.credential;
  if (!cred) {
    const rt = getRuntime(order.serviceId ?? '');
    cred = makeCredential(orderId, rt.credentialType ?? 'service_voucher', rt.qrMode);
    demoDb.credentials[orderId] = cred;
  }
  return demoOk(cred);
}

function refreshQr(orderId: string) {
  const order = pickOrder(orderId);
  if (!order) return demoFail<{ dynamicToken: string; qrUrl: string; qrExpireAt: string }>('订单不存在');
  const prev = demoDb.credentials[orderId] ?? order.credential;
  const cred = makeCredential(orderId, prev?.credentialType ?? 'service_voucher', prev?.qrMode ?? 'dynamic');
  demoDb.credentials[orderId] = cred;
  if (order) order.credential = cred;
  return demoOk({ dynamicToken: cred.qrToken ?? '', qrUrl: cred.qrUrl ?? '', qrExpireAt: cred.qrExpireAt ?? '' });
}

/* ---------------- admin 域 ---------------- */

function crudOf<T extends { id?: string; createTime?: string }>(getRows: () => T[], prefix: string) {
  return {
    page: (params: Record<string, unknown>) => demoOk(pageOf(getRows(), params)),
    save: (data: Record<string, unknown>) => {
      upsertRow(getRows(), data, prefix);
      return demoOk(null);
    },
    remove: (id: string) => {
      removeRow(getRows(), id);
      return demoOk(null);
    }
  };
}

const sceneCrud = crudOf(() => demoDb.scenes, 'scene');
const catalogCrud = crudOf(() => demoDb.catalogs, 'catalog');
const partCrud = crudOf(() => demoDb.parts, 'part');
const serviceAreaCrud = crudOf(() => demoDb.serviceAreas, 'area');
const dispatchRuleCrud = crudOf(() => demoDb.dispatchRules, 'dr');
const maintPlanCrud = crudOf(() => demoDb.maintPlans, 'mp');
const prioRuleCrud = crudOf(() => demoDb.prioRules, 'pr');
const slaCrud = crudOf(() => demoDb.slaPolicies, 'sla');
const resourceCrud = crudOf(() => demoDb.resources, 'res');
const assetCrud = crudOf(() => demoDb.assets, 'asset');
const kbCrud = crudOf(() => demoDb.kb, 'kb');

function serviceAdminPage(params: Record<string, unknown>) {
  return demoOk(pageOf(demoDb.services, params));
}

function serviceAdminSave(data: Record<string, unknown>) {
  const row = upsertRow(demoDb.services, data, 'svc');
  // 服务编排开关变化时同步刷新运行时配置，前台下单/详情立即按新开关裁剪步骤
  const rt = getRuntime(row.id);
  const next: Api.Reservation.ServiceRuntimeConfig = {
    ...rt,
    bizForm: (row.bizForm as BizForm) ?? rt.bizForm,
    slotMode: (row.slotMode as Api.Reservation.SlotMode) ?? rt.slotMode,
    resourceType: (row.resourceType as Api.Reservation.ResourceType) ?? rt.resourceType,
    needAccept: row.needAccept === undefined ? rt.needAccept : Boolean(row.needAccept),
    needDispatch: row.needDispatch === undefined ? rt.needDispatch : Boolean(row.needDispatch),
    needDoubleConfirm: row.needDoubleConfirm === undefined ? rt.needDoubleConfirm : Boolean(row.needDoubleConfirm),
    needApproval: row.needApproval === undefined ? rt.needApproval : Boolean(row.needApproval),
    needServiceForm: row.needServiceForm === undefined ? rt.needServiceForm : Boolean(row.needServiceForm),
    needStart: row.needStart === undefined ? rt.needStart : Boolean(row.needStart),
    needFinish: row.needFinish === undefined ? rt.needFinish : Boolean(row.needFinish),
    needResultConfirm: row.needResultConfirm === undefined ? rt.needResultConfirm : Boolean(row.needResultConfirm),
    needReview: row.needReview === undefined ? rt.needReview : Boolean(row.needReview),
    needPay: row.needPay === undefined ? rt.needPay : Boolean(row.needPay),
    hostCanModify: row.hostCanModify === undefined ? rt.hostCanModify : Boolean(row.hostCanModify),
    qrMode: (row.qrMode as Api.Reservation.QrMode) ?? rt.qrMode
  };
  demoDb.runtimeConfigs[row.id] = next;
  return demoOk(null);
}

function serviceAdminRemove(id: string) {
  removeRow(demoDb.services, id);
  Reflect.deleteProperty(demoDb.runtimeConfigs, id);
  return demoOk(null);
}

function slotRulePage(params: Record<string, unknown>) {
  return demoOk(pageOf(demoDb.slotRules, params));
}
function slotExceptionPage(params: Record<string, unknown>) {
  return demoOk(pageOf(demoDb.slotExceptions, params));
}
function slotSaveRule(data: Record<string, unknown>) {
  // 与后端 ScheduleConfigApplicationService.saveSlotRule 同口径校验
  if (!data.serviceId) return demoFail<null>('请选择服务');
  if (!String(data.ruleName ?? data.name ?? '').trim()) return demoFail<null>('规则名称不能为空');
  upsertRow(
    demoDb.slotRules,
    {
      status: '0',
      ...data,
      name: String(data.ruleName ?? data.name ?? ''),
      ruleName: String(data.ruleName ?? data.name ?? '')
    },
    'sr'
  );
  return demoOk(null);
}
function slotSaveException(data: Record<string, unknown>) {
  if (!data.serviceId) return demoFail<null>('请选择服务');
  if (!data.exceptionDate) return demoFail<null>('例外日期不能为空');
  if (!data.exceptionType) return demoFail<null>('例外类型不能为空');
  if (data.exceptionType === 'partial' && (!data.timeFrom || !data.timeTo))
    return demoFail<null>('部分关闭必须指定起止时间');
  if (data.exceptionType === 'capacity' && data.capacity === undefined) return demoFail<null>('调整名额必须指定名额数');
  upsertRow(demoDb.slotExceptions, { name: String(data.exceptionDate), ...data }, 'se');
  return demoOk(null);
}
function slotRemoveRule(id: string) {
  removeRow(demoDb.slotRules, id);
  return demoOk(null);
}
function slotRemoveException(id: string) {
  removeRow(demoDb.slotExceptions, id);
  return demoOk(null);
}
/** "09:00" / "09:00:00" → 当天分钟数；非法返回 null */
function parseHm(v: unknown): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

interface DaySlotCtx {
  serviceId: string;
  day: string;
  d: Date;
  startMin: number;
  endMin: number;
  slotMinutes: number;
  stepMin: number;
  capacity: number;
}

function isExceptionClosed(serviceId: string, day: string): boolean {
  return demoDb.slotExceptions.some(
    e => String(e.serviceId ?? '') === serviceId && String(e.exceptionDate ?? '') === day && e.exceptionType === 'close'
  );
}

function isPartialBlocked(hit: { serviceId: string; day: string; start: number; end: number }): boolean {
  return demoDb.slotExceptions.some(e => {
    if (String(e.serviceId ?? '') !== hit.serviceId || String(e.exceptionDate ?? '') !== hit.day) return false;
    if (e.exceptionType !== 'partial') return false;
    const ef = parseHm(e.timeFrom);
    const et = parseHm(e.timeTo);
    if (ef === null || et === null) return true;
    return hit.start < et && hit.end > ef;
  });
}

function fillDaySlots(ctx: DaySlotCtx, fallbackName: string): number {
  const resource = demoDb.resources.find(r => String(r.serviceId ?? '') === ctx.serviceId);
  let count = 0;
  for (let cur = ctx.startMin; cur + ctx.slotMinutes <= ctx.endMin; cur += ctx.stepMin) {
    // 20261228-chenweihua：与预置时段 id 同口径（含资源 id 与时分），避免生成时与已有/其他资源时段冲突
    const id = `slot-${ctx.serviceId}-${resource?.id ?? ''}-${ctx.day}-${pad2(Math.floor(cur / 60))}${pad2(cur % 60)}`;
    const exists = demoDb.slots.some(s => s.id === id);
    const blocked = isPartialBlocked({
      serviceId: ctx.serviceId,
      day: ctx.day,
      start: cur,
      end: cur + ctx.slotMinutes
    });
    if (!exists && !blocked) {
      const start = new Date(ctx.d);
      start.setHours(Math.floor(cur / 60), cur % 60, 0, 0);
      const end = new Date(start.getTime() + ctx.slotMinutes * 60_000);
      demoDb.slots.push({
        id,
        serviceId: ctx.serviceId,
        resourceId: resource?.id ?? '',
        resourceName: resource?.name ?? fallbackName,
        slotTime: fmtDateTime(start),
        endTime: fmtDateTime(end),
        capacity: ctx.capacity,
        bookedCount: 0,
        remain: ctx.capacity
      });
      count += 1;
    }
  }
  return count;
}

interface SlotRuleParams {
  serviceId: string;
  startMin: number;
  endMin: number;
  slotMinutes: number;
  stepMin: number;
  capacity: number;
  weekdays: string[];
}

function resolveSlotRule(rule: Api.Reservation.ConfigRow & Record<string, unknown>): SlotRuleParams | null {
  const serviceId = String(rule.serviceId ?? '');
  if (!serviceId) return null;
  // 20261228-chenweihua：按规则的时间范围/时长/间隔/名额铺时段
  const startMin = parseHm(rule.timeFrom) ?? 9 * 60;
  const endMin = parseHm(rule.timeTo) ?? 18 * 60;
  const slotMinutes = Number(rule.slotMinutes ?? 60) > 0 ? Number(rule.slotMinutes) : 60;
  const stepMin = Number(rule.intervalMin ?? slotMinutes) > 0 ? Number(rule.intervalMin ?? slotMinutes) : slotMinutes;
  const capacity = Number(rule.capacity ?? 1);
  const weekdays = String(rule.weekdays ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  return { serviceId, startMin, endMin, slotMinutes, stepMin, capacity, weekdays };
}

function generateForRule(params: SlotRuleParams, range: { from: Date; to: Date }, svcName: string): number {
  const days = Math.floor((range.to.getTime() - range.from.getTime()) / 86_400_000) + 1;
  let generated = 0;
  for (let i = 0; i < days; i += 1) {
    const d = new Date(range.from);
    d.setDate(range.from.getDate() + i);
    const day = fmtDay(d);
    // 生效星期：填了 weekdays 就按它过滤，没填视为每天；整日关闭的例外日跳过
    const weekdayOk = !params.weekdays.length || params.weekdays.includes(String(d.getDay()));
    if (weekdayOk && !isExceptionClosed(params.serviceId, day)) {
      const ctx: DaySlotCtx = { ...params, day, d };
      generated += fillDaySlots(ctx, svcName);
    }
  }
  return generated;
}

function slotGenerate(data: { slotRuleId: string; from: string; to: string }) {
  if (!data.slotRuleId || !data.from || !data.to) return demoFail<number>('请选择规则与日期范围');
  const from = new Date(data.from);
  const to = new Date(data.to);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
    return demoFail<number>('日期范围不合法');
  }
  const rule = demoDb.slotRules.find(r => r.id === data.slotRuleId);
  if (!rule) return demoFail<number>('时段规则不存在');
  const params = resolveSlotRule(rule);
  if (!params) return demoFail<number>('时段规则未绑定服务，无法生成时段');
  const svc = findService(params.serviceId);
  return demoOk(generateForRule(params, { from, to }, svc?.name ?? ''));
}

function collectFaultNodes(nodes: Api.Reservation.FaultCode[]): Api.Reservation.FaultCode[] {
  const out: Api.Reservation.FaultCode[] = [];
  const walk = (list: Api.Reservation.FaultCode[]) => {
    for (const n of list) {
      out.push(n);
      if (n.children?.length) walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

function faultCodeSave(data: Record<string, unknown>) {
  const id = data.id ? String(data.id) : nextId('fc');
  const node: Api.Reservation.FaultCode = {
    id,
    parentId: data.parentId ? String(data.parentId) : undefined,
    name: String(data.name ?? '未命名分类')
  };
  const all = collectFaultNodes(demoDb.faultCodes);
  const existing = all.find(n => n.id === id);
  if (node.parentId) {
    const parent = all.find(n => n.id === node.parentId);
    if (parent) {
      parent.children ??= [];
      if (existing) {
        existing.name = node.name;
      } else {
        parent.children.push(node);
      }
      return demoOk(null);
    }
  }
  if (existing) existing.name = node.name;
  else demoDb.faultCodes.push(node);
  return demoOk(null);
}

function faultCodeRemove(id: string) {
  const removeFrom = (list: Api.Reservation.FaultCode[]): boolean => {
    const idx = list.findIndex(n => n.id === id);
    if (idx >= 0) {
      list.splice(idx, 1);
      return true;
    }
    return list.some(n => (n.children ? removeFrom(n.children) : false));
  };
  removeFrom(demoDb.faultCodes);
  return demoOk(null);
}

function payChannelPage(params: Record<string, unknown>) {
  return demoOk(pageOf(demoDb.payChannels, params));
}
function payChannelGet(id: string | number) {
  const row = demoDb.payChannels.find(p => String(p.id) === String(id));
  if (!row) return demoFail<Api.Reservation.PayChannel>('支付渠道不存在');
  return demoOk(row);
}
function payChannelListEnabled(channel?: string) {
  return demoOk(demoDb.payChannels.filter(p => p.enabled === '0' && (!channel || p.channel === channel)));
}
function payChannelCreate(data: Record<string, unknown>) {
  demoDb.nextSeq += 1;
  const seq = demoDb.nextSeq;
  const row: Api.Reservation.PayChannel = {
    id: `pc-${seq}`,
    name: String(data.name ?? '未命名渠道'),
    channel: String(data.channel ?? 'offline'),
    merchantNoMask: maskValue(data.merchantNo),
    appIdMask: maskValue(data.appId),
    certConfigured: Boolean(data.certPath),
    privateKeyConfigured: Boolean(data.privateKeyPath),
    apiUrl: String(data.apiUrl ?? ''),
    notifyUrl: String(data.notifyUrl ?? ''),
    minAmount: Number(data.minAmount ?? 0),
    feeRate: Number(data.feeRate ?? 0),
    settleAccount: String(data.settleAccount ?? ''),
    refundSupport: String(data.refundSupport ?? '0'),
    priority: Number(data.priority ?? 0),
    sandbox: String(data.sandbox ?? '0'),
    enabled: String(data.enabled ?? '0'),
    remark: String(data.remark ?? ''),
    createTime: nowText()
  };
  demoDb.payChannels.unshift(row);
  return demoOk(seq);
}
function payChannelUpdate(data: Record<string, unknown>) {
  const idx = demoDb.payChannels.findIndex(p => String(p.id) === String(data.id));
  if (idx < 0) return demoFail<number>('支付渠道不存在');
  const prev = demoDb.payChannels[idx];
  const next: Api.Reservation.PayChannel = {
    ...prev,
    name: data.name === undefined ? prev.name : String(data.name),
    channel: data.channel === undefined ? prev.channel : String(data.channel),
    merchantNoMask: data.merchantNo ? maskValue(data.merchantNo) : prev.merchantNoMask,
    appIdMask: data.appId ? maskValue(data.appId) : prev.appIdMask,
    certConfigured: data.certPath ? true : prev.certConfigured,
    privateKeyConfigured: data.privateKeyPath ? true : prev.privateKeyConfigured,
    apiUrl: data.apiUrl === undefined ? prev.apiUrl : String(data.apiUrl),
    notifyUrl: data.notifyUrl === undefined ? prev.notifyUrl : String(data.notifyUrl),
    minAmount: data.minAmount === undefined ? prev.minAmount : Number(data.minAmount),
    feeRate: data.feeRate === undefined ? prev.feeRate : Number(data.feeRate),
    settleAccount: data.settleAccount === undefined ? prev.settleAccount : String(data.settleAccount),
    refundSupport: data.refundSupport === undefined ? prev.refundSupport : String(data.refundSupport),
    priority: data.priority === undefined ? prev.priority : Number(data.priority),
    sandbox: data.sandbox === undefined ? prev.sandbox : String(data.sandbox),
    enabled: data.enabled === undefined ? prev.enabled : String(data.enabled),
    remark: data.remark === undefined ? prev.remark : String(data.remark)
  };
  demoDb.payChannels[idx] = next;
  return demoOk(1);
}
function payChannelRemove(id: string) {
  removeRow(demoDb.payChannels, id);
  return demoOk(1);
}

function formDefPage(params: Record<string, unknown>) {
  return demoOk(pageOf(demoDb.formDefs, params));
}
function formDefGetByType(serviceId: number | string, formType: string) {
  const found = demoDb.formDefs.find(f => String(f.serviceId ?? '') === String(serviceId) && f.formType === formType);
  if (found) return demoOk(found);
  const empty: Api.Reservation.FormDef = {
    serviceId: Number(serviceId) || null,
    formType: formType as Api.Reservation.FormDef['formType'],
    formName: '',
    formContent: '[]',
    formOption: '{}',
    version: 0,
    status: 'enabled'
  };
  return demoOk(empty);
}
function formDefSave(data: Record<string, unknown>) {
  const serviceId = data.serviceId === undefined || data.serviceId === null ? null : Number(data.serviceId);
  const formType = String(data.formType ?? 'apply');
  const idx = demoDb.formDefs.findIndex(
    f =>
      (data.id !== undefined && String(f.id) === String(data.id)) ||
      (serviceId !== null && f.serviceId === serviceId && f.formType === formType)
  );
  if (idx >= 0) {
    const prev = demoDb.formDefs[idx];
    const contentChanged =
      data.formContent !== undefined && String(data.formContent) !== String(prev.formContent ?? '');
    demoDb.formDefs[idx] = {
      ...prev,
      ...data,
      id: prev.id,
      serviceId,
      formType: formType as Api.Reservation.FormDef['formType'],
      version: contentChanged ? (prev.version ?? 0) + 1 : prev.version,
      updateTime: nowText()
    } as Api.Reservation.FormDef;
    return demoOk(null);
  }
  upsertRow(demoDb.formDefs, { ...data, serviceId, formType, version: 1, status: 'enabled' }, 'form');
  return demoOk(null);
}
function formDefRemove(id: string) {
  removeRow(demoDb.formDefs, id);
  return demoOk(null);
}

function flowTemplatePage(params: Record<string, unknown>) {
  return demoOk(pageOf(demoDb.flowTemplates, params));
}
function flowTemplateDetail(id: string) {
  const row = demoDb.flowTemplates.find(t => t.id === id);
  if (!row) return demoFail<Api.Reservation.FlowTemplate>('流程模板不存在');
  return demoOk(row);
}
function flowTemplateSteps(id: string) {
  return demoOk(demoDb.flowSteps.filter(s => s.templateId === id));
}
function flowTemplateSave(data: { template: Record<string, unknown>; steps: Array<Record<string, unknown>> }) {
  const template = upsertRow(demoDb.flowTemplates, { ...data.template }, 'ft');
  const templateId = String(template.id);
  const existingIdx = demoDb.flowSteps.findIndex(s => s.templateId === templateId);
  const steps = (data.steps ?? []).map((s, i) => ({
    ...(s as object),
    id: typeof s.id === 'string' && s.id ? s.id : nextId('fs'),
    templateId,
    stepNo: Number(s.stepNo ?? i + 1),
    sort: Number(s.sort ?? i + 1)
  })) as Api.Reservation.FlowStep[];
  if (existingIdx >= 0) {
    for (let i = demoDb.flowSteps.length - 1; i >= 0; i -= 1) {
      if (demoDb.flowSteps[i].templateId === templateId) demoDb.flowSteps.splice(i, 1);
    }
  }
  demoDb.flowSteps.push(...steps);
  return demoOk(null);
}
function flowTemplateRemove(id: string) {
  removeRow(demoDb.flowTemplates, id);
  for (let i = demoDb.flowSteps.length - 1; i >= 0; i -= 1) {
    if (demoDb.flowSteps[i].templateId === id) demoDb.flowSteps.splice(i, 1);
  }
  return demoOk(null);
}

function resourceTagList(resourceId: string | number) {
  return demoOk(demoDb.resourceTags.filter(t => String(t.resourceId ?? '') === String(resourceId)));
}
function resourceTagPair(tagType: string, tagValue: string) {
  return demoOk(demoDb.resourceTags.filter(t => t.tagType === tagType && t.tagValue === tagValue));
}
function resourceTagSave(data: { resourceId: string | number; tags: Array<Record<string, unknown>> }) {
  for (let i = demoDb.resourceTags.length - 1; i >= 0; i -= 1) {
    if (String(demoDb.resourceTags[i].resourceId ?? '') === String(data.resourceId)) demoDb.resourceTags.splice(i, 1);
  }
  for (const tag of data.tags ?? []) {
    demoDb.resourceTags.push({
      id: nextId('rt'),
      resourceId: String(data.resourceId),
      tagType: String(tag.tagType ?? 'skill'),
      tagValue: String(tag.tagValue ?? '')
    });
  }
  return demoOk(null);
}
function resourceTagRemove(id: string) {
  removeRow(demoDb.resourceTags, id);
  return demoOk(null);
}

function portalAdminPage(params: Record<string, unknown>) {
  return demoOk(pageOf(Object.values(demoDb.portals), params));
}
function buildPortal(data: Record<string, unknown>, key: string): Api.Reservation.PortalAdmin {
  return {
    id: String(data.id ?? `portal-${key}`),
    portalKey: key,
    bizForm: (data.bizForm as BizForm) ?? 'booking',
    siteName: String(data.siteName ?? key),
    brandColor: String(data.brandColor ?? '#2563EB'),
    accentColor: String(data.accentColor ?? '#0EA5E9'),
    colorTokens: (data.colorTokens as Record<string, string>) ?? {},
    themeMode: (data.themeMode as Api.Reservation.PortalConfig['themeMode']) ?? 'follow',
    radiusStyle: (data.radiusStyle as Api.Reservation.PortalConfig['radiusStyle']) ?? 'rounded',
    density: (data.density as Api.Reservation.PortalConfig['density']) ?? 'compact',
    bannerUrls: (data.bannerUrls as string[]) ?? [],
    quickEntries: (data.quickEntries as Api.Reservation.PortalConfig['quickEntries']) ?? [],
    layoutBlocks: (data.layoutBlocks as Api.Reservation.PortalConfig['layoutBlocks']) ?? [],
    navLabels: (data.navLabels as Record<string, string>) ?? {},
    actionLabels: (data.actionLabels as Record<string, string>) ?? {},
    statusLabels: (data.statusLabels as Record<string, { label: string; color: string }>) ?? {}
  };
}

function portalAdminSave(data: Record<string, unknown>) {
  const inputKey = String(data.portalKey ?? '');
  const byId = data.id ? Object.values(demoDb.portals).find(p => p.id === String(data.id)) : undefined;
  const target = byId ?? (inputKey ? demoDb.portals[inputKey] : undefined);
  if (target) {
    const nextKey = inputKey.trim() || target.portalKey;
    if (nextKey !== target.portalKey) {
      const clash = demoDb.portals[nextKey];
      if (clash && clash.id !== target.id) return demoFail<null>('门户标识已存在');
      // 20261228-chenweihua：改了 portalKey 必须同步改 portals 的索引键，
      // 否则新 key 查不到、fetchPortalConfig 会回退到 booking
      Reflect.deleteProperty(demoDb.portals, target.portalKey);
      demoDb.portals[nextKey] = target;
    }
    Object.assign(target, data, { id: target.id, portalKey: nextKey });
    return demoOk(null);
  }
  demoDb.nextSeq += 1;
  const key = inputKey || `portal-${demoDb.nextSeq}`;
  demoDb.portals[key] = buildPortal(data, key);
  return demoOk(null);
}
function portalAdminSaveCopy(data: Record<string, unknown>) {
  const key = String(data.portalKey ?? '');
  const target = (key ? demoDb.portals[key] : undefined) ?? demoDb.portals.booking;
  if (!target) return demoFail<null>('门户不存在');
  if (data.navLabels) target.navLabels = data.navLabels as Record<string, string>;
  if (data.actionLabels) target.actionLabels = data.actionLabels as Record<string, string>;
  if (data.statusLabels) target.statusLabels = data.statusLabels as Record<string, { label: string; color: string }>;
  return demoOk(null);
}

export const reservationDemoApi = {
  // service
  fetchServiceCatalog: serviceCatalog,
  fetchServiceDetail: serviceDetail,
  fetchResources,
  fetchKb,
  fetchFaultCodeTree,
  // portal
  fetchPortalConfig,
  fetchServiceRuntimeConfig,
  fetchSlots,
  // order
  submitOrder,
  fetchOrderPage,
  fetchOrderDetail,
  cancelOrder,
  rescheduleOrder,
  approvalOrder,
  acceptOrder,
  confirmOrder,
  submitRecurringOrder,
  submitReview,
  checkin,
  takeQueueTicket,
  sendExternalCode,
  externalLogin,
  fetchExternalOrders,
  payConfirm,
  refundOrder,
  fetchOrderPayList,
  reopenOrder,
  // workbench
  fetchWorkbenchPending,
  manualDispatch,
  autoDispatch,
  fetchDispatchCandidates,
  transferOrder,
  claimGrab,
  fetchGrabPool,
  fetchQueueList,
  callQueue,
  passQueue,
  urgeWorkbenchTask,
  joinWaiting,
  fetchWaitingList,
  handleProviderTask,
  fetchExecuteDetail,
  submitExecute,
  accessVerify,
  accessCheckout,
  fetchDeptStat,
  fetchBiPanel,
  // credential
  fetchCredential,
  refreshQr,
  // admin
  admin: {
    portalAdminApi: { page: portalAdminPage, save: portalAdminSave, saveCopy: portalAdminSaveCopy },
    sceneApi: sceneCrud,
    serviceApi: {
      page: serviceAdminPage,
      detail: (id: string) => demoOk((findService(id) ?? {}) as Record<string, unknown>),
      save: serviceAdminSave,
      remove: serviceAdminRemove
    },
    resourceApi: resourceCrud,
    slotApi: {
      rulePage: slotRulePage,
      exceptionPage: slotExceptionPage,
      saveRule: slotSaveRule,
      saveException: slotSaveException,
      removeRule: slotRemoveRule,
      removeException: slotRemoveException,
      generate: slotGenerate
    },
    slaApi: slaCrud,
    maintPlanApi: maintPlanCrud,
    assetApi: assetCrud,
    faultCodeApi: { tree: fetchFaultCodeTree, save: faultCodeSave, remove: faultCodeRemove },
    kbApi: kbCrud,
    partApi: partCrud,
    serviceAreaApi: serviceAreaCrud,
    dispatchRuleApi: dispatchRuleCrud,
    prioRuleApi: prioRuleCrud,
    payChannelApi: {
      page: payChannelPage,
      get: payChannelGet,
      listEnabled: payChannelListEnabled,
      create: payChannelCreate,
      update: payChannelUpdate,
      remove: payChannelRemove
    },
    formDefApi: { page: formDefPage, getByType: formDefGetByType, save: formDefSave, remove: formDefRemove },
    catalogApi: catalogCrud,
    flowTemplateApi: {
      page: flowTemplatePage,
      detail: flowTemplateDetail,
      steps: flowTemplateSteps,
      save: flowTemplateSave,
      remove: flowTemplateRemove
    },
    resourceTagApi: { list: resourceTagList, pair: resourceTagPair, save: resourceTagSave, remove: resourceTagRemove }
  }
};

export type ReservationDemoApi = typeof reservationDemoApi;

/** 供演示页展示用：把当前状态文案与颜色导出，避免组件重复维护表 */
export const DEMO_STATUS_META = Object.fromEntries(
  Object.entries(STATUS_LABELS).map(([key, label]) => [key, { label, color: STATUS_COLORS[key] }])
);
