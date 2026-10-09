/**
 * 预约模块 API 契约测试。
 *
 * 关注点不是「函数能跑」，而是**发出的请求与后端契约一致**：
 * 路径、HTTP 方法、参数位置（params 查询串 vs data JSON 体）、字段名。
 *
 * 为什么必须测参数位置：后端 `@RequestParam` 只读查询串，`@RequestBody` 只读 JSON 体。
 * 位置写错在单测里毫无征兆（axios 两边都照发），联调时一律是 400/404，
 * 而且前端本地跑 mock 也发现不了——这类错位只能靠契约测试锁住。
 *
 * 实现说明：`@/service/request` 是 createFlatRequest 封装出来的实例，
 * 直接 `new MockAdapter(axios)` 拦不到它（真实 XHR 会打到 jsdom 报错）。
 * 因此这里 mock 掉该模块、直接捕获传给它的 config——这正是「前端发出的契约」本身，
 * 比经过 axios 序列化后再断言更准确。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as reservationApi from '@/service/api/reservation';
import { fetchPortalConfig, fetchServiceRuntimeConfig, fetchSlots } from '@/service/api/reservation/portal';
import {
  fetchFaultCodeTree,
  fetchKb,
  fetchResources,
  fetchServiceCatalog,
  fetchServiceDetail
} from '@/service/api/reservation/service';
import { fetchCredential, refreshQr } from '@/service/api/reservation/credential';
import {
  acceptOrder,
  approvalOrder,
  cancelOrder,
  checkin,
  confirmOrder,
  externalLogin,
  fetchExternalOrders,
  fetchOrderDetail,
  fetchOrderPage,
  fetchOrderPayList,
  payConfirm,
  refundOrder,
  reopenOrder,
  rescheduleOrder,
  sendExternalCode,
  submitOrder,
  submitRecurringOrder,
  submitReview,
  takeQueueTicket
} from '@/service/api/reservation/order';
import {
  STAT_EXPORT_URL,
  accessCheckout,
  accessVerify,
  autoDispatch,
  callQueue,
  claimGrab,
  fetchBiPanel,
  fetchDeptStat,
  fetchDispatchCandidates,
  fetchExecuteDetail,
  fetchGrabPool,
  fetchQueueList,
  fetchWaitingList,
  fetchWorkbenchPending,
  handleProviderTask,
  joinWaiting,
  manualDispatch,
  passQueue,
  submitExecute,
  transferOrder,
  urgeWorkbenchTask
} from '@/service/api/reservation/workbench';
import {
  assetApi,
  catalogApi,
  dispatchRuleApi,
  faultCodeApi,
  flowTemplateApi,
  formDefApi,
  kbApi,
  maintPlanApi,
  partApi,
  payChannelApi,
  portalAdminApi,
  prioRuleApi,
  resourceApi,
  resourceTagApi,
  sceneApi,
  serviceApi,
  serviceAreaApi,
  slaApi,
  slotApi
} from '@/service/api/reservation/admin';

/** 捕获到的请求配置（就是各 API 函数交给 request 的那个对象） */
interface CapturedConfig {
  url: string;
  method?: string;
  params?: Record<string, unknown>;
  data?: unknown;
}

const { calls, requestMock } = vi.hoisted(() => {
  const captured: CapturedConfig[] = [];
  const spy = vi.fn((config: CapturedConfig) => {
    captured.push(config);
    return Promise.resolve({ data: { __url: config.url }, error: null, response: undefined });
  });
  return { calls: captured, requestMock: spy };
});

vi.mock('@/service/request', () => ({ request: requestMock }));

beforeEach(() => {
  calls.length = 0;
  requestMock.mockClear();
});

/** 取最后一次请求配置（单函数调用场景） */
function last(): CapturedConfig {
  expect(calls.length).toBeGreaterThan(0);
  return calls[calls.length - 1];
}

/** 断言「只发了一次请求，且方法/路径/参数位置都对」 */
function expectOne(expected: CapturedConfig) {
  expect(calls).toHaveLength(1);
  const c = calls[0];
  expect(c.method).toBe(expected.method);
  expect(c.url).toBe(expected.url);
  if ('params' in expected) expect(c.params).toEqual(expected.params);
  else expect(c.params).toBeUndefined();
  if ('data' in expected) expect(c.data).toEqual(expected.data);
  else expect(c.data).toBeUndefined();
}

