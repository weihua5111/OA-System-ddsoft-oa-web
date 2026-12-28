/**
 * order-detail/use-order-actions.ts —— 订单详情页的动作编排 composable。
 *
 * 这是订单详情的「行为中枢」：后端返回的 action 字符串在这里被分发到
 * 原因弹窗 / 改期 / 改人 / 线下收款 / 直提 / 跳执行页六种落点。
 * 分发错一个分支，用户点了按钮要么没反应、要么打到错误的接口
 * （例如把 reschedule 误判成新建向导 → 生成第二张单，静默脏数据）。
 *
 * 覆盖点：
 *   - reasonTitle 四档标题
 *   - onAction 的全部动作分支 + 未知动作必须「静默无副作用」
 *   - 四组提交（收款/改期/改人/原因）各自的：前置守卫、业务错误(res.error) 提前 return、
 *     成功清理与回填、reject 进 catch
 *   - dayRange 的两种基准（详情有 slotTime / 没有）
 *   - payColumns 的渲染函数（退费 vs 收款、渠道缺省、金额与时间兜底）
 */
import { defineComponent, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, ok, resetRouter, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const DETAIL: Api.Reservation.OrderDetail = {
  id: 'o-1',
  serviceId: 's-1',
  slotTime: '2026-10-20T09:00:00',
  status: 'submitted',
  serviceName: '上门维修',
  orderNo: 'R20261020001',
  steps: [],
  traces: [],
  actions: [],
  credential: null,
  applyFormSnapshot: null
} as unknown as Api.Reservation.OrderDetail;

/** 在真实组件作用域里跑 composable（useRouter / usePortalText 都需要组件实例） */
function withSetup<T>(fn: () => T) {
  let result!: T;
  mount(
    defineComponent({
      setup() {
        result = fn();
        return () => null;
      }
    })
  );
  return result;
}

async function setup(orderId = 'o-1', initial: unknown = DETAIL) {
  const { useOrderActions } = await import('@/views/_business/reservation/order-detail/use-order-actions');
  const detail = ref<Api.Reservation.OrderDetail | null>(initial as never);
  const actions = withSetup(() => useOrderActions(orderId, detail));
  return { actions, detail };
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    acceptOrder: vi.mocked(rsv.acceptOrder),
    approvalOrder: vi.mocked(rsv.approvalOrder),
    cancelOrder: vi.mocked(rsv.cancelOrder),
    confirmOrder: vi.mocked(rsv.confirmOrder),
    fetchOrderDetail: vi.mocked(rsv.fetchOrderDetail),
    fetchOrderPayList: vi.mocked(rsv.fetchOrderPayList),
    fetchServiceRuntimeConfig: vi.mocked(rsv.fetchServiceRuntimeConfig),
    fetchSlots: vi.mocked(rsv.fetchSlots),
    payConfirm: vi.mocked(rsv.payConfirm),
    rescheduleOrder: vi.mocked(rsv.rescheduleOrder),
    transferOrder: vi.mocked(rsv.transferOrder)
  };
}

/** 把「详情 + 流水」两个必被调用的接口设成成功，避免每个用例重复写 */
async function prime() {
  const a = await api();
  a.fetchOrderDetail.mockResolvedValue(ok(DETAIL) as never);
  a.fetchOrderPayList.mockResolvedValue(ok([]) as never);
  a.payConfirm.mockResolvedValue(ok(null) as never);
  a.rescheduleOrder.mockResolvedValue(ok(null) as never);
  a.transferOrder.mockResolvedValue(ok(null) as never);
  a.approvalOrder.mockResolvedValue(ok(null) as never);
  a.acceptOrder.mockResolvedValue(ok(null) as never);
  a.confirmOrder.mockResolvedValue(ok(null) as never);
  a.cancelOrder.mockResolvedValue(ok(null) as never);
  a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ slotMode: 'session' }) as never);
  a.fetchSlots.mockResolvedValue(ok([{ id: 'sl-1', slotTime: '2026-10-21T09:00:00' }]) as never);
  return a;
}

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
  resetRouter();
  vi.clearAllMocks();
});

