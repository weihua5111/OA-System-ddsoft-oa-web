/**
 * book/index.vue —— 预约向导（多步流程）。
 *
 * 覆盖点（按源码分支逐条对齐）：
 *   - onMounted 的 Promise.all：成功 / 缺 rows、缺 data 回落 / reject 吞异常
 *   - route.query 驱动的初始选中（resourceId / slotId），以及「详情页带入」的回落
 *   - visibleSteps 的三种裁剪：interval（含时段）、quota（跳时段）、needPay（追加支付）
 *   - 选资源按钮点击写 resourceId，`type` 三元两侧
 *   - 时段步：fmtSlot / fullSlots 过滤 / 满员候补（成功、业务错误、空数据、缺 aheadCount、reject、重入）
 *   - 确认步：selectedResource / selectedSlot 命中与未命中（'--'、v-if 假）
 *   - 提交：参数形状（resourceId/slotId/formData 的 `|| undefined` / `?? undefined` / `?? {}`）、
 *     成功跳转、reject 进 catch、进行中重入
 *   - 步骤前进/后退守卫：首步 prev 不越界、末步 next 不越界
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localDateStr } from '@/hooks/reservation';
import { fail, mountRsv, ok, resetRouter, routeState, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

/** DynamicForm 的 getFormData 由测试驱动：验证提交时表单值确实被带出 */
const formState = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock('@/views/_business/reservation/components/DynamicForm.vue', () => ({
  default: {
    name: 'DynamicForm',
    props: ['rules', 'formId', 'initialValues', 'readOnly'],
    setup(_p: unknown, ctx: { expose: (o: Record<string, unknown>) => void }) {
      ctx.expose({ getFormData: () => formState.data });
      return () => null;
    }
  }
}));

/** SlotCalendar 已在别处测到 100%，这里只当作「可回传 v-model 的桩」 */
vi.mock('@/views/_business/reservation/components/SlotCalendar.vue', () => ({
  default: {
    name: 'SlotCalendar',
    props: ['modelValue', 'slots', 'slotMode'],
    emits: ['update:modelValue'],
    setup: () => () => null
  }
}));

// 同一 spy 实例跨用例复用，beforeEach 只清记录（重复 spyOn 会残留上一用例的调用）
const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

function runtimeConfig(over: Partial<Api.Reservation.ServiceRuntimeConfig> = {}): Api.Reservation.ServiceRuntimeConfig {
  return {
    serviceId: 'svc',
    bizForm: 'booking',
    portalKey: 'booking',
    needAccept: false,
    needDispatch: false,
    needDoubleConfirm: false,
    needServiceForm: false,
    needStart: false,
    needFinish: false,
    needResultConfirm: false,
    needReview: false,
    needPay: false,
    needApproval: false,
    autoIssueCredential: false,
    checkinMode: 'manual',
    hostCanModify: false,
    allowReschedule: false,
    rescheduleFields: [],
    rescheduleDeadlineMin: 0,
    rescheduleLimit: 0,
    slotMode: 'interval',
    resourceType: 'person',
    qrMode: 'static_inline',
    dynamicRefreshSec: 0,
    featureFlags: {},
    ...over
  };
}

const RESOURCES: Api.Reservation.Resource[] = [
  { id: 'r1', serviceId: 'svc', name: '会议室A', resourceType: 'room', resourceKind: 'room', summary: '大会议室' },
  { id: 'r2', serviceId: 'svc', name: '会议室B', resourceType: 'room', resourceKind: 'room', summary: '小会议室' }
];

// 20261009-audit：原为 4 个位置参数（id/time/end/remain），超 max-params 上限 3。
// 改收对象：time 与 end 恒成对出现，合成一个 times 字段比砍掉任一个更贴合语义，
// 也避免调用处出现「这个位置到底填的什么」的可读性损失。
function mkSlot(id: string, times: { start: string; end: string }, remain: number): Api.Reservation.Slot {
  return {
    id,
    serviceId: 'svc',
    resourceId: 'r1',
    slotTime: times.start,
    endTime: times.end,
    capacity: 5,
    bookedCount: 5 - remain,
    remain
  };
}