// ===========================================================================
// 出口与门户
// ===========================================================================
describe('service/api/reservation — 出口与门户（portal）', () => {
  it('barrel 汇总导出各子模块的接口', () => {
    expect(typeof reservationApi.fetchPortalConfig).toBe('function');
    expect(typeof reservationApi.submitOrder).toBe('function');
    expect(typeof reservationApi.fetchWorkbenchPending).toBe('function');
    expect(typeof reservationApi.fetchCredential).toBe('function');
    expect(typeof reservationApi.portalAdminApi.page).toBe('function');
    expect(typeof reservationApi.fetchServiceCatalog).toBe('function');
  });

  it('fetchPortalConfig：GET /reservation/portal/config，portalKey 走查询串', async () => {
    await fetchPortalConfig('booking');
    expectOne({ url: '/reservation/portal/config', method: 'get', params: { portalKey: 'booking' } });
  });

  it('fetchServiceRuntimeConfig：GET /reservation/service/{id}/runtime-config，不带参数', async () => {
    await fetchServiceRuntimeConfig('s1');
    expectOne({ url: '/reservation/service/s1/runtime-config', method: 'get' });
  });

  it('fetchSlots：GET /reservation/slot/query，查询条件整体走 params', async () => {
    await fetchSlots({ serviceId: 's1', dateFrom: '2026-10-09', dateTo: '2026-10-10', resourceId: 'r1' });
    expectOne({
      url: '/reservation/slot/query',
      method: 'get',
      params: { serviceId: 's1', dateFrom: '2026-10-09', dateTo: '2026-10-10', resourceId: 'r1' }
    });
  });

  it('fetchSlots：可选 resourceId 缺省时不凭空造字段', async () => {
    await fetchSlots({ serviceId: 's1', dateFrom: '2026-10-09', dateTo: '2026-10-09' });
    expect(last().params).toEqual({ serviceId: 's1', dateFrom: '2026-10-09', dateTo: '2026-10-09' });
  });
});

// ===========================================================================
// 服务目录
// ===========================================================================
describe('service/api/reservation — 服务目录（service）', () => {
  it('fetchServiceCatalog：GET /reservation/service/page', async () => {
    await fetchServiceCatalog({ pageNum: 1, pageSize: 12, sceneId: 'sc1', bizForm: 'booking', keyword: '会议' });
    expectOne({
      url: '/reservation/service/page',
      method: 'get',
      params: { pageNum: 1, pageSize: 12, sceneId: 'sc1', bizForm: 'booking', keyword: '会议' }
    });
  });

  it('fetchServiceDetail：GET /reservation/service/{id}', async () => {
    await fetchServiceDetail('svc-9');
    expectOne({ url: '/reservation/service/svc-9', method: 'get' });
  });

  it('fetchResources：GET /reservation/resource/page', async () => {
    await fetchResources({ pageNum: 1, pageSize: 20, serviceId: 's1', type: 'room' });
    expectOne({
      url: '/reservation/resource/page',
      method: 'get',
      params: { pageNum: 1, pageSize: 20, serviceId: 's1', type: 'room' }
    });
  });

  it('fetchKb：GET /reservation/kb/page', async () => {
    await fetchKb({ pageNum: 1, pageSize: 10, faultCodeId: 'f1', keyword: '漏水' });
    expectOne({
      url: '/reservation/kb/page',
      method: 'get',
      params: { pageNum: 1, pageSize: 10, faultCodeId: 'f1', keyword: '漏水' }
    });
  });

  it('fetchFaultCodeTree：GET /reservation/fault-code/tree，无参数', async () => {
    await fetchFaultCodeTree();
    expectOne({ url: '/reservation/fault-code/tree', method: 'get' });
  });
});

// ===========================================================================
// 凭证
// ===========================================================================
describe('service/api/reservation — 凭证（credential）', () => {
  it('fetchCredential：GET /reservation/credential/{orderId}', async () => {
    await fetchCredential('o-1');
    expectOne({ url: '/reservation/credential/o-1', method: 'get' });
  });

  it('refreshQr：POST /reservation/qr/refresh/{orderId}，无请求体', async () => {
    await refreshQr('o-1');
    expectOne({ url: '/reservation/qr/refresh/o-1', method: 'post' });
  });
});