describe('useOrderActions · 原因弹窗标题', () => {
  it('四档标题按 pendingAction 切换，未知动作落「取消」', async () => {
    const { actions } = await setup();

    actions.pendingAction.value = 'reject_approval';
    expect(actions.reasonTitle.value).toBe('审批驳回');
    actions.pendingAction.value = 'reject';
    expect(actions.reasonTitle.value).toBe('受理驳回');
    actions.pendingAction.value = 'provider_reject';
    expect(actions.reasonTitle.value).toBe('受约人拒单');
    actions.pendingAction.value = 'cancel';
    expect(actions.reasonTitle.value).toBe('取消预约');
    // default 分支：既不是驳回也不是拒单时按「取消」处理，避免标题空白
    actions.pendingAction.value = '';
    expect(actions.reasonTitle.value).toBe('取消预约');
  });

  it('四档标题都不泄漏内部键名（兜底链末级是返回 key，缺键会直接把键渲染到界面）', async () => {
    const { actions } = await setup();

    for (const action of ['reject_approval', 'reject', 'provider_reject', 'cancel']) {
      actions.pendingAction.value = action;
      const title = actions.reasonTitle.value;
      expect(title).not.toBe(action);
      expect(title).toMatch(/[\u4E00-\u9FA5]/);
    }
  });
});

describe('useOrderActions · onAction 动作分发', () => {
  it('四个「要原因」的动作统一开原因弹层，且 provider_reject 不会被后面的分支抢走', async () => {
    for (const action of ['cancel', 'reject_approval', 'reject', 'provider_reject']) {
      const { actions } = await setup();
      actions.onAction(action);
      expect(actions.reasonVisible.value).toBe(true);
      expect(actions.pendingAction.value).toBe(action);
      // 这四个动作都不该直接打接口
      const a = await api();
      expect(a.cancelOrder).not.toHaveBeenCalled();
      expect(a.confirmOrder).not.toHaveBeenCalled();
    }
  });

  it('reschedule 打开改期面板并拉时段；transfer 只开面板不打接口', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.onAction('reschedule');
    await flushPromises();
    expect(actions.rescheduleVisible.value).toBe(true);
    expect(a.fetchSlots).toHaveBeenCalledTimes(1);

    actions.onAction('transfer');
    expect(actions.transferVisible.value).toBe(true);
    expect(a.transferOrder).not.toHaveBeenCalled();
  });

  it('pay 打开收款弹窗并把金额/渠道/流水号复位成初始值', async () => {
    await prime();
    const { actions } = await setup();

    actions.payAmount.value = 999;
    actions.payChannel.value = 'wechat';
    actions.payTradeNo.value = 'old';

    actions.onAction('pay');

    expect(actions.payVisible.value).toBe(true);
    // 必须清干净：否则上一次收款的值会串到这一次
    expect(actions.payAmount.value).toBeNull();
    expect(actions.payChannel.value).toBe('offline');
    expect(actions.payTradeNo.value).toBe('');
  });

  it('approve / accept 直提且带上审批结论，成功后刷新详情与流水', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.onAction('approve');
    await flushPromises();
    expect(a.approvalOrder).toHaveBeenCalledWith({ id: 'o-1', approved: true });

    actions.onAction('accept');
    await flushPromises();
    expect(a.acceptOrder).toHaveBeenCalledWith({ id: 'o-1', accepted: true });

    // 刷新详情 + 顺带拉流水
    expect(a.fetchOrderDetail).toHaveBeenCalledTimes(2);
    expect(a.fetchOrderPayList).toHaveBeenCalledTimes(2);
  });

  it('provider_confirm / confirm / applicant_confirm / result 都走 confirmOrder', async () => {
    const a = await prime();
    const { actions } = await setup();

    for (const action of ['provider_confirm', 'confirm', 'applicant_confirm', 'result']) {
      actions.onAction(action);
      await flushPromises();
    }
    // provider_confirm 不带 confirmType：后端按 ASSIGNED 状态自行推断
    expect(a.confirmOrder).toHaveBeenCalledTimes(4);
    expect(a.confirmOrder).toHaveBeenCalledWith({ id: 'o-1' });
  });

  it('start / finish 跳执行页并带上 orderId', async () => {
    await prime();
    const { actions } = await setup();

    actions.onAction('start');
    expect(routerPush).toHaveBeenCalledWith('/reservation/execute?orderId=o-1');

    actions.onAction('finish');
    expect(routerPush).toHaveBeenCalledTimes(2);
  });

  it('未知动作静默无副作用（不能因为兜底分支误打接口或误跳页）', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.onAction('totally_unknown');

    expect(actions.reasonVisible.value).toBe(false);
    expect(actions.payVisible.value).toBe(false);
    expect(actions.transferVisible.value).toBe(false);
    expect(routerPush).not.toHaveBeenCalled();
    expect(a.cancelOrder).not.toHaveBeenCalled();
    expect(a.confirmOrder).not.toHaveBeenCalled();
  });
});

