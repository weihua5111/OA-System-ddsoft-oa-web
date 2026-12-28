/**
 * order-detail/index.vue —— 订单详情视图（拆分后的呈现层）。
 *
 * 20261009-audit：原文件 581 行，超过规范「新增 `.vue` 不超过 500 行」，
 * 已把动作编排抽到 `use-order-actions.ts`（该 composable 另有独立测试）。
 * 这里只测本文件自己的职责：
 *   - 路由取参（id / action）与 onMounted 的加载、失败兜底
 *   - 步骤条、时间轴、表单快照、凭证区、支付流水、动作栏六块的条件渲染
 *   - 四个弹层与其确认按钮的 disabled 守卫
 *   - 从工作台直达时自动展开改期 / 改人面板
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, resetRouter, routeState, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

// 子组件替换成「只暴露 props 的录制 stub」：它们各自已有 100% 覆盖的独立测试，
// 这里只需断言父页把什么传了下去，避免无关分支干扰。
vi.mock('@/views/_business/reservation/components/StatusTag.vue', () => ({
  default: { name: 'StatusTag', props: ['status'], setup: () => () => null }
}));
vi.mock('@/views/_business/reservation/components/StepBar.vue', () => ({
  default: { name: 'StepBar', props: ['steps'], setup: () => () => null }
}));
vi.mock('@/views/_business/reservation/components/QrDisplay.vue', () => ({
  default: { name: 'QrDisplay', props: ['orderId', 'qrMode'], setup: () => () => null }
}));
vi.mock('@/views/_business/reservation/components/DynamicForm.vue', () => ({
  // readOnly 必须声明成 Boolean：模板里写的是无值的 `read-only`，
  // 只有 Boolean 类型才会把空串强转成 true（与真实组件的 props 声明一致）。
  default: {
    name: 'DynamicForm',
    props: { rules: Array, initialValues: Object, readOnly: Boolean, formId: String },
    setup: () => () => null
  }
}));
vi.mock('@/views/_business/reservation/components/SlotCalendar.vue', () => ({
  default: {
    name: 'SlotCalendar',
    props: ['modelValue', 'slots', 'slotMode'],
    emits: ['update:modelValue'],
    setup: () => () => null
  }
}));

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

function detailFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: 'o-1',
    serviceId: 's-1',
    serviceName: '上门维修',
    orderNo: 'R20261020001',
    status: 'submitted',
    slotTime: '2026-10-20T09:00:00',
    steps: [{ key: 'submitted', label: '已提交' }],
    traces: [
      { statusLabel: '已提交', time: '2026-10-19 10:00', operator: '张三' },
      { statusLabel: '已受理', time: '2026-10-19 11:00', operator: '李四' }
    ],
    actions: [
      { action: 'cancel', label: '取消', primary: false },
      { action: 'confirm', label: '确认', primary: true }
    ],
    credential: null,
    applyFormSnapshot: null,
    ...overrides
  };
}

async function mountView() {
  const mod = await import('@/views/_business/reservation/order-detail/index.vue');
  const wrapper = mountRsv(mod.default);
  await flushPromises();
  return wrapper;
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    fetchOrderDetail: vi.mocked(rsv.fetchOrderDetail),
    fetchOrderPayList: vi.mocked(rsv.fetchOrderPayList),
    fetchSlots: vi.mocked(rsv.fetchSlots),
    fetchServiceRuntimeConfig: vi.mocked(rsv.fetchServiceRuntimeConfig)
  };
}

async function prime(detail: unknown = detailFixture(), pays: unknown = []) {
  const a = await api();
  a.fetchOrderDetail.mockResolvedValue(ok(detail) as never);
  a.fetchOrderPayList.mockResolvedValue(ok(pays) as never);
  a.fetchSlots.mockResolvedValue(ok([]) as never);
  a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ slotMode: 'interval' }) as never);
  return a;
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
  vi.clearAllMocks();
  routeState.query = { id: 'o-1' };
});

describe('order-detail 视图', () => {
  it('按 route.query.id 拉详情，渲染标题/状态/步骤条/时间轴', async () => {
    const a = await prime();
    const wrapper = await mountView();

    expect(a.fetchOrderDetail).toHaveBeenCalledWith('o-1');
    expect(wrapper.find('.rsv-od').exists()).toBe(true);
    expect(wrapper.find('h1').text()).toBe('上门维修');
    expect(wrapper.find('.rsv-od__no').text()).toBe('R20261020001');
    expect(wrapper.findComponent({ name: 'StatusTag' }).props('status')).toBe('submitted');

    // 步骤条拿的是详情里的 steps，前端不做裁剪
    expect(wrapper.findComponent({ name: 'StepBar' }).props('steps')).toEqual([{ key: 'submitted', label: '已提交' }]);

    const traces = wrapper.findAll('.n-timeline-item');
    expect(traces).toHaveLength(2);
  });

  it('详情加载失败：吞掉异常、留日志、不渲染主容器（不白屏报错）', async () => {
    const a = await prime();
    a.fetchOrderDetail.mockRejectedValue(new Error('404'));

    const wrapper = await mountView();

    expect(errSpy).toHaveBeenCalledWith('[order-detail] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-od').exists()).toBe(false);
  });

  it('详情 data 为 null 时不渲染主容器', async () => {
    await prime(null);
    const wrapper = await mountView();
    expect(wrapper.find('.rsv-od').exists()).toBe(false);
  });

  it('表单快照存在时只读渲染 DynamicForm，并带上规则与初始值', async () => {
    await prime(
      detailFixture({
        applyFormSnapshot: { rules: [{ field: 'phone' }], values: { phone: '138' } }
      })
    );
    const wrapper = await mountView();

    const form = wrapper.findComponent({ name: 'DynamicForm' });
    expect(form.exists()).toBe(true);
    expect(form.props('readOnly')).toBe(true);
    expect(form.props('rules')).toEqual([{ field: 'phone' }]);
    expect(form.props('initialValues')).toEqual({ phone: '138' });
    expect(form.props('formId')).toBe('rsv-snap-o-1');
  });

  it('没有表单快照就不渲染 DynamicForm（存量单可能没有申请表单）', async () => {
    await prime();
    const wrapper = await mountView();
    expect(wrapper.findComponent({ name: 'DynamicForm' }).exists()).toBe(false);
  });

  it('凭证区把 qrMode 透传给 QrDisplay；qrMode 缺省时回落 dynamic', async () => {
    await prime(detailFixture({ credential: { qrMode: 'static_inline' } }));
    const w1 = await mountView();
    expect(w1.findComponent({ name: 'QrDisplay' }).props('qrMode')).toBe('static_inline');
    expect(w1.findComponent({ name: 'QrDisplay' }).props('orderId')).toBe('o-1');

    await prime(detailFixture({ credential: {} }));
    const w2 = await mountView();
    // credential 在、但没写 qrMode → 必须回落 dynamic，不能把 undefined 传给组件
    expect(w2.findComponent({ name: 'QrDisplay' }).props('qrMode')).toBe('dynamic');

    await prime(detailFixture({ credential: null }));
    const w3 = await mountView();
    expect(w3.findComponent({ name: 'QrDisplay' }).exists()).toBe(false);
  });

  it('侧栏支付信息渲染流水：金额/方向/渠道/状态/时间兜底', async () => {
    await prime(detailFixture(), [
      {
        id: 'p1',
        direction: 'pay',
        payChannel: 'wechat',
        amount: 30,
        status: 'success',
        tradeNo: 'WX20261019001',
        paidTime: '2026-10-19 12:00'
      },
      { id: 'p2', direction: 'refund', payChannel: '', amount: null, createTime: '2026-10-19 13:00' }
    ]);
    const wrapper = await mountView();

    const items = wrapper.findAll('.rsv-od__pay-item');
    expect(items).toHaveLength(2);
    expect(items[0].text()).toContain('¥30.00');
    expect(items[0].text()).toContain('收款');
    expect(items[0].text()).toContain('微信支付');
    expect(items[0].text()).toContain('支付成功');
    expect(items[0].text()).toContain('2026-10-19 12:00');
    expect(items[0].text()).toContain('流水号 WX20261019001');

    // 金额/渠道/状态/时间全部走兜底，不渲染 undefined
    expect(items[1].text()).toContain('¥0.00');
    expect(items[1].text()).toContain('退费');
    expect(items[1].text()).toContain('线下收款');
    expect(items[1].text()).toContain('--');
    expect(items[1].text()).toContain('2026-10-19 13:00');
  });

  it('没有流水时侧栏展示空文案，不渲染流水条目', async () => {
    await prime();
    const wrapper = await mountView();
    expect(wrapper.findAll('.rsv-od__pay-item')).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无支付流水');
  });

  it('动作栏按后端返回的 actions 渲染，primary 决定按钮样式', async () => {
    await prime();
    const wrapper = await mountView();

    const btns = wrapper.findAll('.rsv-od__actions button');
    expect(btns).toHaveLength(2);
    expect(btns[0].text()).toBe('取消');
    expect(btns[1].text()).toBe('确认');
    expect(wrapper.findAllComponents({ name: 'NButton' })[0].props('type')).toBe('default');
    expect(wrapper.findAllComponents({ name: 'NButton' })[1].props('type')).toBe('primary');
  });

  it('没有动作时动作栏整块不渲染', async () => {
    await prime(detailFixture({ actions: [] }));
    const wrapper = await mountView();
    expect(wrapper.find('.rsv-od__actions').exists()).toBe(false);
  });

  it('点「取消」类动作弹出原因弹层，标题与确认按钮的 disabled 都跟着走', async () => {
    await prime();
    const wrapper = await mountView();

    await wrapper.findAll('.rsv-od__actions button')[0].trigger('click');
    await flushPromises();

    const modal = wrapper.findComponent({ name: 'NModal' });
    expect(modal.props('show')).toBe(true);
    expect(modal.props('title')).toBe('取消预约');

    // 原因为空 → 确认按钮 disabled（后端要求必填原因）
    const confirmBtn = wrapper.findAllComponents({ name: 'NButton' }).at(-1)!;
    expect(confirmBtn.props('disabled')).toBe(true);

    await wrapper.find('.n-input').setValue('临时有事');
    await flushPromises();
    expect(wrapper.findAllComponents({ name: 'NButton' }).at(-1)!.props('disabled')).toBe(false);
  });

  it('原因弹层的 update:show 能关闭它', async () => {
    await prime();
    const wrapper = await mountView();

    await wrapper.findAll('.rsv-od__actions button')[0].trigger('click');
    await flushPromises();
    await wrapper.findComponent({ name: 'NModal' }).vm.$emit('update:show', false);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);
  });

  it('从工作台带 action=reschedule 进入时自动展开改期面板并拉时段', async () => {
    const a = await prime();
    routeState.query = { id: 'o-1', action: 'reschedule' };

    const wrapper = await mountView();

    expect(a.fetchSlots).toHaveBeenCalledTimes(1);
    const modal = wrapper.findAllComponents({ name: 'NModal' })[1];
    expect(modal.props('show')).toBe(true);
    // 时段未选 → 确认 disabled
    expect(modal.findAllComponents({ name: 'NButton' }).at(-1)!.props('disabled')).toBe(true);
  });

  it('从工作台带 action=transfer 进入时自动展开改人面板', async () => {
    await prime();
    routeState.query = { id: 'o-1', action: 'transfer' };

    const wrapper = await mountView();

    const modal = wrapper.findAllComponents({ name: 'NModal' })[2];
    expect(modal.props('show')).toBe(true);
    expect(modal.props('title')).toBe('转派');
    // 未填目标受约人 → 确认 disabled
    expect(modal.findAllComponents({ name: 'NButton' }).at(-1)!.props('disabled')).toBe(true);
  });
});

/** 四个弹层：用「动作齐全」的详情驱动，逐个打开并验证守卫与透传 */
describe('order-detail 视图 · 四个弹层', () => {
  const FULL = detailFixture({
    actions: [
      { action: 'cancel', label: '取消', primary: false },
      { action: 'reschedule', label: '改期', primary: false },
      { action: 'transfer', label: '转派', primary: false },
      { action: 'pay', label: '收款', primary: true }
    ]
  });

  /** 打开第 i 个动作对应的弹层（动作栏按钮顺序 = actions 顺序） */
  async function open(wrapper: Awaited<ReturnType<typeof mountView>>, i: number) {
    await wrapper.findAll('.rsv-od__actions button')[i].trigger('click');
    await flushPromises();
  }

  it('改期面板：loading 结束后渲染日历并把 slotMode / slots 透传下去', async () => {
    const a = await prime(FULL, []);
    a.fetchSlots.mockResolvedValue(ok([{ id: 'sl-1' }, { id: 'sl-2' }]) as never);
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ slotMode: 'session' }) as never);

    const wrapper = await mountView();
    await open(wrapper, 1);

    const cal = wrapper.findComponent({ name: 'SlotCalendar' });
    expect(cal.exists()).toBe(true);
    expect(cal.props('slotMode')).toBe('session');
    expect((cal.props('slots') as unknown[]).length).toBe(2);
    // 时段未选 → 确认 disabled
    expect(
      wrapper.findAllComponents({ name: 'NModal' })[1].findAllComponents({ name: 'NButton' }).at(-1)!.props('disabled')
    ).toBe(true);
  });

  it('改期面板加载中渲染 NEmpty 占位（NSpin 的 v-else-if 分支）', async () => {
    const a = await prime(FULL, []);
    // 卡住时段请求，让 rescheduleLoading 停在 true，观察中间态
    let release: (v: unknown) => void = () => {};
    a.fetchSlots.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );
    a.fetchServiceRuntimeConfig.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountView();
    await wrapper.findAll('.rsv-od__actions button')[1].trigger('click');
    await flushPromises();

    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
    expect(wrapper.findAllComponents({ name: 'NEmpty' }).length).toBeGreaterThan(0);

    release(ok([]));
    await flushPromises();
  });

  it('重开改期面板且请求未回包时，日历与 NEmpty 都不渲染（旧时段还在数组里）', async () => {
    const a = await prime(FULL, []);
    a.fetchSlots.mockResolvedValue(ok([{ id: 'sl-1' }]) as never);

    const wrapper = await mountView();
    await open(wrapper, 1);
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(true);

    // 关掉面板，并让下一次时段请求挂起
    const modal = wrapper.findAllComponents({ name: 'NModal' })[1];
    await modal.vm.$emit('update:show', false);
    await flushPromises();
    let release: (v: unknown) => void = () => {};
    a.fetchSlots.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );
    a.fetchServiceRuntimeConfig.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    await open(wrapper, 1);

    // loading=true 且 rescheduleSlots 还是上一次的结果 → `v-else-if` 两侧都不成立，
    // 此时 NSpin 里是空的（不是把过期时段当成新结果展示出来）。
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
    expect(wrapper.findAllComponents({ name: 'NEmpty' }).length).toBe(0);

    release(ok([]));
    await flushPromises();
  });

  it('改期面板选中时段后确认按钮解锁', async () => {
    const a = await prime(FULL, []);
    a.fetchSlots.mockResolvedValue(ok([{ id: 'sl-1' }]) as never);

    const wrapper = await mountView();
    await open(wrapper, 1);

    const modal = wrapper.findAllComponents({ name: 'NModal' })[1];
    // 日历 v-model 回写 rescheduleSlotId
    wrapper.findComponent({ name: 'SlotCalendar' }).vm.$emit('update:modelValue', 'sl-1');
    await flushPromises();
    expect(modal.findAllComponents({ name: 'NButton' }).at(-1)!.props('disabled')).toBe(false);
  });

  it('改人面板：填了目标受约人后确认按钮解锁，点确认调转派接口', async () => {
    await prime(FULL, []);
    const rsv = await import('@/service/api/reservation');
    vi.mocked(rsv.transferOrder).mockResolvedValue(ok(null) as never);

    const wrapper = await mountView();
    await open(wrapper, 2);

    const modal = wrapper.findAllComponents({ name: 'NModal' })[2];
    await modal.findAll('.n-input')[0].setValue('u-9');
    await flushPromises();
    expect(modal.findAllComponents({ name: 'NButton' }).at(-1)!.props('disabled')).toBe(false);

    await modal.findAllComponents({ name: 'NButton' }).at(-1)!.trigger('click');
    await flushPromises();
    expect(vi.mocked(rsv.transferOrder)).toHaveBeenCalledWith({
      orderId: 'o-1',
      toUserId: 'u-9',
      reason: ''
    });
  });

  it('收款弹层：金额为空或 <=0 时确认禁用，填了正数后解锁并调收款接口', async () => {
    await prime(FULL, []);
    const rsv = await import('@/service/api/reservation');
    vi.mocked(rsv.payConfirm).mockResolvedValue(ok(null) as never);

    const wrapper = await mountView();
    await open(wrapper, 3);

    const modal = wrapper.findAllComponents({ name: 'NModal' })[3];
    const confirm = () => modal.findAllComponents({ name: 'NButton' }).at(-1)!;
    expect(modal.props('show')).toBe(true);
    expect(confirm().props('disabled')).toBe(true);

    // 0 也必须算「没填」——后端不接受 0 元收款
    await modal.find('.n-input-number').setValue('0');
    await flushPromises();
    expect(confirm().props('disabled')).toBe(true);

    await modal.find('.n-input-number').setValue('88.5');
    await flushPromises();
    expect(confirm().props('disabled')).toBe(false);

    await confirm().trigger('click');
    await flushPromises();
    expect(vi.mocked(rsv.payConfirm)).toHaveBeenCalledWith(
      expect.objectContaining({ orderId: 'o-1', amount: 88.5, channel: 'offline' })
    );
  });

  it('收款弹层的渠道下拉覆盖五种收款渠道，且选项文案走门户文案表', async () => {
    await prime(FULL, []);
    const wrapper = await mountView();
    await open(wrapper, 3);

    const select = wrapper.findAllComponents({ name: 'NModal' })[3].findComponent({ name: 'NSelect' });
    const options = select.props('options') as Array<{ label: string; value: string }>;
    expect(options.map(o => o.value)).toEqual(['offline', 'transfer', 'wechat', 'alipay', 'union']);
    expect(options[0].label).toBe('线下收款');
    expect(options[2].label).toBe('微信支付');
  });

  it('改人 / 改期 / 收款三个弹层的 update:show 都能关闭自己', async () => {
    const a = await prime(FULL, []);
    a.fetchSlots.mockResolvedValue(ok([]) as never);

    const wrapper = await mountView();
    for (const i of [1, 2, 3]) {
      await open(wrapper, i);
      const modal = wrapper.findAllComponents({ name: 'NModal' })[i];
      expect(modal.props('show')).toBe(true);
      await modal.vm.$emit('update:show', false);
      await flushPromises();
      expect(wrapper.findAllComponents({ name: 'NModal' })[i].props('show')).toBe(false);
    }
  });

  it('四个弹层左上角的 × 都能关掉自己（企业级弹层的必备出口）', async () => {
    const a = await prime(FULL, []);
    a.fetchSlots.mockResolvedValue(ok([]) as never);

    const wrapper = await mountView();

    // 0=原因、1=改期、2=改人、3=收款，各自的关闭动作由 0 号按钮承担
    for (const [i, triggerIdx] of [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3]
    ] as const) {
      await open(wrapper, triggerIdx);
      const modal = wrapper.findAllComponents({ name: 'NModal' })[i];
      expect(modal.props('show')).toBe(true);

      const close = modal.findAllComponents({ name: 'NButton' })[0];
      expect(close.text()).toBe('×');
      await close.trigger('click');
      await flushPromises();
      expect(wrapper.findAllComponents({ name: 'NModal' })[i].props('show')).toBe(false);
    }
  });

  it('改人弹层的原因输入框与收款弹层的渠道 / 流水号输入框都能写回状态', async () => {
    const a = await prime(FULL, []);
    a.fetchSlots.mockResolvedValue(ok([]) as never);
    const rsv = await import('@/service/api/reservation');
    vi.mocked(rsv.transferOrder).mockResolvedValue(ok(null) as never);
    vi.mocked(rsv.payConfirm).mockResolvedValue(ok(null) as never);

    const wrapper = await mountView();

    // 改人：第二个输入框是转派原因，必须原样带到接口
    await open(wrapper, 2);
    const transferModal = wrapper.findAllComponents({ name: 'NModal' })[2];
    const transferInputs = transferModal.findAll('.n-input');
    await transferInputs[0].setValue('u-9');
    await transferInputs[1].setValue('原受约人休假');
    await flushPromises();
    await transferModal.findAllComponents({ name: 'NButton' }).at(-1)!.trigger('click');
    await flushPromises();
    expect(vi.mocked(rsv.transferOrder)).toHaveBeenCalledWith({
      orderId: 'o-1',
      toUserId: 'u-9',
      reason: '原受约人休假'
    });

    // 收款：渠道下拉与流水号输入框
    await open(wrapper, 3);
    const payModal = wrapper.findAllComponents({ name: 'NModal' })[3];
    await payModal.find('.n-input-number').setValue('30');
    // NSelect stub 是原生 <select>，用实例派发更贴近「用户选了某个渠道」的语义
    payModal.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 'wechat');
    await payModal.find('.n-input').setValue('WX202610200001');
    await flushPromises();
    await payModal.findAllComponents({ name: 'NButton' }).at(-1)!.trigger('click');
    await flushPromises();

    expect(vi.mocked(rsv.payConfirm)).toHaveBeenCalledWith({
      orderId: 'o-1',
      amount: 30,
      channel: 'wechat',
      tradeNo: 'WX202610200001'
    });
  });
});