// ===========================================================================
// 订单链路
// ===========================================================================
describe('service/api/reservation — 订单链路（order）', () => {
  it('submitOrder：POST /reservation/order/submit，表单走 body', async () => {
    await submitOrder({ serviceId: 's1', slotId: 'sl1' });
    expectOne({ url: '/reservation/order/submit', method: 'post', data: { serviceId: 's1', slotId: 'sl1' } });
  });

  it('fetchOrderPage：GET /reservation/order/page，筛选条件走查询串', async () => {
    await fetchOrderPage({ pageNum: 2, pageSize: 20, status: 'submitted', orderNo: 'RSV2026' });
    expectOne({
      url: '/reservation/order/page',
      method: 'get',
      params: { pageNum: 2, pageSize: 20, status: 'submitted', orderNo: 'RSV2026' }
    });
  });

  it('fetchOrderDetail：GET /reservation/order/{id}', async () => {
    await fetchOrderDetail('o-1');
    expectOne({ url: '/reservation/order/o-1', method: 'get' });
  });

  it('cancelOrder：POST /reservation/order/cancel（原因随 body）', async () => {
    await cancelOrder({ id: 'o-1', reason: '临时有事' });
    expectOne({ url: '/reservation/order/cancel', method: 'post', data: { id: 'o-1', reason: '临时有事' } });
  });

  it('rescheduleOrder：POST /reservation/order/reschedule', async () => {
    await rescheduleOrder({ id: 'o-1', newSlotId: 'sl2', changeFields: ['slotId'] });
    expectOne({
      url: '/reservation/order/reschedule',
      method: 'post',
      data: { id: 'o-1', newSlotId: 'sl2', changeFields: ['slotId'] }
    });
  });

  it('approvalOrder：POST /reservation/order/approval', async () => {
    await approvalOrder({ id: 'o-1', approved: true, comment: '同意' });
    expectOne({
      url: '/reservation/order/approval',
      method: 'post',
      data: { id: 'o-1', approved: true, comment: '同意' }
    });
  });

  it('acceptOrder：POST /reservation/order/accept（20261009 补齐的受理落点）', async () => {
    await acceptOrder({ id: 'o-1', accepted: false, comment: '资源冲突' });
    expectOne({
      url: '/reservation/order/accept',
      method: 'post',
      data: { id: 'o-1', accepted: false, comment: '资源冲突' }
    });
  });

  it('confirmOrder：POST /reservation/order/confirm，支持 confirmType/accepted/opinion', async () => {
    await confirmOrder({ id: 'o-1', confirmType: 'provider', accepted: false, opinion: '无法承接' });
    expectOne({
      url: '/reservation/order/confirm',
      method: 'post',
      data: { id: 'o-1', confirmType: 'provider', accepted: false, opinion: '无法承接' }
    });
  });

  it('submitRecurringOrder：POST /reservation/recurring/submit', async () => {
    await submitRecurringOrder({ serviceId: 's1', repeat: 'weekly', times: 4 });
    expectOne({
      url: '/reservation/recurring/submit',
      method: 'post',
      data: { serviceId: 's1', repeat: 'weekly', times: 4 }
    });
  });

  it('submitReview：路径是 /reservation/review/{orderId}（不是 order/review）', async () => {
    await submitReview({ orderId: 'o-1', score: 5, tags: ['a'], content: '很好' });
    expect(last().url).toBe('/reservation/review/o-1');
    expect(last().method).toBe('post');
  });

  it('submitReview：字段按后端契约重命名 score→overallScore、tags→JSON 串', async () => {
    await submitReview({ orderId: 'o-1', score: 4, tags: ['a', 'b'], content: '不错' });
    expect(last().data).toEqual({
      targetType: 'service',
      targetId: undefined,
      overallScore: 4,
      tags: '["a","b"]',
      content: '不错',
      anonymous: false
    });
  });

  it('submitReview：targetType/targetId/anonymous 显式传入时不被默认值覆盖', async () => {
    await submitReview({
      orderId: 'o-1',
      score: 3,
      tags: [],
      content: '一般',
      anonymous: true,
      targetType: 'provider',
      targetId: 'u-9'
    });
    expect(last().data).toEqual({
      targetType: 'provider',
      targetId: 'u-9',
      overallScore: 3,
      tags: '[]',
      content: '一般',
      anonymous: true
    });
  });

  it('submitReview：tags 缺省时序列化成 "[]"，不能把 undefined 交给 JSON.stringify 之外的兜底', async () => {
    // 后端 tags 列是 text 存 JSON 数组，收到 undefined 会反序列化失败；必须落成 '[]'
    await submitReview({ orderId: 'o-2', score: 5, content: '还行' } as never);
    expect((last().data as Record<string, unknown>).tags).toBe('[]');
  });

  it('checkin：POST /reservation/checkin', async () => {
    await checkin({ orderId: 'o-1', mode: 'qr', qrToken: 'tk', lat: 30.1, lng: 120.2 });
    expectOne({
      url: '/reservation/checkin',
      method: 'post',
      data: { orderId: 'o-1', mode: 'qr', qrToken: 'tk', lat: 30.1, lng: 120.2 }
    });
  });

  it('takeQueueTicket：POST /reservation/queue/ticket，orderId 包在 body 里', async () => {
    await takeQueueTicket('o-1');
    expectOne({ url: '/reservation/queue/ticket', method: 'post', data: { orderId: 'o-1' } });
  });

  it('sendExternalCode：@RequestParam 接口必须走查询串而非 body', async () => {
    await sendExternalCode('13800000000');
    expectOne({ url: '/reservation/external/send-code', method: 'post', params: { mobile: '13800000000' } });
    expect(last().data).toBeUndefined();
  });

  it('externalLogin：同样走查询串（@RequestParam mobile/code）', async () => {
    await externalLogin({ mobile: '13800000000', code: '1234' });
    expectOne({
      url: '/reservation/external/login',
      method: 'post',
      params: { mobile: '13800000000', code: '1234' }
    });
    expect(last().data).toBeUndefined();
  });

  it('fetchExternalOrders：GET 且 token 必传（后端已把「只带 mobile」判为越权）', async () => {
    await fetchExternalOrders('13800000000', 'tk-1');
    expectOne({
      url: '/reservation/external/orders',
      method: 'get',
      params: { mobile: '13800000000', token: 'tk-1' }
    });
  });

  it('payConfirm：POST /reservation/pay/confirm', async () => {
    await payConfirm({ orderId: 'o-1', amount: 30, channel: 'offline', tradeNo: 'T1' });
    expectOne({
      url: '/reservation/pay/confirm',
      method: 'post',
      data: { orderId: 'o-1', amount: 30, channel: 'offline', tradeNo: 'T1' }
    });
  });

  it('refundOrder：POST /reservation/pay/refund', async () => {
    await refundOrder({ orderId: 'o-1', refundFee: 10, reason: '未到场' });
    expectOne({
      url: '/reservation/pay/refund',
      method: 'post',
      data: { orderId: 'o-1', refundFee: 10, reason: '未到场' }
    });
  });

  it('fetchOrderPayList：GET /reservation/pay/list，orderId 走查询串', async () => {
    await fetchOrderPayList('o-1');
    expectOne({ url: '/reservation/pay/list', method: 'get', params: { orderId: 'o-1' } });
  });

  it('reopenOrder：POST /reservation/order/{id}/reopen，reason 走查询串（@RequestParam）', async () => {
    await reopenOrder({ id: 'o-1', reason: '客户要求重新开放' });
    expectOne({
      url: '/reservation/order/o-1/reopen',
      method: 'post',
      params: { reason: '客户要求重新开放' }
    });
    expect(last().data).toBeUndefined();
  });
});