const SLOTS: Api.Reservation.Slot[] = [
  mkSlot('s1', { start: '2026-01-01 09:00:00', end: '2026-01-01 09:30:00' }, 4),
  // remain=0 → 进 fullSlots，覆盖候补入口
  mkSlot('s2', { start: '2026-01-01 14:00:00', end: '2026-01-01 14:30:00' }, 0)
];

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    fetchResources: vi.mocked(rsv.fetchResources),
    fetchSlots: vi.mocked(rsv.fetchSlots),
    fetchServiceRuntimeConfig: vi.mocked(rsv.fetchServiceRuntimeConfig),
    joinWaiting: vi.mocked(rsv.joinWaiting),
    submitOrder: vi.mocked(rsv.submitOrder)
  };
}

async function mountPage() {
  const mod = await import('@/views/_business/reservation/book/index.vue');
  return mountRsv(mod.default);
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

function btnByText(wrapper: Wrapper, text: string) {
  return wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === text);
}
function nextBtn(wrapper: Wrapper) {
  return btnByText(wrapper, '→');
}
/** 连续点「下一步」直到末步（末步按钮变成提交） */
async function advanceToLast(wrapper: Wrapper) {
  for (let i = 0; i < 8; i += 1) {
    const b = nextBtn(wrapper);
    if (!b) break;
    await b.trigger('click');
    await flushPromises();
  }
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  // 只清调用记录、保留各用例自己设置的实现；否则 API spy 的调用次数会跨用例累加
  vi.clearAllMocks();
  errSpy.mockClear();
  formState.data = {};
});

/** 步骤条标题取自 NStep 的 title prop（passthrough stub 不渲染 prop 文本） */
function stepTitles(wrapper: Wrapper) {
  return wrapper.findAllComponents({ name: 'NStep' }).map(s => s.props('title'));
}

