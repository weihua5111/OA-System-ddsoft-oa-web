/**
 * book/index.vue —— 预约向导（多步流程）。
 *
 * 覆盖点：
 *   - 挂载并行拉资源与当日时段（分页 params + 本地日期区间）；无 serviceId 时拉服务选择器
 *   - runtime 驱动的步骤裁剪：interval（含时段）/ quota（跳时段）/ needPay（追加支付）
 *   - 资源步：富资源卡渲染、点选选中态；空资源提示
 *   - 时段步：日期切换 fetchSlots(dateFrom/dateTo)、加载中重入、失败回落空
 *   - 满员候补：成功/缺 aheadCount/空数据/业务错误/reject/进行中重入
 *   - 表单步：有 applyForm 渲染 DynamicForm 并快照，无表单提示；确认步资源/时段命中与未命中
 *   - 提交：参数形状、业务 error 提示与错误条、reject 日志与复位、进行中重入
 *   - 成功结果态：订单号 + 查看订单 / 返回广场 / 继续预约
 *   - 步骤前进/后退守卫
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, localDateStr } from '@/hooks/reservation';
import {
  fail,
  messageStub,
  mountRsv,
  ok,
  resetNotifiers,
  resetRouter,
  routeState,
  routerPush
} from './reservation-harness';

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

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const TODAY = localDateStr();
const TOMORROW = localDateStr(addDays(new Date(), 1));
let svcSeq = 0;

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
  {
    id: 'r1',
    serviceId: 'svc',
    name: '会议室A',
    resourceType: 'asset',
    resourceKind: 'room',
    summary: '大会议室',
    tagNames: ['12 人']
  },
  { id: 'r2', serviceId: 'svc', name: '会议室B', resourceType: 'asset', resourceKind: 'room', summary: '小会议室' }
];

interface SlotSpec {
  times: { start: string; end: string };
  remain: number;
  day?: string;
}

function mkSlot(id: string, spec: SlotSpec): Api.Reservation.Slot {
  const day = spec.day ?? TODAY;
  return {
    id,
    serviceId: 'svc',
    resourceId: 'r1',
    slotTime: `${day} ${spec.times.start}:00`,
    endTime: `${day} ${spec.times.end}:00`,
    capacity: 5,
    bookedCount: 5 - spec.remain,
    remain: spec.remain
  };
}

const SLOTS: Api.Reservation.Slot[] = [
  mkSlot('s1', { times: { start: '09:00', end: '09:30' }, remain: 4 }),
  // remain=0 → 进满员列表，覆盖候补入口
  mkSlot('s2', { times: { start: '14:00', end: '14:30' }, remain: 0 })
];

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

async function api() {
  const rsv = await import('@/service/api/reservation');
  const fetchServiceCatalog = vi.mocked(rsv.fetchServiceCatalog);
  const fetchResources = vi.mocked(rsv.fetchResources);
  const fetchSlots = vi.mocked(rsv.fetchSlots);
  const fetchServiceRuntimeConfig = vi.mocked(rsv.fetchServiceRuntimeConfig);
  const joinWaiting = vi.mocked(rsv.joinWaiting);
  const submitOrder = vi.mocked(rsv.submitOrder);
  fetchServiceCatalog.mockReset().mockResolvedValue(ok({ rows: [], total: 0, pageNum: 1, pageSize: 100 }) as never);
  fetchResources.mockReset().mockResolvedValue(ok({ rows: [], total: 0, pageNum: 1, pageSize: 50 }) as never);
  fetchSlots.mockReset().mockResolvedValue(ok([]) as never);
  fetchServiceRuntimeConfig.mockReset().mockResolvedValue(ok(null) as never);
  joinWaiting.mockReset().mockResolvedValue(ok(null) as never);
  submitOrder.mockReset().mockResolvedValue(ok('order-default') as never);
  return { fetchServiceCatalog, fetchResources, fetchSlots, fetchServiceRuntimeConfig, joinWaiting, submitOrder };
}

async function mountPage() {
  const mod = await import('@/views/_business/reservation/book/index.vue');
  return mountRsv(mod.default);
}

/** 构造一个带唯一 serviceId 的满配置场景，避免 useServiceRuntime 模块缓存串用例 */
async function mountScenario(
  over: {
    config?: Partial<Api.Reservation.ServiceRuntimeConfig> | null;
    resources?: Api.Reservation.Resource[];
    slots?: Api.Reservation.Slot[] | null;
    query?: Record<string, string>;
  } = {}
) {
  const a = await api();
  svcSeq += 1;
  const svcId = `svc-b-${svcSeq}`;
  routeState.query = { serviceId: svcId, ...(over.query ?? {}) };
  a.fetchServiceRuntimeConfig.mockResolvedValue(
    ok(over.config === null ? null : runtimeConfig({ serviceId: svcId, ...(over.config ?? {}) })) as never
  );
  a.fetchResources.mockResolvedValue(
    ok({ rows: over.resources ?? RESOURCES, total: 2, pageNum: 1, pageSize: 50 }) as never
  );
  a.fetchSlots.mockResolvedValue(ok(over.slots === undefined ? SLOTS : over.slots) as never);
  const wrapper = await mountPage();
  await flushPromises();
  return { a, wrapper, svcId };
}