// ===========================================================================
// 工作台 / 派单 / 排队 / 门禁
// ===========================================================================
describe('service/api/reservation — 工作台与派单（workbench）', () => {
  it('fetchWorkbenchPending：GET /reservation/workbench/pending，tab 必传', async () => {
    await fetchWorkbenchPending({ pageNum: 1, pageSize: 20, tab: 'todo_accept', keyword: 'RSV' });
    expectOne({
      url: '/reservation/workbench/pending',
      method: 'get',
      params: { pageNum: 1, pageSize: 20, tab: 'todo_accept', keyword: 'RSV' }
    });
  });

  it('manualDispatch：POST /reservation/dispatch/manual', async () => {
    await manualDispatch({ orderId: 'o-1', providerUserId: 'u-1' });
    expectOne({
      url: '/reservation/dispatch/manual',
      method: 'post',
      data: { orderId: 'o-1', providerUserId: 'u-1' }
    });
  });

  it('autoDispatch：POST /reservation/dispatch/auto（会真实改单，不是只读查询）', async () => {
    await autoDispatch('o-1');
    expectOne({ url: '/reservation/dispatch/auto', method: 'post', data: { orderId: 'o-1' } });
  });

  it('fetchDispatchCandidates：只读候选走 GET /reservation/dispatch/candidates', async () => {
    await fetchDispatchCandidates('o-1');
    expectOne({ url: '/reservation/dispatch/candidates', method: 'get', params: { orderId: 'o-1' } });
  });

  it('transferOrder：POST /reservation/order/transfer', async () => {
    await transferOrder({ orderId: 'o-1', toUserId: 'u-2', reason: '技能不匹配' });
    expectOne({
      url: '/reservation/order/transfer',
      method: 'post',
      data: { orderId: 'o-1', toUserId: 'u-2', reason: '技能不匹配' }
    });
  });

  it('claimGrab：POST /reservation/grab/claim', async () => {
    await claimGrab('o-1');
    expectOne({ url: '/reservation/grab/claim', method: 'post', data: { orderId: 'o-1' } });
  });

  it('fetchGrabPool：GET /reservation/grab/pool，limit 缺省时无 params', async () => {
    await fetchGrabPool();
    expectOne({ url: '/reservation/grab/pool', method: 'get' });
  });

  it('fetchGrabPool：传 limit 时带上查询串', async () => {
    await fetchGrabPool(50);
    expectOne({ url: '/reservation/grab/pool', method: 'get', params: { limit: 50 } });
  });

  it('fetchQueueList：GET /reservation/queue/list，一次取全量（不再按 tab 拉三次）', async () => {
    await fetchQueueList();
    expectOne({ url: '/reservation/queue/list', method: 'get' });
  });

  it('fetchQueueList：queueType 可选', async () => {
    await fetchQueueList('onsite');
    expectOne({ url: '/reservation/queue/list', method: 'get', params: { queueType: 'onsite' } });
  });

  it('callQueue：POST /reservation/queue/call', async () => {
    await callQueue({ ticketNo: 'A001', windowId: 'w1' });
    expectOne({ url: '/reservation/queue/call', method: 'post', data: { ticketNo: 'A001', windowId: 'w1' } });
  });

  it('passQueue：POST /reservation/queue/passed', async () => {
    await passQueue({ ticketNo: 'A001', policy: 'requeue' });
    expectOne({ url: '/reservation/queue/passed', method: 'post', data: { ticketNo: 'A001', policy: 'requeue' } });
  });

  it('urgeWorkbenchTask：入参是待办 taskId 而非订单 id，reason 走查询串', async () => {
    await urgeWorkbenchTask('task-1', '请尽快处理');
    expectOne({
      url: '/reservation/workbench/task-1/urge',
      method: 'post',
      params: { reason: '请尽快处理' }
    });
  });

  it('urgeWorkbenchTask：不传 reason 时无 params', async () => {
    await urgeWorkbenchTask('task-1');
    expectOne({ url: '/reservation/workbench/task-1/urge', method: 'post' });
  });

  it('joinWaiting：POST /reservation/waiting/{slotId}，resourceId 在 body', async () => {
    await joinWaiting({ slotId: 'sl1', resourceId: 'r1' });
    expectOne({ url: '/reservation/waiting/sl1', method: 'post', data: { resourceId: 'r1' } });
  });

  it('fetchWaitingList：GET /reservation/waiting/list', async () => {
    await fetchWaitingList('sl1');
    expectOne({ url: '/reservation/waiting/list', method: 'get', params: { slotId: 'sl1' } });
  });

  it('handleProviderTask：POST /reservation/provider/{taskId}/handle，action/opinion 走查询串', async () => {
    await handleProviderTask({ taskId: 'task-1', action: 'reject', opinion: '无法承接' });
    expectOne({
      url: '/reservation/provider/task-1/handle',
      method: 'post',
      params: { action: 'reject', opinion: '无法承接' }
    });
    expect(last().data).toBeUndefined();
  });

  it('fetchExecuteDetail：GET /reservation/execute/detail', async () => {
    await fetchExecuteDetail('o-1');
    expectOne({ url: '/reservation/execute/detail', method: 'get', params: { orderId: 'o-1' } });
  });

  it('submitExecute：POST /reservation/execute/submit', async () => {
    await submitExecute({
      orderId: 'o-1',
      formData: { a: 1 },
      resultData: { b: 2 },
      attachments: ['f1.png']
    });
    expectOne({
      url: '/reservation/execute/submit',
      method: 'post',
      data: { orderId: 'o-1', formData: { a: 1 }, resultData: { b: 2 }, attachments: ['f1.png'] }
    });
  });

  it('accessVerify：POST /reservation/access/verify（匿名门禁核验）', async () => {
    await accessVerify({ dynamicToken: 'dt', verifyMode: 'dynamic', gateId: 'g1' });
    expectOne({
      url: '/reservation/access/verify',
      method: 'post',
      data: { dynamicToken: 'dt', verifyMode: 'dynamic', gateId: 'g1' }
    });
  });

  it('accessCheckout：POST /reservation/access/checkout', async () => {
    await accessCheckout({ orderId: 'o-1' });
    expectOne({ url: '/reservation/access/checkout', method: 'post', data: { orderId: 'o-1' } });
  });

  it('fetchDeptStat：GET /reservation/stat/dept', async () => {
    await fetchDeptStat({ dateFrom: '2026-10-01', dateTo: '2026-10-31', bizForm: 'booking' });
    expectOne({
      url: '/reservation/stat/dept',
      method: 'get',
      params: { dateFrom: '2026-10-01', dateTo: '2026-10-31', bizForm: 'booking' }
    });
  });

  it('fetchBiPanel：GET /reservation/bi/panel，panelId 走查询串（大屏轮询）', async () => {
    await fetchBiPanel('p1');
    expectOne({ url: '/reservation/bi/panel', method: 'get', params: { panelId: 'p1' } });
  });

  it('STAT_EXPORT_URL：导出路径归属 API 层，页面不得再手写字面量', () => {
    expect(STAT_EXPORT_URL).toBe('/reservation/stat/export');
    expect(calls).toHaveLength(0);
  });
});