describe('useOrderActions · 线下收款', () => {
  it('金额为空或 <= 0 时早退，不打接口', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.payAmount.value = null;
    await actions.confirmPay();
    actions.payAmount.value = 0;
    await actions.confirmPay();
    actions.payAmount.value = -5;
    await actions.confirmPay();

    expect(a.payConfirm).not.toHaveBeenCalled();
  });

  it('提交成功：关弹窗、复位表单、重新拉详情与流水；流水号为空时不带该参数', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.payVisible.value = true;
    actions.payAmount.value = 120.5;
    actions.payChannel.value = 'offline';
    actions.payTradeNo.value = '';

    await actions.confirmPay();
    await flushPromises();

    expect(a.payConfirm).toHaveBeenCalledWith({
      orderId: 'o-1',
      amount: 120.5,
      channel: 'offline',
      // 空串必须落成 undefined：带上空串后端会存一条空白流水号
      tradeNo: undefined
    });
    expect(actions.payVisible.value).toBe(false);
    expect(actions.payAmount.value).toBeNull();
    expect(actions.payChannel.value).toBe('offline');
    expect(actions.payTradeNo.value).toBe('');
    expect(a.fetchOrderDetail).toHaveBeenCalledTimes(1);
    expect(a.fetchOrderPayList).toHaveBeenCalledTimes(1);
  });

  it('填了流水号时原样透传（不能被空值兜底吞掉）', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.payAmount.value = 50;
    actions.payTradeNo.value = 'WX202610200001';
    await actions.confirmPay();
    await flushPromises();

    expect(a.payConfirm).toHaveBeenCalledWith(expect.objectContaining({ tradeNo: 'WX202610200001' }));
  });

  it('业务错误时保持弹窗打开，不刷新（用户可直接改金额重试）', async () => {
    const a = await prime();
    a.payConfirm.mockResolvedValue(fail('金额与订单不符') as never);
    const { actions } = await setup();

    actions.payVisible.value = true;
    actions.payAmount.value = 100;
    await actions.confirmPay();

    expect(actions.payVisible.value).toBe(true);
    expect(actions.payAmount.value).toBe(100);
    expect(a.fetchOrderDetail).not.toHaveBeenCalled();
  });

  it('网络 reject 进 catch 并复位 paySaving', async () => {
    const a = await prime();
    a.payConfirm.mockRejectedValue(new Error('502'));
    const { actions } = await setup();

    actions.payAmount.value = 100;
    await actions.confirmPay();

    expect(errSpy).toHaveBeenCalledWith('[order-detail] pay confirm failed:', expect.any(Error));
    expect(actions.paySaving.value).toBe(false);
  });
});

