/**
 * 20261228-chenweihua
 * 预约演示内存库：在种子数据基础上做可变状态维护与通用查询工具。
 *
 * 依赖：seed.ts、types.ts
 * 被依赖：demo/index.ts（各接口实现）
 * 约束：
 *   1. 模块级单例，页面通过接口函数间接读写，不直接 import 本文件（组件不碰存储细节）；
 *   2. 深拷贝种子后再落库，避免运行时修改污染种子常量；
 *   3. 订单状态流转统一走 applyOrderStatus，重算 steps/actions，防止页面拿到的动作列表过期。
 */
import { buildActions, buildSteps, createSeedDb, fmtDateTime } from './seed';
import type { DemoOrderRow, DemoServiceRow, ReservationDemoDb } from './types';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export const demoDb: ReservationDemoDb = clone(createSeedDb());

/** 测试或演示重置：把内存库恢复到初始种子 */
export function resetDemoDb(): void {
  const fresh = clone(createSeedDb());
  for (const key of Object.keys(demoDb) as Array<keyof ReservationDemoDb>) {
    Reflect.deleteProperty(demoDb, key);
  }
  Object.assign(demoDb, fresh);
}

export function nowText(): string {
  return fmtDateTime(new Date());
}

export function nextId(prefix = 'd'): string {
  demoDb.nextSeq += 1;
  return `${prefix}-${demoDb.nextSeq}`;
}

export function findOrder(id: string): DemoOrderRow | undefined {
  return demoDb.orders.find(o => o.id === id);
}

export function findService(id: string): DemoServiceRow | undefined {
  return demoDb.services.find(s => s.id === id);
}

export function getRuntime(serviceId: string): Api.Reservation.ServiceRuntimeConfig {
  const existing = demoDb.runtimeConfigs[serviceId];
  if (existing) return existing;
  const svc = findService(serviceId);
  const rt: Api.Reservation.ServiceRuntimeConfig = {
    serviceId,
    bizForm: svc?.bizForm ?? 'booking',
    portalKey: svc?.bizForm ?? 'booking',
    needAccept: true,
    needDispatch: true,
    needDoubleConfirm: false,
    needServiceForm: false,
    needStart: false,
    needFinish: false,
    needResultConfirm: false,
    needReview: true,
    needPay: false,
    needApproval: false,
    autoIssueCredential: true,
    checkinMode: 'qrcode',
    hostCanModify: true,
    allowReschedule: true,
    rescheduleFields: ['slotId', 'resourceId'],
    rescheduleDeadlineMin: 120,
    rescheduleLimit: 2,
    slotMode: svc?.slotMode ?? 'interval',
    resourceType: svc?.resourceType ?? 'asset',
    qrMode: 'dynamic',
    dynamicRefreshSec: 60,
    credentialType: 'service_voucher',
    featureFlags: {}
  };
  demoDb.runtimeConfigs[serviceId] = rt;
  return rt;
}

// eslint-disable-next-line max-params -- 演示接口调用点遍及 index.ts，五参「订单/动作/文案/操作人/备注」保持原签名
export function pushTrace(
  order: DemoOrderRow,
  action: string,
  statusLabel: string,
  operator: string,
  remark?: string
): void {
  order.traces = [...order.traces, { action, statusLabel, operator, time: nowText(), remark }];
}

export function applyOrderStatus(order: DemoOrderRow, status: Api.Reservation.OrderStatus): void {
  order.status = status;
  const rt = getRuntime(order.serviceId ?? '');
  order.steps = buildSteps(status, rt);
  order.actions = buildActions(status);
  const providerStages: Api.Reservation.OrderStatus[] = [
    'assigned',
    'provider_confirmed',
    'confirmed',
    'ready',
    'servicing',
    'finished'
  ];
  if (!order.taskId && providerStages.includes(status)) order.taskId = `task-${order.id}`;
}

/** 通用过滤：关键字 + 常见等值字段，覆盖后台 CRUD 与列表页的查询参数 */
function matchesFilters(row: object, params: Record<string, unknown>): boolean {
  const record = row as Record<string, unknown>;
  const keyword = String(params.keyword ?? '')
    .trim()
    .toLowerCase();
  if (keyword && !JSON.stringify(record).toLowerCase().includes(keyword)) return false;
  const eqKeys = ['status', 'serviceId', 'bizForm', 'sceneId', 'faultCodeId', 'resourceId', 'queueType'];
  for (const key of eqKeys) {
    const expected = params[key];
    if (expected !== undefined && expected !== null && String(expected) !== '') {
      if (String(record[key] ?? '') !== String(expected)) return false;
    }
  }
  return true;
}

/** 统一分页 + 过滤（pageNum/pageSize 缺省 1/10） */
export function pageOf<T extends object>(
  rows: T[],
  params: Record<string, unknown> = {}
): Api.Reservation.PageListResult<T> {
  const pageNum = Math.max(1, Number(params.pageNum ?? 1) || 1);
  const pageSize = Math.max(1, Number(params.pageSize ?? 10) || 10);
  const filtered = rows.filter(row => matchesFilters(row, params));
  const start = (pageNum - 1) * pageSize;
  return {
    total: filtered.length,
    rows: filtered.slice(start, start + pageSize),
    pageNum,
    pageSize
  };
}

/** 通用新增/更新：data 带 id 则更新并保留原有列，否则按自增 id 插到最前 */
export function upsertRow<T extends { id?: string; createTime?: string }>(
  rows: T[],
  data: Record<string, unknown>,
  prefix = 'd'
): T {
  const incomingId = data.id === undefined || data.id === null || data.id === '' ? '' : String(data.id);
  if (incomingId) {
    const idx = rows.findIndex(r => String(r.id) === incomingId);
    if (idx >= 0) {
      rows[idx] = { ...rows[idx], ...data, id: incomingId } as T;
      return rows[idx];
    }
  }
  const row = { ...data, id: incomingId || nextId(prefix), createTime: data.createTime ?? nowText() } as T;
  rows.unshift(row);
  return row;
}

export function removeRow<T extends { id?: string }>(rows: T[], id: string): boolean {
  const idx = rows.findIndex(r => String(r.id) === String(id));
  if (idx < 0) return false;
  rows.splice(idx, 1);
  return true;
}