// ===========================================================================
// 后台配置域：10 个同构的 page / save / remove 家族
// ===========================================================================
interface UniformCrudApi {
  page: (params: Record<string, unknown>) => unknown;
  save: (data: Record<string, unknown>) => unknown;
  remove: (id: string) => unknown;
}

const UNIFORM_CRUD: Array<[string, UniformCrudApi, string]> = [
  ['sceneApi', sceneApi, '/reservation/scene'],
  ['resourceApi', resourceApi, '/reservation/resource'],
  ['slaApi', slaApi, '/reservation/sla'],
  ['maintPlanApi', maintPlanApi, '/reservation/maint-plan'],
  ['assetApi', assetApi, '/reservation/asset'],
  ['kbApi', kbApi, '/reservation/kb'],
  ['partApi', partApi, '/reservation/part'],
  ['serviceAreaApi', serviceAreaApi, '/reservation/service-area'],
  ['dispatchRuleApi', dispatchRuleApi, '/reservation/dispatch-rule'],
  ['prioRuleApi', prioRuleApi, '/reservation/prio-rule'],
  ['catalogApi', catalogApi, '/reservation/catalog']
];

describe.each(UNIFORM_CRUD)('service/api/reservation — 配置域 %s', (_name, api, base) => {
  it(`page：GET ${base}/page，条件走查询串`, async () => {
    await api.page({ pageNum: 1, pageSize: 20, keyword: 'k' });
    expectOne({ url: `${base}/page`, method: 'get', params: { pageNum: 1, pageSize: 20, keyword: 'k' } });
  });

  it(`save：POST ${base}/save，数据走 body`, async () => {
    await api.save({ id: '1', name: 'n' });
    expectOne({ url: `${base}/save`, method: 'post', data: { id: '1', name: 'n' } });
  });

  it(`remove：POST ${base}/remove，id 包在 body 里（Ruoyi 风格，非 DELETE）`, async () => {
    await api.remove('7');
    expectOne({ url: `${base}/remove`, method: 'post', data: { id: '7' } });
  });
});