describe('book 预约向导', () => {
  it('挂载即并行拉资源与当日时段，参数形状正确（分页 params + 本地日期区间）', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-a' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-a' })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES, total: 2, pageNum: 1, pageSize: 50 }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // serviceId 两者都要带；资源走分页、时段走本地时区日期（不能用 UTC）
    expect(a.fetchResources).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, serviceId: 'svc-a' });
    expect(a.fetchSlots).toHaveBeenCalledWith({ serviceId: 'svc-a', dateFrom: localDateStr(), dateTo: localDateStr() });
    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledWith('svc-a');

    // interval 模式步骤条含「选时段」；资源按钮按行渲染
    expect(stepTitles(wrapper)).toEqual(['选资源', '选时段', '填表单', '确认']);
    expect(wrapper.findAll('.rsv-book__pick')).toHaveLength(2);
  });

  it('route.query 未带 serviceId 时以空串兜底，且不发运行时配置请求（仅三步）', async () => {
    const a = await api();
    routeState.query = {}; // 无 serviceId
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchResources).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, serviceId: '' });
    expect(a.fetchSlots).toHaveBeenCalledWith({ serviceId: '', dateFrom: localDateStr(), dateTo: localDateStr() });
    // serviceId 为空 → useServiceRuntime 早退，不发运行时配置请求，config 恒 null
    expect(a.fetchServiceRuntimeConfig).not.toHaveBeenCalled();
    expect(stepTitles(wrapper)).toEqual(['选资源', '填表单', '确认']);
  });

  it('响应缺 rows / 缺 data 时回落为空，时段步无满员则不出现候补区', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-b' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-b', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({}) as never); // data 无 rows
    a.fetchSlots.mockResolvedValue(ok(null) as never); // data 为 null

    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.findAll('.rsv-book__pick')).toHaveLength(0);

    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).props('slots')).toEqual([]);
    // fullSlots 为空 → 候补提示不渲染
    expect(wrapper.text()).not.toContain('所选时段已约满');
  });

  it('加载 reject 时吞掉异常留日志，页面照常渲染空态', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-c' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-c' })) as never);
    a.fetchResources.mockRejectedValue(new Error('net'));
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] load failed:', expect.any(Error));
    expect(wrapper.findAll('.rsv-book__pick')).toHaveLength(0);
  });

  it('选资源点击写入 resourceId，选中项 type=primary、其余 default', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-e' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-e' })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();
    const picks = wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.classes().includes('rsv-book__pick'));
    expect(picks).toHaveLength(2);
    expect(picks[0].props('type')).toBe('default'); // 未选
    await picks[0].trigger('click');
    expect(picks[0].props('type')).toBe('primary'); // 已选
    expect(picks[1].props('type')).toBe('default');
  });

  it('route.query 带 resourceId/slotId 时直达选中，确认步回显资源名与时段', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-d', resourceId: 'r1', slotId: 's1' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-d', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await advanceToLast(wrapper);

    // selectedResource / selectedSlot 均命中
    expect(wrapper.text()).toContain('会议室A');
    expect(wrapper.text()).toContain('2026-01-01 09:00:00');
    expect(wrapper.text()).toContain('2026-01-01 09:30:00');
    expect(btnByText(wrapper, '提交预约')).toBeTruthy();
  });

  it('SlotCalendar 回传 update:modelValue 时 slotId 回写，提交带上所选时段', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-r' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-r', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    a.submitOrder.mockResolvedValue(ok('order-4') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();

    const cal = wrapper.findComponent({ name: 'SlotCalendar' });
    cal.vm.$emit('update:modelValue', 's1');
    await flushPromises();
    expect(cal.props('modelValue')).toBe('s1');

    await advanceToLast(wrapper);
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();
    expect(a.submitOrder).toHaveBeenCalledWith(expect.objectContaining({ slotId: 's1' }));
  });

  it('quota 模式跳过选时段步，needPay=1 追加支付步并给出线下收款提示', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-f' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(
      ok(runtimeConfig({ serviceId: 'svc-f', slotMode: 'quota', needPay: true, applyForm: [{}] })) as never
    );
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // quota 模式无「选时段」，needPay 追加「支付」步
    expect(stepTitles(wrapper)).toEqual(['选资源', '填表单', '确认', '支付']);

    await advanceToLast(wrapper);
    expect(wrapper.findComponent({ name: 'NEmpty' }).props('description')).toContain('本服务需线下收款');
  });

  it('满员时段可加入候补，成功后展示排队位次（resourceId 为空走 undefined）', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-h' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-h', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    a.joinWaiting.mockResolvedValue(ok({ id: 'w1', slotId: 's2', seq: 4, aheadCount: 3 }) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('所选时段已约满，可加入候补排队');
    expect(wrapper.text()).toContain('14:00-14:30'); // fmtSlot 截取 HH:mm
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();

    expect(a.joinWaiting).toHaveBeenCalledWith({ slotId: 's2', resourceId: undefined });
    expect(wrapper.text()).toContain('您前面还有 3 位，名额释放后按序递补');
  });

  it('候补缺 aheadCount 时位次按 0 展示', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-i' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-i', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    a.joinWaiting.mockResolvedValue(ok({ id: 'w1', slotId: 's2', seq: 1 }) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('您前面还有 0 位');
  });

  it('候补返回空数据或业务错误时不展示位次', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-j' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-j', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    // data 为 null → waiting 落 null
    a.joinWaiting.mockResolvedValue(ok(null) as never);
    const wrapper = await mountPage();
    await flushPromises();
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).not.toContain('您前面还有');

    // 业务错误（res.error）→ 同样不写 waiting
    a.joinWaiting.mockResolvedValue(fail('slot closed') as never);
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).not.toContain('您前面还有');
  });

  it('候补接口 reject 进 catch 留日志', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-k' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-k', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    a.joinWaiting.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] join waiting failed:', expect.any(Error));
  });

  it('候补请求进行中重入被 waitingLoading 守卫拦住', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-l' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-l', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    let release: (v: unknown) => void = () => {};
    a.joinWaiting.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage();
    await flushPromises();
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();

    const joinBtn = btnByText(wrapper, '加入候补')!;
    // loading 会让 stub 变 disabled，DOM 点击不触发，从实例派发
    joinBtn.vm.$emit('click');
    await flushPromises();
    joinBtn.vm.$emit('click');
    await flushPromises();
    expect(a.joinWaiting).toHaveBeenCalledTimes(1);
    release(ok({ id: 'w1', slotId: 's2', seq: 1, aheadCount: 0 }));
    await flushPromises();
  });

  it('提交把 serviceId/资源/时段/表单值一并透传，成功后跳我的预约', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-m', resourceId: 'r1', slotId: 's1' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-m', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    a.submitOrder.mockResolvedValue(ok('order-1') as never);
    formState.data = { name: '张三' };

    const wrapper = await mountPage();
    await flushPromises();
    await advanceToLast(wrapper);
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();

    expect(a.submitOrder).toHaveBeenCalledWith({
      serviceId: 'svc-m',
      resourceId: 'r1',
      slotId: 's1',
      formData: { name: '张三' }
    });
    expect(routerPush).toHaveBeenCalledWith('/reservation/my');
  });

  it('未选资源/时段且无 applyForm 时提交：formData 回落 {}、两 id 走 undefined，确认步资源显示 --', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-n' };
    // applyForm 缺省 → DynamicForm 不渲染，formRef 为 null
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-n' })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    a.submitOrder.mockResolvedValue(ok('order-2') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await advanceToLast(wrapper);
    expect(wrapper.text()).toContain('--'); // selectedResource 未命中
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();

    expect(a.submitOrder).toHaveBeenCalledWith({
      serviceId: 'svc-n',
      resourceId: undefined,
      slotId: undefined,
      formData: {}
    });
  });

  it('提交 reject 进 catch 留日志，submitting 复位', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-o' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-o', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    a.submitOrder.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();
    await advanceToLast(wrapper);
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] submit failed:', expect.any(Error));
    expect(routerPush).not.toHaveBeenCalled();
    // finally 复位 submitting：按钮不应还停在 disabled
    expect(btnByText(wrapper, '提交预约')!.props('disabled')).toBe(false);
  });

  it('提交进行中重入被 submitting 守卫拦住', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-p' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-p', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);
    let release: (v: unknown) => void = () => {};
    a.submitOrder.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage();
    await flushPromises();
    await advanceToLast(wrapper);
    const submitBtn = btnByText(wrapper, '提交预约')!;
    submitBtn.vm.$emit('click');
    await flushPromises();
    submitBtn.vm.$emit('click');
    await flushPromises();
    expect(a.submitOrder).toHaveBeenCalledTimes(1);
    release(ok('order-3'));
    await flushPromises();
  });

  it('步骤前进/后退守卫：首步 prev 不越界，末步 next 不越界', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-q' };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: 'svc-q', applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 首步 prev：按钮 disabled，DOM 点击不触发，从实例派发验证守卫不把 current 减到负
    btnByText(wrapper, '←')!.vm.$emit('click');
    await flushPromises();
    expect(wrapper.text()).toContain('会议室A');

    // 前进到时段步再后退回资源步
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    await btnByText(wrapper, '←')!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('会议室A');

    // 末步没有「→」按钮，直接调用 next 验证守卫不越界（等价于 v-if 的同一条件）
    await advanceToLast(wrapper);
    (wrapper.vm as unknown as { next: () => void }).next();
    await flushPromises();
    expect(btnByText(wrapper, '提交预约')).toBeTruthy();
  });
});