function btnByText(wrapper: Wrapper, text: string) {
  return wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === text);
}
function nextBtn(wrapper: Wrapper) {
  return btnByText(wrapper, '→');
}
function stepLabels(wrapper: Wrapper) {
  return wrapper.findAll('.step__label').map(n => n.text());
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
  vi.clearAllMocks();
  errSpy.mockClear();
  resetNotifiers();
  (window as unknown as { $message?: unknown }).$message = messageStub;
  formState.data = {};
});

describe('book 预约向导', () => {
  it('挂载即并行拉资源与当日时段，参数形状正确并渲染步骤条与资源卡', async () => {
    const { a, wrapper, svcId } = await mountScenario();

    expect(a.fetchResources).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, serviceId: svcId });
    expect(a.fetchSlots).toHaveBeenCalledWith({ serviceId: svcId, dateFrom: TODAY, dateTo: TODAY });
    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledWith(svcId);

    // interval 模式步骤条含「选时段」；首步高亮
    expect(stepLabels(wrapper)).toEqual(['选资源', '选时段', '填表单', '确认']);
    expect(wrapper.findAll('.step')[0].classes()).toContain('is-active');

    const picks = wrapper.findAll('.rsv-book__pick');
    expect(picks).toHaveLength(2);
    expect(picks[0].text()).toContain('会议室A');
    expect(picks[0].text()).toContain('场地');
    expect(picks[0].text()).toContain('12 人');
    expect(picks[0].classes()).not.toContain('is-active');

    await picks[0].trigger('click');
    expect(wrapper.findAll('.rsv-book__pick')[0].classes()).toContain('is-active');
    expect(wrapper.findAll('.rsv-book__pick')[1].classes()).not.toContain('is-active');
  });

  it('未带 serviceId 时：拉服务选择器并美化展示，选定后带 query 重进；不发运行时配置且仅三步', async () => {
    const a = await api();
    svcSeq += 1;
    routeState.query = {};
    a.fetchServiceCatalog.mockResolvedValue(
      ok({ rows: [{ id: 'svc-9', name: '会议室预约' }], total: 1, pageNum: 1, pageSize: 100 }) as never
    );
    a.fetchResources.mockResolvedValue(ok({ rows: RESOURCES }) as never);
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchServiceCatalog).toHaveBeenCalledWith({ pageNum: 1, pageSize: 100 });
    expect(a.fetchResources).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, serviceId: '' });
    expect(a.fetchSlots).toHaveBeenCalledWith({ serviceId: '', dateFrom: TODAY, dateTo: TODAY });
    expect(a.fetchServiceRuntimeConfig).not.toHaveBeenCalled();
    expect(stepLabels(wrapper)).toEqual(['选资源', '填表单', '确认']);
    expect(wrapper.find('select.n-select').exists()).toBe(true);

    await wrapper.find('select.n-select').setValue('svc-9');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/book', query: { serviceId: 'svc-9' } });
  });

  it('无 serviceId 时服务目录加载失败：留日志且页面不白屏', async () => {
    const a = await api();
    routeState.query = {};
    a.fetchServiceCatalog.mockRejectedValue(new Error('net'));
    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] load service options failed:', expect.any(Error));
    expect(wrapper.find('select.n-select').exists()).toBe(true);
  });

  it('响应缺 rows / 缺 data 时回落为空，时段步展示空态且无满员不出现候补区', async () => {
    const a = await api();
    svcSeq += 1;
    const svcId = `svc-b-${svcSeq}`;
    routeState.query = { serviceId: svcId };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: svcId, applyForm: [{}] })) as never);
    a.fetchResources.mockResolvedValue(ok({}) as never);
    a.fetchSlots.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.findAll('.rsv-book__pick')).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无可选资源');

    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).props('slots')).toEqual([]);
    expect(wrapper.text()).toContain('当日暂无可约时段');
    // 满员为空 → 候补提示不渲染
    expect(wrapper.text()).not.toContain('所选时段已约满');
  });

  it('加载 reject 时吞掉异常留日志，页面照常渲染空态', async () => {
    const a = await api();
    svcSeq += 1;
    const svcId = `svc-b-${svcSeq}`;
    routeState.query = { serviceId: svcId };
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok(runtimeConfig({ serviceId: svcId })) as never);
    a.fetchResources.mockRejectedValue(new Error('net'));
    a.fetchSlots.mockResolvedValue(ok(SLOTS) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] load failed:', expect.any(Error));
    expect(wrapper.findAll('.rsv-book__pick')).toHaveLength(0);
  });

  it('route.query 带 resourceId/slotId 时直达选中，确认步回显资源名/时段/表单快照', async () => {
    formState.data = { name: '张三' };
    const { wrapper } = await mountScenario({ config: { applyForm: [{}] }, query: { resourceId: 'r1', slotId: 's1' } });
    await advanceToLast(wrapper);

    expect(wrapper.text()).toContain('会议室A');
    expect(wrapper.text()).toContain(`${TODAY} 09:00:00 ~ ${TODAY} 09:30:00`);
    expect(wrapper.text()).toContain('name：张三');
    expect(btnByText(wrapper, '提交预约')).toBeTruthy();
  });

  it('SlotCalendar 回传 update:modelValue 时 slotId 回写，提交带上所选时段', async () => {
    const { a, wrapper, svcId } = await mountScenario({ config: { applyForm: [{}] } });
    a.submitOrder.mockResolvedValue(ok('order-4') as never);

    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    const cal = wrapper.findComponent({ name: 'SlotCalendar' });
    cal.vm.$emit('update:modelValue', 's1');
    await flushPromises();
    expect(cal.props('modelValue')).toBe('s1');

    await advanceToLast(wrapper);
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();
    expect(a.submitOrder).toHaveBeenCalledWith(expect.objectContaining({ serviceId: svcId, slotId: 's1' }));
  });

  it('quota 模式跳过选时段步，needPay=1 追加支付步并给出线下收款提示', async () => {
    const { wrapper } = await mountScenario({
      config: { slotMode: 'quota', needPay: true, applyForm: [{}] }
    });

    expect(stepLabels(wrapper)).toEqual(['选资源', '填表单', '确认', '支付']);
    await advanceToLast(wrapper);
    expect(wrapper.findComponent({ name: 'NEmpty' }).props('description')).toContain('本服务需线下收款');
  });

  it('选时段步展示满员时段，加入候补成功展示排队位次（resourceId 为空走 undefined）', async () => {
    const { a, wrapper } = await mountScenario({ config: { applyForm: [{}] } });
    a.joinWaiting.mockResolvedValue(ok({ id: 'w1', slotId: 's2', seq: 4, aheadCount: 3 }) as never);

    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('所选时段已约满，可加入候补排队');
    expect(wrapper.text()).toContain('14:00-14:30');
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();

    expect(a.joinWaiting).toHaveBeenCalledWith({ slotId: 's2', resourceId: undefined });
    expect(wrapper.text()).toContain('您前面还有 3 位，名额释放后按序递补');
  });

  it('候补缺 aheadCount 时位次按 0 展示；空数据或业务错误不展示位次且错误给提示', async () => {
    const { a, wrapper } = await mountScenario({ config: { applyForm: [{}] } });
    a.joinWaiting.mockResolvedValue(ok({ id: 'w1', slotId: 's2', seq: 1 }) as never);

    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('您前面还有 0 位');

    // 业务错误 → 不写 waiting，并提示错误消息
    a.joinWaiting.mockResolvedValue(fail('slot closed') as never);
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenCalledWith('slot closed');
    expect(wrapper.text()).not.toContain('您前面还有');
  });

  it('候补接口 reject 进 catch 留日志', async () => {
    const { a, wrapper } = await mountScenario({ config: { applyForm: [{}] } });
    a.joinWaiting.mockRejectedValue(new Error('500'));

    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    await btnByText(wrapper, '加入候补')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] join waiting failed:', expect.any(Error));
  });

  it('候补请求进行中重入被 waitingLoading 守卫拦住', async () => {
    const { a, wrapper } = await mountScenario({ config: { applyForm: [{}] } });
    let release: (v: unknown) => void = () => {};
    a.joinWaiting.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();

    const joinBtn = btnByText(wrapper, '加入候补')!;
    joinBtn.vm.$emit('click');
    await flushPromises();
    joinBtn.vm.$emit('click');
    await flushPromises();
    expect(a.joinWaiting).toHaveBeenCalledTimes(1);
    release(ok({ id: 'w1', slotId: 's2', seq: 1, aheadCount: 0 }));
    await flushPromises();
  });

  it('日期切换按 dateFrom/dateTo 重新拉时段，清空已选时段；加载中忽略重复点击', async () => {
    const { a, wrapper, svcId } = await mountScenario({ query: { slotId: 's1' } });
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();

    let release: (v: unknown) => void = () => {};
    a.fetchSlots.mockImplementationOnce(
      () =>
        new Promise(r => {
          release = r;
        })
    );
    const dates = wrapper.findAll('.slot-date');
    expect(dates).toHaveLength(7);
    expect(dates[0].classes()).toContain('active');
    await dates[1].trigger('click');
    await flushPromises();

    expect(a.fetchSlots).toHaveBeenCalledWith({ serviceId: svcId, dateFrom: TOMORROW, dateTo: TOMORROW });
    expect(wrapper.text()).toContain('正在加载当日时段');
    // 加载中再点其他日期被 slotsLoading 守卫拦住
    await wrapper.findAll('.slot-date')[2].trigger('click');
    await flushPromises();
    expect(a.fetchSlots).toHaveBeenCalledTimes(2);

    const nextSlots = [mkSlot('s3', { times: { start: '10:00', end: '10:30' }, remain: 2, day: TOMORROW })];
    release(ok(nextSlots));
    await flushPromises();
    const cal = wrapper.findComponent({ name: 'SlotCalendar' });
    expect(cal.props('slots')).toHaveLength(1);
    expect(cal.props('slots')[0].id).toBe('s3');
    // 切日期清掉旧选中
    expect(cal.props('modelValue')).toBeNull();
    expect(wrapper.findAll('.slot-date')[1].classes()).toContain('active');
  });

  it('日期切换时段加载失败：留日志并回落空列表', async () => {
    const { a, wrapper } = await mountScenario();
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();

    a.fetchSlots.mockRejectedValueOnce(new Error('500'));
    await wrapper.findAll('.slot-date')[1].trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] load slots failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).props('slots')).toEqual([]);
    expect(wrapper.text()).toContain('当日暂无可约时段');
  });

  it('有 applyForm 时表单步渲染 DynamicForm，无表单时展示提示', async () => {
    const { wrapper: withForm } = await mountScenario({ config: { applyForm: [{ field: 'x' }] } });
    await nextBtn(withForm)!.trigger('click');
    await flushPromises();
    await nextBtn(withForm)!.trigger('click');
    await flushPromises();
    expect(withForm.findComponent({ name: 'DynamicForm' }).exists()).toBe(true);
    expect(withForm.findComponent({ name: 'DynamicForm' }).props('rules')).toEqual([{ field: 'x' }]);

    const { wrapper: noForm } = await mountScenario();
    await nextBtn(noForm)!.trigger('click');
    await flushPromises();
    await nextBtn(noForm)!.trigger('click');
    await flushPromises();
    expect(noForm.findComponent({ name: 'DynamicForm' }).exists()).toBe(false);
    expect(noForm.text()).toContain('本服务无需填写申请表单');
  });

  it('提交把 serviceId/资源/时段/表单值一并透传，成功进入结果态并可查看订单/返回广场/继续预约', async () => {
    formState.data = { name: '张三' };
    const { a, wrapper, svcId } = await mountScenario({
      config: { applyForm: [{}] },
      query: { resourceId: 'r1', slotId: 's1' }
    });
    a.submitOrder.mockResolvedValue(ok('order-1') as never);

    await advanceToLast(wrapper);
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();

    expect(a.submitOrder).toHaveBeenCalledWith({
      serviceId: svcId,
      resourceId: 'r1',
      slotId: 's1',
      formData: { name: '张三' }
    });
    // 不自动跳转，展示成功结果态
    expect(routerPush).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('预约提交成功');
    expect(wrapper.find('.result__no').text()).toContain('order-1');

    await btnByText(wrapper, '查看订单')!.vm.$emit('click');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/order-detail', query: { id: 'order-1' } });

    await btnByText(wrapper, '返回广场')!.vm.$emit('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation');

    await btnByText(wrapper, '继续预约')!.vm.$emit('click');
    await flushPromises();
    expect(wrapper.find('.result__no').exists()).toBe(false);
    expect(stepLabels(wrapper)[0]).toBe('选资源');
    expect(wrapper.findAll('.rsv-book__pick').length).toBeGreaterThan(0);
  });

  it('提交业务错误（res.error）明确提示并留在确认步', async () => {
    const { a, wrapper } = await mountScenario({ config: { applyForm: [{}] } });
    a.submitOrder.mockResolvedValue(fail('所选时段已约满') as never);

    await advanceToLast(wrapper);
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();

    expect(messageStub.error).toHaveBeenCalledWith('所选时段已约满');
    expect(wrapper.find('.summary-error').text()).toContain('所选时段已约满');
    expect(wrapper.text()).not.toContain('预约提交成功');
    expect(btnByText(wrapper, '提交预约')!.props('disabled')).toBe(false);
  });

  it('未选资源/时段且无 applyForm 时提交：formData 回落 {}、两 id 走 undefined，确认步显示 --', async () => {
    const { a, wrapper, svcId } = await mountScenario();
    a.submitOrder.mockResolvedValue(ok('order-2') as never);

    await advanceToLast(wrapper);
    expect(wrapper.find('.summary-card').text()).toContain('--');
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();

    expect(a.submitOrder).toHaveBeenCalledWith({
      serviceId: svcId,
      resourceId: undefined,
      slotId: undefined,
      formData: {}
    });
  });

  it('提交 reject 进 catch 留日志并提示，submitting 复位可再次提交', async () => {
    const { a, wrapper } = await mountScenario({ config: { applyForm: [{}] } });
    a.submitOrder.mockRejectedValue(new Error('500'));

    await advanceToLast(wrapper);
    btnByText(wrapper, '提交预约')!.vm.$emit('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[book] submit failed:', expect.any(Error));
    expect(messageStub.error).toHaveBeenCalledWith('500');
    expect(wrapper.find('.summary-error').text()).toContain('500');
    expect(routerPush).not.toHaveBeenCalled();
    expect(btnByText(wrapper, '提交预约')!.props('disabled')).toBe(false);
  });

  it('提交进行中重入被 submitting 守卫拦住，完成后展示结果态', async () => {
    const { a, wrapper } = await mountScenario({ config: { applyForm: [{}] } });
    let release: (v: unknown) => void = () => {};
    a.submitOrder.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    await advanceToLast(wrapper);
    const submitBtn = btnByText(wrapper, '提交预约')!;
    submitBtn.vm.$emit('click');
    await flushPromises();
    submitBtn.vm.$emit('click');
    await flushPromises();
    expect(a.submitOrder).toHaveBeenCalledTimes(1);
    release(ok('order-3'));
    await flushPromises();
    expect(wrapper.text()).toContain('预约提交成功');
    expect(wrapper.find('.result__no').text()).toContain('order-3');
  });

  it('步骤前进/后退守卫：首步 prev 不越界，末步 next 不越界', async () => {
    const { wrapper } = await mountScenario({ config: { applyForm: [{}] } });

    // 首步 prev：按钮 disabled，从实例派发验证守卫不把 current 减到负
    btnByText(wrapper, '←')!.vm.$emit('click');
    await flushPromises();
    expect(wrapper.text()).toContain('会议室A');

    // 前进到时段步再后退回资源步
    await nextBtn(wrapper)!.trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.step')[1].classes()).toContain('is-active');
    await btnByText(wrapper, '←')!.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('会议室A');
    expect(wrapper.findAll('.step')[0].classes()).toContain('is-active');

    // 末步没有「→」按钮，直接调用 next 验证守卫不越界
    await advanceToLast(wrapper);
    (wrapper.vm as unknown as { next: () => void }).next();
    await flushPromises();
    expect(btnByText(wrapper, '提交预约')).toBeTruthy();
  });
});