describe('useOrderActions · 改期', () => {
  it('详情没有 serviceId 时早退，连面板都不开', async () => {
    const a = await prime();
    const { actions } = await setup('o-1', { ...DETAIL, serviceId: '' });

    await actions.openReschedule();

    expect(actions.rescheduleVisible.value).toBe(false);
    expect(a.fetchSlots).not.toHaveBeenCalled();
  });

  it('日期区间以详情时段为基准，跨 13 天；配置缺 slotMode 时回落 interval', async () => {
    const a = await prime();
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok({}) as never);
    const { actions } = await setup();

    await actions.openReschedule();

    const call = a.fetchSlots.mock.calls[0][0] as { serviceId: string; dateFrom: string; dateTo: string };
    expect(call.serviceId).toBe('s-1');
    expect(call.dateFrom).toBe('2026-10-20');
    expect(call.dateTo).toBe('2026-11-02');
    // cfg.data 里没有 slotMode → 兜底 interval
    expect(actions.slotMode.value).toBe('interval');
    expect(actions.rescheduleLoading.value).toBe(false);
  });

  it('详情没有 slotTime 时用「今天」当基准，且时段缺省为空数组', async () => {
    const a = await prime();
    a.fetchSlots.mockResolvedValue(ok(null) as never);
    const { actions } = await setup('o-1', { ...DETAIL, slotTime: undefined });

    await actions.openReschedule();

    const call = a.fetchSlots.mock.calls[0][0] as { dateFrom: string };
    const today = new Date();
    const expectFrom = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate()
    ).padStart(2, '0')}`;
    expect(call.dateFrom).toBe(expectFrom);
    expect(actions.rescheduleSlots.value).toEqual([]);
  });

  it('配置里的 slotMode 会覆盖默认值（session/quota 决定日历形态）', async () => {
    const a = await prime();
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ slotMode: 'quota' }) as never);
    const { actions } = await setup();

    await actions.openReschedule();

    expect(actions.slotMode.value).toBe('quota');
    expect(actions.rescheduleSlots.value).toHaveLength(1);
  });

  it('未选新时段时早退，不打改期接口', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.rescheduleSlotId.value = null;
    await actions.confirmReschedule();

    expect(a.rescheduleOrder).not.toHaveBeenCalled();
  });

  it('改期成功：只改这一张单（带 changeFields），关面板并刷新详情', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.rescheduleVisible.value = true;
    actions.rescheduleSlotId.value = 'sl-9';
    await actions.confirmReschedule();

    expect(a.rescheduleOrder).toHaveBeenCalledWith({
      id: 'o-1',
      newSlotId: 'sl-9',
      changeFields: ['slotId']
    });
    expect(actions.rescheduleVisible.value).toBe(false);
    expect(a.fetchOrderDetail).toHaveBeenCalledTimes(1);
    expect(actions.rescheduleSaving.value).toBe(false);
  });

  it('改期业务错误时保持面板打开，不刷新', async () => {
    const a = await prime();
    a.rescheduleOrder.mockResolvedValue(fail('时段已被占用') as never);
    const { actions } = await setup();

    actions.rescheduleVisible.value = true;
    actions.rescheduleSlotId.value = 'sl-9';
    await actions.confirmReschedule();

    expect(actions.rescheduleVisible.value).toBe(true);
    expect(a.fetchOrderDetail).not.toHaveBeenCalled();
  });

  it('改期 reject 进 catch 并复位 saving', async () => {
    const a = await prime();
    a.rescheduleOrder.mockRejectedValue(new Error('timeout'));
    const { actions } = await setup();

    actions.rescheduleSlotId.value = 'sl-9';
    await actions.confirmReschedule();

    expect(errSpy).toHaveBeenCalledWith('[order-detail] reschedule failed:', expect.any(Error));
    expect(actions.rescheduleSaving.value).toBe(false);
  });
});

describe('useOrderActions · 改人（转派）', () => {
  it('没有目标受约人时早退', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.transferTarget.value = '';
    await actions.confirmTransfer();

    expect(a.transferOrder).not.toHaveBeenCalled();
  });

  it('转派成功：关面板、清空两个输入、刷新详情', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.transferVisible.value = true;
    actions.transferTarget.value = 'u-9';
    actions.transferReason.value = '原受约人休假';
    await actions.confirmTransfer();

    expect(a.transferOrder).toHaveBeenCalledWith({
      orderId: 'o-1',
      toUserId: 'u-9',
      reason: '原受约人休假'
    });
    expect(actions.transferVisible.value).toBe(false);
    expect(actions.transferTarget.value).toBe('');
    expect(actions.transferReason.value).toBe('');
    expect(a.fetchOrderDetail).toHaveBeenCalledTimes(1);
  });

  it('转派业务错误时保留面板与输入，便于改目标重试', async () => {
    const a = await prime();
    a.transferOrder.mockResolvedValue(fail('目标用户不在该服务范围') as never);
    const { actions } = await setup();

    actions.transferVisible.value = true;
    actions.transferTarget.value = 'u-9';
    await actions.confirmTransfer();

    expect(actions.transferVisible.value).toBe(true);
    expect(actions.transferTarget.value).toBe('u-9');
    expect(a.fetchOrderDetail).not.toHaveBeenCalled();
  });

  it('转派 reject 进 catch 并复位 saving', async () => {
    const a = await prime();
    a.transferOrder.mockRejectedValue(new Error('500'));
    const { actions } = await setup();

    actions.transferTarget.value = 'u-9';
    await actions.confirmTransfer();

    expect(errSpy).toHaveBeenCalledWith('[order-detail] transfer failed:', expect.any(Error));
    expect(actions.transferSaving.value).toBe(false);
  });
});

describe('useOrderActions · 原因弹窗提交', () => {
  it('原因为空时早退，四个动作一个都不打', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.reason.value = '';
    await actions.confirmCancel();

    expect(a.cancelOrder).not.toHaveBeenCalled();
    expect(a.approvalOrder).not.toHaveBeenCalled();
    expect(a.acceptOrder).not.toHaveBeenCalled();
    expect(a.confirmOrder).not.toHaveBeenCalled();
  });

  it('reject_approval 走 approvalOrder(approved:false, comment)', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.pendingAction.value = 'reject_approval';
    actions.reason.value = '材料不全';
    await actions.confirmCancel();
    await flushPromises();

    expect(a.approvalOrder).toHaveBeenCalledWith({ id: 'o-1', approved: false, comment: '材料不全' });
    expect(actions.reasonVisible.value).toBe(false);
    expect(actions.reason.value).toBe('');
    expect(actions.pendingAction.value).toBe('');
    expect(a.fetchOrderDetail).toHaveBeenCalledTimes(1);
  });

  it('reject 走 acceptOrder(accepted:false, comment)', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.pendingAction.value = 'reject';
    actions.reason.value = '资源不足';
    await actions.confirmCancel();
    await flushPromises();

    expect(a.acceptOrder).toHaveBeenCalledWith({ id: 'o-1', accepted: false, comment: '资源不足' });
  });

  it('provider_reject 走 confirmOrder(confirmType:provider, accepted:false, opinion)', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.pendingAction.value = 'provider_reject';
    actions.reason.value = '当天请假';
    await actions.confirmCancel();
    await flushPromises();

    // 注意字段名是 opinion 而不是 comment —— 后端对这个动作强校验意见必填
    expect(a.confirmOrder).toHaveBeenCalledWith({
      id: 'o-1',
      confirmType: 'provider',
      accepted: false,
      opinion: '当天请假'
    });
  });

  it('默认分支（cancel 及未知动作）走 cancelOrder(reason)', async () => {
    const a = await prime();
    const { actions } = await setup();

    actions.pendingAction.value = 'cancel';
    actions.reason.value = '临时有事';
    await actions.confirmCancel();
    await flushPromises();
    expect(a.cancelOrder).toHaveBeenCalledWith({ id: 'o-1', reason: '临时有事' });

    actions.pendingAction.value = '';
    actions.reason.value = '兜底';
    await actions.confirmCancel();
    await flushPromises();
    expect(a.cancelOrder).toHaveBeenCalledTimes(2);
  });

  it('提交 reject 时进 catch，且不关弹窗（用户可重试）', async () => {
    const a = await prime();
    a.cancelOrder.mockRejectedValue(new Error('409'));
    const { actions } = await setup();

    actions.pendingAction.value = 'cancel';
    actions.reason.value = '临时有事';
    actions.reasonVisible.value = true;
    await actions.confirmCancel();

    expect(errSpy).toHaveBeenCalledWith('[order-detail] submit failed:', expect.any(Error));
    expect(actions.reasonVisible.value).toBe(true);
    expect(actions.reason.value).toBe('临时有事');
  });
});

describe('useOrderActions · 刷新与流水列', () => {
  it('刷新详情时 data 为 null 会把 detail 置空（而不是留着旧单）', async () => {
    const a = await prime();
    a.fetchOrderDetail.mockResolvedValue(ok(null) as never);
    const { actions, detail } = await setup();

    actions.onAction('confirm');
    await flushPromises();

    expect(detail.value).toBeNull();
  });

  it('刷新详情 reject 被吞掉，不产生未捕获 rejection', async () => {
    const a = await prime();
    a.fetchOrderDetail.mockRejectedValue(new Error('offline'));
    const { actions, detail } = await setup();

    actions.onAction('confirm');
    await flushPromises();

    // 详情保持原值，页面不会白屏
    expect(detail.value).toEqual(DETAIL);
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('流水列：方向、渠道、金额、时间的兜底渲染', async () => {
    await prime();
    const { actions } = await setup();
    const cols = actions.payColumns as Array<{ key: string; render?: (r: unknown) => string }>;
    const render = (key: string, row: unknown) => cols.find(c => c.key === key)!.render!(row);

    expect(render('direction', { direction: 'refund' })).toBe('退费');
    expect(render('direction', { direction: 'pay' })).toBe('收款');

    expect(render('payChannel', { payChannel: 'wechat' })).toBe('微信支付');
    // 渠道缺失时回落线下收款，而不是渲染成 ch_offline 这种内部键
    expect(render('payChannel', { payChannel: '' })).toBe('线下收款');

    expect(render('amount', { amount: 12.5 })).toBe('¥12.50');
    expect(render('amount', {})).toBe('¥0.00');

    expect(render('paidTime', { paidTime: '2026-10-20 10:00' })).toBe('2026-10-20 10:00');
    expect(render('paidTime', { createTime: '2026-10-20 09:00' })).toBe('2026-10-20 09:00');
    expect(render('paidTime', {})).toBe('');
  });

  it('loadPayList 直接暴露给视图，data 缺省时落空数组', async () => {
    const a = await prime();
    a.fetchOrderPayList.mockResolvedValue(ok(null) as never);
    const { actions } = await setup();

    await actions.loadPayList();
    expect(actions.pays.value).toEqual([]);

    // 流水接口直接返回数组（不是 PageListResult 外壳），别按 rows 取
    a.fetchOrderPayList.mockResolvedValue(ok([{ id: 'p1' }]) as never);
    await actions.loadPayList();
    expect(actions.pays.value).toEqual([{ id: 'p1' }]);
  });
});

/**
 * 「发后不理」分支：这些 `.catch(() => {})` 是防 Uncaught (in promise) 的最后一道防线。
 * 请求层（service/request 的 onError）已经会弹全局错误提示，所以这里**故意**静默，
 * 但绝不能把异常漏成未捕获 rejection —— 那会污染控制台并可能中断后续渲染。
 */
describe('useOrderActions · 发后不理的失败分支', () => {
  it('改期面板拉时段失败：loading 必须复位（否则 NSpin 永久转圈、日历永不渲染）', async () => {
    const a = await prime();
    a.fetchSlots.mockRejectedValue(new Error('slots 500'));
    const { actions } = await setup();

    // 直接 await：openReschedule 仍向上抛，由调用方 catch 兜底
    await expect(actions.openReschedule()).rejects.toThrow('slots 500');

    expect(actions.rescheduleLoading.value).toBe(false);
    expect(actions.rescheduleVisible.value).toBe(true);
  });

  it('运行时配置失败同样要复位 loading', async () => {
    const a = await prime();
    a.fetchServiceRuntimeConfig.mockRejectedValue(new Error('cfg 500'));
    const { actions } = await setup();

    await expect(actions.openReschedule()).rejects.toThrow('cfg 500');
    expect(actions.rescheduleLoading.value).toBe(false);
  });

  it('onAction("reschedule") 的失败被吞掉，不产生未捕获 rejection', async () => {
    const a = await prime();
    a.fetchSlots.mockRejectedValue(new Error('boom'));
    const { actions } = await setup();

    expect(() => actions.onAction('reschedule')).not.toThrow();
    await flushPromises();

    // 面板已打开但 loading 已复位，用户能关掉它重试
    expect(actions.rescheduleVisible.value).toBe(true);
    expect(actions.rescheduleLoading.value).toBe(false);
  });

  it('approve / accept / provider_confirm / confirm 四个直提动作失败时都被吞掉', async () => {
    const a = await prime();
    a.approvalOrder.mockRejectedValue(new Error('approve fail'));
    a.acceptOrder.mockRejectedValue(new Error('accept fail'));
    a.confirmOrder.mockRejectedValue(new Error('confirm fail'));
    const { actions, detail } = await setup();

    for (const action of ['approve', 'accept', 'provider_confirm', 'confirm']) {
      actions.onAction(action);
    }
    await flushPromises();

    // 详情保持原值：动作失败不该把页面刷成空
    expect(detail.value).toEqual(DETAIL);
    expect(a.fetchOrderDetail).not.toHaveBeenCalled();
  });

  it('动作成功后刷新详情，但流水刷新失败不影响详情回填', async () => {
    const a = await prime();
    a.fetchOrderPayList.mockRejectedValue(new Error('pays 500'));
    const { actions, detail } = await setup();

    actions.onAction('confirm');
    await flushPromises();

    expect(a.fetchOrderDetail).toHaveBeenCalledTimes(1);
    expect(detail.value).toEqual(DETAIL);
  });

  it('收款成功后流水刷新失败，不影响「已收款」的主流程收尾', async () => {
    const a = await prime();
    a.fetchOrderPayList.mockRejectedValue(new Error('pays 500'));
    const { actions } = await setup();

    actions.payAmount.value = 66;
    await actions.confirmPay();
    await flushPromises();

    expect(actions.payVisible.value).toBe(false);
    expect(actions.paySaving.value).toBe(false);
  });

  it('原因弹窗提交成功后刷新详情失败，不影响弹窗收尾（避免用户重复提交）', async () => {
    const a = await prime();
    a.fetchOrderDetail.mockRejectedValue(new Error('detail 500'));
    const { actions } = await setup();

    actions.pendingAction.value = 'cancel';
    actions.reason.value = '临时有事';
    actions.reasonVisible.value = true;
    await actions.confirmCancel();
    await flushPromises();

    expect(actions.reasonVisible.value).toBe(false);
    expect(actions.reason.value).toBe('');
    expect(a.cancelOrder).toHaveBeenCalledTimes(1);
  });
});

describe('useOrderActions · 提交态与结果提示', () => {
  const messageSpy = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    destroyAll: vi.fn()
  };

  beforeEach(() => {
    messageSpy.success.mockClear();
    messageSpy.error.mockClear();
    (window as unknown as { $message: typeof messageSpy }).$message = messageSpy;
  });

  it('直提动作进行中置 acting，成功后提示并复位；期间再次触发被拦截', async () => {
    const a = await prime();
    let release: (v: unknown) => void = () => {};
    a.confirmOrder.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );
    const { actions } = await setup();

    actions.onAction('confirm');
    expect(actions.acting.value).toBe('confirm');
    // 提交中再次触发其他动作不重复打接口
    actions.onAction('approve');
    expect(a.approvalOrder).not.toHaveBeenCalled();

    release(ok(null));
    await flushPromises();
    expect(actions.acting.value).toBe('');
    expect(messageSpy.success).toHaveBeenCalledWith('操作成功');
    expect(a.fetchOrderDetail).toHaveBeenCalledTimes(1);
  });

  it('直提动作业务错误（res.error）不刷新详情，提示后端错误并复位 acting', async () => {
    const a = await prime();
    a.confirmOrder.mockResolvedValue(fail('订单状态已变更，请刷新后重试') as never);
    const { actions } = await setup();

    actions.onAction('confirm');
    await flushPromises();

    expect(messageSpy.error).toHaveBeenCalledWith('订单状态已变更，请刷新后重试');
    expect(a.fetchOrderDetail).not.toHaveBeenCalled();
    expect(actions.acting.value).toBe('');
    expect(messageSpy.success).not.toHaveBeenCalled();
  });

  it('直提动作 reject 时提示异常信息，且不产生未捕获 rejection', async () => {
    const a = await prime();
    a.acceptOrder.mockRejectedValue(new Error('网络超时'));
    const { actions } = await setup();

    actions.onAction('accept');
    await flushPromises();

    expect(messageSpy.error).toHaveBeenCalledWith('网络超时');
    expect(actions.acting.value).toBe('');
  });

  it('缺少错误信息的 reject 走兜底文案', async () => {
    const a = await prime();
    a.approvalOrder.mockRejectedValue({});
    const { actions } = await setup();

    actions.onAction('approve');
    await flushPromises();
    expect(messageSpy.error).toHaveBeenCalledWith('操作失败');
  });

  it('原因弹窗业务错误：保留弹窗与原因、提示错误并复位 reasonSaving', async () => {
    const a = await prime();
    a.cancelOrder.mockResolvedValue(fail('订单已支付，无法取消') as never);
    const { actions } = await setup();

    actions.pendingAction.value = 'cancel';
    actions.reason.value = '临时有事';
    actions.reasonVisible.value = true;
    await actions.confirmCancel();

    expect(actions.reasonVisible.value).toBe(true);
    expect(actions.reason.value).toBe('临时有事');
    expect(actions.reasonSaving.value).toBe(false);
    expect(messageSpy.error).toHaveBeenCalledWith('订单已支付，无法取消');
    expect(a.fetchOrderDetail).not.toHaveBeenCalled();
  });

  it('原因弹窗提交中重复点击被 reasonSaving 拦住', async () => {
    const a = await prime();
    let release: (v: unknown) => void = () => {};
    a.cancelOrder.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );
    const { actions } = await setup();

    actions.pendingAction.value = 'cancel';
    actions.reason.value = '临时有事';
    const first = actions.confirmCancel();
    // 第一次调用同步把 reasonSaving 置 true，第二次直接早退
    await actions.confirmCancel();
    expect(actions.reasonSaving.value).toBe(true);
    expect(a.cancelOrder).toHaveBeenCalledTimes(1);

    release(ok(null));
    await first;
    await flushPromises();
    expect(actions.reasonSaving.value).toBe(false);
    expect(messageSpy.success).toHaveBeenCalledWith('操作成功');
  });

  it('收款业务错误提示后端文案并保持弹窗；成功提示收款已确认', async () => {
    const a = await prime();
    a.payConfirm.mockResolvedValueOnce(fail('金额与订单不符') as never);
    const { actions } = await setup();

    actions.payVisible.value = true;
    actions.payAmount.value = 10;
    await actions.confirmPay();
    expect(messageSpy.error).toHaveBeenCalledWith('金额与订单不符');
    expect(actions.payVisible.value).toBe(true);

    a.payConfirm.mockResolvedValueOnce(ok(null) as never);
    await actions.confirmPay();
    expect(actions.payVisible.value).toBe(false);
    expect(messageSpy.success).toHaveBeenCalledWith('收款已确认');
  });

  it('改期 / 转派业务错误提示兜底文案，reject 提示异常信息', async () => {
    const a = await prime();
    a.rescheduleOrder.mockResolvedValueOnce(fail('时段已被占用') as never);
    a.transferOrder.mockResolvedValueOnce(fail('目标用户不可用') as never);
    const { actions } = await setup();

    actions.rescheduleSlotId.value = 'sl-1';
    await actions.confirmReschedule();
    expect(messageSpy.error).toHaveBeenCalledWith('时段已被占用');

    actions.transferTarget.value = 'u-1';
    await actions.confirmTransfer();
    expect(messageSpy.error).toHaveBeenCalledWith('目标用户不可用');

    a.rescheduleOrder.mockRejectedValueOnce(new Error('timeout'));
    await actions.confirmReschedule();
    expect(messageSpy.error).toHaveBeenCalledWith('timeout');
  });

  it('流水方向/状态标签：未知状态回落原值，空状态回落 --', async () => {
    await prime();
    const { actions } = await setup();

    expect(actions.payDirectionLabel('refund')).toBe('退费');
    expect(actions.payDirectionLabel('pay')).toBe('收款');
    expect(actions.payStatusLabel('success')).toBe('支付成功');
    expect(actions.payStatusLabel('')).toBe('--');
    expect(actions.payStatusLabel(undefined)).toBe('--');
    expect(actions.payStatusLabel('weird_status')).toBe('weird_status');
  });

  it('onAction("reschedule") 拉时段失败时给出错误提示且不复位面板', async () => {
    const a = await prime();
    a.fetchSlots.mockRejectedValue(new Error('slots 500'));
    const { actions } = await setup();

    actions.onAction('reschedule');
    await flushPromises();
    expect(messageSpy.error).toHaveBeenCalledWith('slots 500');
    expect(actions.rescheduleVisible.value).toBe(true);
    expect(actions.rescheduleLoading.value).toBe(false);
  });
});