describe('service/api/reservation — 后台配置域（admin 特例）', () => {
  it('portalAdminApi：page/save/saveCopy 三个出口', async () => {
    await portalAdminApi.page({ pageNum: 1 });
    await portalAdminApi.save({ portalKey: 'booking' });
    await portalAdminApi.saveCopy({ portalKey: 'booking', group: 'home' });

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/portal/page'],
      ['post', '/reservation/portal/save'],
      ['post', '/reservation/portal/copy/save']
    ]);
    expect(calls[0].params).toEqual({ pageNum: 1 });
    expect(calls[2].data).toEqual({ portalKey: 'booking', group: 'home' });
  });

  it('serviceApi：page/detail/save/remove', async () => {
    await serviceApi.page({ pageNum: 1 });
    await serviceApi.detail('svc-1');
    await serviceApi.save({ id: 'svc-1' });
    await serviceApi.remove('svc-1');

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/service/page'],
      ['get', '/reservation/service/svc-1'],
      ['post', '/reservation/service/save'],
      ['post', '/reservation/service/remove']
    ]);
  });

  it('slotApi：时段规则与例外各自独立入口', async () => {
    await slotApi.rulePage({ pageNum: 1 });
    await slotApi.exceptionPage({ pageNum: 1 });
    await slotApi.saveRule({ id: '1' });
    await slotApi.saveException({ id: '2' });
    await slotApi.generate({ slotRuleId: '1', from: '2026-10-01', to: '2026-10-31' });

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/slot-rule/page'],
      ['get', '/reservation/slot-exception/page'],
      ['post', '/reservation/slot-rule/save'],
      ['post', '/reservation/slot-exception/save'],
      ['post', '/reservation/slot/generate']
    ]);
    expect(calls[4].data).toEqual({ slotRuleId: '1', from: '2026-10-01', to: '2026-10-31' });
  });

  it('slotApi.removeRule / removeException：20261009 补齐的后端既有删除出口', async () => {
    await slotApi.removeRule('1');
    await slotApi.removeException('2');

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['post', '/reservation/slot-rule/remove'],
      ['post', '/reservation/slot-exception/remove']
    ]);
    expect(calls[0].data).toEqual({ id: '1' });
    expect(calls[1].data).toEqual({ id: '2' });
  });

  it('faultCodeApi：tree 是 GET，save/remove 是 POST', async () => {
    await faultCodeApi.tree();
    await faultCodeApi.save({ id: '1' });
    await faultCodeApi.remove('1');

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/fault-code/tree'],
      ['post', '/reservation/fault-code/save'],
      ['post', '/reservation/fault-code/remove']
    ]);
  });

  it('payChannelApi：page/get/listEnabled 三个读接口', async () => {
    await payChannelApi.page({ pageNum: 1 });
    await payChannelApi.get(3);
    await payChannelApi.listEnabled();

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/pay-channel/page'],
      ['get', '/reservation/pay-channel/3'],
      ['get', '/reservation/pay-channel/enabled']
    ]);
    // 未传 channel 时不应带查询串
    expect(calls[2].params).toBeUndefined();
  });

  it('payChannelApi.listEnabled：传 channel 时带上过滤参数', async () => {
    await payChannelApi.listEnabled('alipay');
    expectOne({ url: '/reservation/pay-channel/enabled', method: 'get', params: { channel: 'alipay' } });
  });

  it('payChannelApi：写接口是 POST/PUT/DELETE（与其它 save/remove 语义不同）', async () => {
    await payChannelApi.create({ channel: 'wechat' });
    await payChannelApi.update({ id: 1, channel: 'wechat' });
    await payChannelApi.remove('1');

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['post', '/reservation/pay-channel'],
      ['put', '/reservation/pay-channel'],
      ['delete', '/reservation/pay-channel/1']
    ]);
    expect(calls[0].data).toEqual({ channel: 'wechat' });
  });

  it('formDefApi：page/getByType/save/remove；getByType 走 serviceId+formType 两段路径', async () => {
    await formDefApi.page({ pageNum: 1 });
    await formDefApi.getByType(9, 'result');
    await formDefApi.save({ serviceId: 9 });
    await formDefApi.remove('7');

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/form/page'],
      ['get', '/reservation/form/9/type/result'],
      ['post', '/reservation/form/save'],
      ['post', '/reservation/form/remove']
    ]);
    expect(calls[3].data).toEqual({ id: '7' });
  });

  it('flowTemplateApi：模板与步骤分离读取，保存为同体提交', async () => {
    await flowTemplateApi.page({ pageNum: 1 });
    await flowTemplateApi.detail('t1');
    await flowTemplateApi.steps('t1');
    await flowTemplateApi.save({ template: { id: 't1' }, steps: [{ seq: 1 }] });
    await flowTemplateApi.remove('7');

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/flow-template/page'],
      ['get', '/reservation/flow-template/t1'],
      ['get', '/reservation/flow-template/t1/steps'],
      ['post', '/reservation/flow-template/save'],
      ['post', '/reservation/flow-template/remove']
    ]);
    expect(calls[3].data).toEqual({ template: { id: 't1' }, steps: [{ seq: 1 }] });
  });

  it('resourceTagApi：list/pair 带查询串，save 为全量替换，remove 走 body', async () => {
    await resourceTagApi.list('r1');
    await resourceTagApi.pair('skill', '电工');
    await resourceTagApi.save({ resourceId: 'r1', tags: [{ tagType: 'skill', tagValue: '电工' }] });
    await resourceTagApi.remove('7');

    expect(calls.map(c => [c.method, c.url])).toEqual([
      ['get', '/reservation/resource-tag/list'],
      ['get', '/reservation/resource-tag/pair'],
      ['post', '/reservation/resource-tag/save'],
      ['post', '/reservation/resource-tag/remove']
    ]);
    expect(calls[0].params).toEqual({ resourceId: 'r1' });
    expect(calls[1].params).toEqual({ tagType: 'skill', tagValue: '电工' });
    expect(calls[2].data).toEqual({ resourceId: 'r1', tags: [{ tagType: 'skill', tagValue: '电工' }] });
  });
});