describe('order-detail 视图 · 边界与失败兜底', () => {
  it('route.query.id 缺失时按空串查（不把 undefined 拼进 URL）', async () => {
    const a = await prime();
    routeState.query = {};

    const wrapper = await mountView();

    expect(a.fetchOrderDetail).toHaveBeenCalledWith('');
    expect(wrapper.find('.rsv-od').exists()).toBe(true);
  });

  it('详情没有 steps 时步骤条收到空数组而不是 undefined', async () => {
    await prime(detailFixture({ steps: undefined }));
    const wrapper = await mountView();

    expect(wrapper.findComponent({ name: 'StepBar' }).props('steps')).toEqual([]);
  });

  it('流水接口失败不阻塞详情渲染（发后不理）', async () => {
    const a = await prime();
    a.fetchOrderPayList.mockRejectedValue(new Error('pays 500'));

    const wrapper = await mountView();

    expect(wrapper.find('.rsv-od').exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'NDataTable' }).exists()).toBe(false);
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('从工作台直达改期但时段接口失败：不产生未捕获 rejection，详情照常渲染', async () => {
    const a = await prime();
    a.fetchSlots.mockRejectedValue(new Error('slots 500'));
    routeState.query = { id: 'o-1', action: 'reschedule' };

    const wrapper = await mountView();

    expect(wrapper.find('.rsv-od').exists()).toBe(true);
    // 面板已开但 loading 已复位，用户能关掉它重试
    expect(wrapper.findAllComponents({ name: 'NModal' })[1].props('show')).toBe(true);
  });
});