// ===========================================================================
// 全局不变量
// ===========================================================================
describe('service/api/reservation — 全局不变量', () => {
  it('所有预约接口路径都落在 /reservation 前缀下（防手误漏前缀）', async () => {
    const probes: Array<() => unknown> = [
      () => fetchPortalConfig('booking'),
      () => fetchServiceRuntimeConfig('s1'),
      () => fetchSlots({ serviceId: 's1', dateFrom: 'd', dateTo: 'd' }),
      () => fetchServiceCatalog({}),
      () => fetchServiceDetail('s1'),
      () => fetchResources({}),
      () => fetchKb({}),
      () => fetchFaultCodeTree(),
      () => fetchCredential('o1'),
      () => refreshQr('o1'),
      () => submitOrder({}),
      () => fetchOrderPage({}),
      () => fetchOrderDetail('o1'),
      () => cancelOrder({ id: 'o1', reason: 'r' }),
      () => rescheduleOrder({ id: 'o1', changeFields: [] }),
      () => approvalOrder({ id: 'o1', approved: true }),
      () => acceptOrder({ id: 'o1', accepted: true }),
      () => confirmOrder({ id: 'o1' }),
      () => submitRecurringOrder({}),
      () => submitReview({ orderId: 'o1', score: 5, tags: [], content: 'c' }),
      () => checkin({ orderId: 'o1', mode: 'manual' }),
      () => takeQueueTicket('o1'),
      () => sendExternalCode('13800000000'),
      () => externalLogin({ mobile: '13800000000', code: '1' }),
      () => fetchExternalOrders('13800000000', 'tk'),
      () => payConfirm({ orderId: 'o1', amount: 1, channel: 'offline' }),
      () => refundOrder({ orderId: 'o1', reason: 'r' }),
      () => fetchOrderPayList('o1'),
      () => reopenOrder({ id: 'o1', reason: 'r' }),
      () => fetchWorkbenchPending({ tab: 'todo_accept' }),
      () => manualDispatch({ orderId: 'o1', providerUserId: 'u1' }),
      () => autoDispatch('o1'),
      () => fetchDispatchCandidates('o1'),
      () => transferOrder({ orderId: 'o1', toUserId: 'u1', reason: 'r' }),
      () => claimGrab('o1'),
      () => fetchGrabPool(),
      () => fetchQueueList(),
      () => callQueue({ ticketNo: 'A1' }),
      () => passQueue({ ticketNo: 'A1', policy: 'requeue' }),
      () => urgeWorkbenchTask('t1'),
      () => joinWaiting({ slotId: 'sl1' }),
      () => fetchWaitingList('sl1'),
      () => handleProviderTask({ taskId: 't1', action: 'accept' }),
      () => fetchExecuteDetail('o1'),
      () => submitExecute({ orderId: 'o1', formData: {}, resultData: {}, attachments: [] }),
      () => accessVerify({ verifyMode: 'manual' }),
      () => accessCheckout({ orderId: 'o1' }),
      () => fetchDeptStat({ dateFrom: 'a', dateTo: 'b' }),
      () => fetchBiPanel('p1'),
      ...UNIFORM_CRUD.map(
        ([, api]) =>
          () =>
            api.page({})
      ),
      ...UNIFORM_CRUD.map(
        ([, api]) =>
          () =>
            api.save({})
      ),
      ...UNIFORM_CRUD.map(
        ([, api]) =>
          () =>
            api.remove('1')
      ),
      () => portalAdminApi.page({}),
      () => portalAdminApi.save({}),
      () => portalAdminApi.saveCopy({}),
      () => serviceApi.page({}),
      () => serviceApi.detail('1'),
      () => serviceApi.save({}),
      () => serviceApi.remove('1'),
      () => slotApi.rulePage({}),
      () => slotApi.exceptionPage({}),
      () => slotApi.saveRule({}),
      () => slotApi.saveException({}),
      () => slotApi.removeRule('1'),
      () => slotApi.removeException('1'),
      () => slotApi.generate({ slotRuleId: '1', from: 'a', to: 'b' }),
      () => faultCodeApi.tree(),
      () => faultCodeApi.save({}),
      () => faultCodeApi.remove('1'),
      () => payChannelApi.page({}),
      () => payChannelApi.get(1),
      () => payChannelApi.listEnabled(),
      () => payChannelApi.create({}),
      () => payChannelApi.update({}),
      () => payChannelApi.remove('1'),
      () => formDefApi.page({}),
      () => formDefApi.getByType(1, 'booking'),
      () => formDefApi.save({}),
      () => formDefApi.remove('1'),
      () => flowTemplateApi.page({}),
      () => flowTemplateApi.detail('1'),
      () => flowTemplateApi.steps('1'),
      () => flowTemplateApi.save({ template: {}, steps: [] }),
      () => flowTemplateApi.remove('1'),
      () => resourceTagApi.list('1'),
      () => resourceTagApi.pair('t', 'v'),
      () => resourceTagApi.save({ resourceId: '1', tags: [] }),
      () => resourceTagApi.remove('1')
    ];

    probes.forEach(probe => probe());

    expect(calls.length).toBe(probes.length);
    const bad = calls.filter(c => !c.url.startsWith('/reservation/'));
    expect(bad).toEqual([]);
  });
});