describe('order-detail 视图 · 新版横幅/侧栏/加载态', () => {
  it('顶部状态横幅展示优先级与下一步提示，状态色按状态分组', async () => {
    await prime(detailFixture({ prio: 'urgent', status: 'submitted' }));
    const wrapper = await mountView();

    const banner = wrapper.find('.rsv-od__banner');
    expect(banner.exists()).toBe(true);
    expect(banner.classes('tone-warning')).toBe(true);
    expect(banner.text()).toContain('优先级 · 紧急');
    expect(banner.text()).toContain('等待受理，请留意受理结果通知');

    await prime(detailFixture({ prio: 'low', status: 'completed' }));
    const w2 = await mountView();
    expect(w2.find('.rsv-od__banner').classes('tone-success')).toBe(true);
    expect(w2.find('.rsv-od__banner').text()).toContain('优先级 · 低');

    await prime(detailFixture({ status: 'cancelled' }));
    const w3 = await mountView();
    expect(w3.find('.rsv-od__banner').classes('tone-danger')).toBe(true);
    // 缺失 prio 回落 normal
    expect(w3.find('.rsv-od__banner').text()).toContain('优先级 · 普通');
  });

  it('横幅「返回我的预约」跳回我的预约列表', async () => {
    await prime();
    const wrapper = await mountView();
    await wrapper.find('.rsv-od__link').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });

  it('服务表单快照与申请表单快照分别只读渲染，履约信息与基础信息展示兜底', async () => {
    await prime(
      detailFixture({
        applyFormSnapshot: { rules: [{ field: 'phone' }], values: { phone: '138' } },
        serviceFormSnapshot: { rules: [{ field: 'summary' }], values: { summary: '已处理' } },
        fulfill: { actualStartAt: '2026-10-20T09:00:00', actualEndAt: '2026-10-20T10:30:00', remark: '更换滤芯' },
        applicantName: '张三',
        deptName: '研发部',
        providerUserName: '李师傅',
        createTime: '2026-10-19 09:00:00',
        cancelReason: '临时改期'
      })
    );
    const wrapper = await mountView();

    const forms = wrapper.findAllComponents({ name: 'DynamicForm' });
    expect(forms).toHaveLength(2);
    expect(forms.map(f => f.props('formId'))).toEqual(['rsv-snap-o-1', 'rsv-svc-o-1']);
    expect(forms.every(f => f.props('readOnly') === true)).toBe(true);
    expect(wrapper.text()).toContain('履约信息');
    expect(wrapper.text()).toContain('更换滤芯');
    expect(wrapper.text()).toContain('2026-10-20T09:00');
    expect(wrapper.text()).toContain('2026-10-20T10:30');
    expect(wrapper.text()).toContain('基础信息');
    expect(wrapper.text()).toContain('张三');
    expect(wrapper.text()).toContain('研发部');
    expect(wrapper.text()).toContain('李师傅');
    expect(wrapper.text()).toContain('临时改期');
  });

  it('履约信息字段缺失时回落占位符', async () => {
    await prime(detailFixture({ fulfill: {} }));
    const wrapper = await mountView();
    expect(wrapper.text()).toContain('履约信息');
    expect(wrapper.text()).toContain('--');
  });

  it('凭证卡附带类型/码模式/有效期信息，凭证类型未知值回落原值', async () => {
    await prime(
      detailFixture({
        credential: {
          credentialType: 'visitor_pass',
          qrMode: 'dynamic',
          status: 'valid',
          validFrom: '2026-10-20 09:00:00',
          validTo: '2026-10-20 18:00:00'
        }
      })
    );
    const wrapper = await mountView();

    expect(wrapper.find('.rsv-od__cred').text()).toContain('访客通行证');
    expect(wrapper.find('.rsv-od__cred').text()).toContain('动态二维码');
    expect(wrapper.find('.rsv-od__cred').text()).toContain('2026-10-20 09:00 ~ 2026-10-20 18:00');
    // 凭证状态在卡片头部的 chip 上
    expect(wrapper.text()).toContain('valid');

    await prime(detailFixture({ credential: { credentialType: 'custom_kind', qrMode: 'static_inline' } }));
    const w2 = await mountView();
    expect(w2.find('.rsv-od__cred').text()).toContain('custom_kind');
    expect(w2.find('.rsv-od__cred').text()).toContain('静态票码');
  });

  it('详情请求未返回时展示加载骨架', async () => {
    const a = await api();
    let release: (v: unknown) => void = () => {};
    a.fetchOrderDetail.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );
    a.fetchOrderPayList.mockResolvedValue(ok([]) as never);

    const mod = await import('@/views/_business/reservation/order-detail/index.vue');
    const wrapper = mountRsv(mod.default);
    await flushPromises();
    expect(wrapper.find('.rsv-od__sk').exists()).toBe(true);
    expect(wrapper.text()).not.toContain('订单不存在');

    release(ok(detailFixture()));
    await flushPromises();
    expect(wrapper.find('.rsv-od').exists()).toBe(true);
  });

  it('加载失败展示失败空态与重试按钮，重试成功后渲染详情', async () => {
    const a = await prime();
    a.fetchOrderDetail.mockRejectedValueOnce(new Error('500'));

    const wrapper = await mountView();
    expect(errSpy).toHaveBeenCalledWith('[order-detail] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-empty').text()).toContain('订单不存在或加载失败');
    expect(wrapper.find('.rsv-empty').text()).toContain('网络异常');

    a.fetchOrderDetail.mockResolvedValue(ok(detailFixture()) as never);
    await wrapper.find('.rsv-empty .n-button').trigger('click');
    await flushPromises();
    expect(wrapper.find('.rsv-od').exists()).toBe(true);
  });

  it('detail 为 null 时不展示网络错误文案，改为订单不存在提示', async () => {
    await prime(null);
    const wrapper = await mountView();
    expect(wrapper.text()).toContain('订单不存在或加载失败');
    expect(wrapper.text()).not.toContain('网络异常');
  });

  it('无 orderId 且加载失败时给出「前往我的预约」引导', async () => {
    const a = await prime();
    a.fetchOrderDetail.mockRejectedValueOnce(new Error('missing id'));
    routeState.query = {};

    const wrapper = await mountView();
    expect(wrapper.text()).toContain('请选择要查看的订单');
    const btn = wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === '前往我的预约')!;
    await btn.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });

  it('从我的预约带 action=pay 进入时自动展开收款弹层', async () => {
    await prime();
    routeState.query = { id: 'o-1', action: 'pay' };

    const wrapper = await mountView();
    const modal = wrapper.findAllComponents({ name: 'NModal' })[3];
    expect(modal.props('show')).toBe(true);
    expect(modal.props('title')).toBe('确认收款');
  });
});
