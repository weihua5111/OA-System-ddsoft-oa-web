/**
 * provider/index.vue —— 受约人工作台（任务四栏 + 改期改人 + 接单拒单）。
 *
 * 覆盖点（按源码分支逐条对齐）：
 *   - load：成功 / 缺 rows、total 回落 / reject 吞异常置空
 *   - hostCanModify 按行内 serviceId 逐服务拉取：true/false、无 serviceId 不请求、
 *     同服务去重、重复加载命中已缓存映射不再请求、请求失败默认 false
 *   - tabName 的 nav→action 兜底（nav 命中 / 未命中两条路径）
 *   - 切换 Tab 重置分页并按新 tab 重拉
 *   - 卡片点击进详情；改期/改人带 action 跳转
 *   - 分页上/下页改 pageNum 重拉，首页/末页按钮禁用
 *   - 接单/拒单：守卫（无 taskId、未填原因、进行中）、成功刷新、reject 进 catch、弹窗开合
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, pageOk, resetRouter, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

/**
 * usePortalText 用真实 store 兜底链，但留一个可注入的 t 覆写钩子：
 * tabName 的 nav→action 兜底分支只有在 `t('nav', key)` 原样返回 key 时才走得到，
 * 而内置文案表把四个 provider_* 键都补齐了，正常渲染永远命中 nav（真分支）。
 */
const portalMock = vi.hoisted(() => ({
  override: null as null | ((group: string, key: string) => string)
}));
vi.mock('@/hooks/reservation', async importOriginal => {
  const actual = await importOriginal<typeof import('@/hooks/reservation')>();
  return {
    ...actual,
    usePortalText: () => {
      const real = actual.usePortalText();
      return {
        ...real,
        t: (group: 'nav' | 'action' | 'status', key: string) =>
          portalMock.override ? portalMock.override(group, key) : real.t(group, key)
      };
    }
  };
});

vi.mock('@/views/_business/reservation/components/ScheduleCalendar.vue', () => ({
  default: { name: 'ScheduleCalendar', props: [], setup: () => () => null }
}));
vi.mock('@/views/_business/reservation/components/StatusTag.vue', () => ({
  default: { name: 'StatusTag', props: ['status', 'small'], setup: () => () => null }
}));

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

function order(over: Partial<Api.Reservation.Order> = {}): Api.Reservation.Order {
  return {
    id: 'o1',
    orderNo: 'NO1',
    bizForm: 'booking',
    status: 'assigned',
    serviceName: '保洁服务',
    createTime: '2026-01-01 10:00:00',
    ...over
  };
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    fetchWorkbenchPending: vi.mocked(rsv.fetchWorkbenchPending),
    fetchServiceRuntimeConfig: vi.mocked(rsv.fetchServiceRuntimeConfig),
    handleProviderTask: vi.mocked(rsv.handleProviderTask)
  };
}

async function mountPage() {
  const mod = await import('@/views/_business/reservation/provider/index.vue');
  return mountRsv(mod.default);
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

function btnByText(wrapper: Wrapper, text: string) {
  return wrapper.findAllComponents({ name: 'NButton' }).find(b => b.text() === text);
}
function pagerBtn(wrapper: Wrapper, arrow: '←' | '→') {
  return btnByText(wrapper, arrow);
}

beforeEach(async () => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  portalMock.override = null;
  errSpy.mockClear();
  // 各用例只覆写自己关心的接口，其余给安全默认值，避免实现跨用例泄漏
  const a = await api();
  a.fetchWorkbenchPending.mockResolvedValue(pageOk([], 0) as never);
  a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ hostCanModify: false }) as never);
  a.handleProviderTask.mockResolvedValue(ok(null) as never);
});

describe('provider 受约人工作台', () => {
  it('挂载即按 pending_confirm 拉第一页，四栏文案按门户文案渲染', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', serviceId: 'svc1' })], 1) as never);
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ hostCanModify: false }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // tab 走 @RequestParam，pageNum/pageSize 必须带对，否则后端分页错位
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, tab: 'pending_confirm' });
    expect(wrapper.findAll('.rsv-provider__card')).toHaveLength(1);
    expect(wrapper.findComponent({ name: 'ScheduleCalendar' }).exists()).toBe(true);
    expect(wrapper.findAllComponents({ name: 'NTabPane' }).map(t => t.props('tab'))).toEqual([
      '待我确认',
      '待我服务',
      '服务中',
      '已完成'
    ]);
  });

  it('响应缺 rows/total 时回落空表与 0，并出空态、页码兜底为 1', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(ok({}) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAll('.rsv-provider__card')).toHaveLength(0);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.text()).toContain('1 / 1'); // Math.max(1, ceil(0/10))
  });

  it('拉取 reject 时吞异常、置空列表并留日志', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockRejectedValue(new Error('net'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[provider] load failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('hostCanModify 按行内 serviceId 逐服务判定：仅 true 的卡片出改期/改人', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk(
        [
          order({ id: 'o1', serviceId: 'svc1' }),
          order({ id: 'o2', serviceId: 'svc2' }),
          order({ id: 'o3' }) // 无 serviceId：不请求 runtime
        ],
        3
      ) as never
    );
    a.fetchServiceRuntimeConfig.mockImplementation(((sid: string) =>
      Promise.resolve(ok({ hostCanModify: sid === 'svc1' }))) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledTimes(2);
    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledWith('svc1');
    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledWith('svc2');
    const cards = wrapper.findAll('.rsv-provider__card');
    expect(cards[0].text()).toContain('改期'); // svc1 hostCanModify=true
    expect(cards[1].text()).not.toContain('改期'); // svc2=false
    expect(cards[2].text()).not.toContain('改期'); // 无 serviceId
  });

  it('运行时配置缺失或请求失败时默认不显示改期/改人（canModify 回落 false）', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(
      pageOk(
        [
          order({ id: 'o1', serviceId: 'svc1' }),
          order({ id: 'o2', serviceId: 'svc2' }),
          order({ id: 'o3', serviceId: 'svc3' })
        ],
        3
      ) as never
    );
    a.fetchServiceRuntimeConfig.mockImplementation(((sid: string) => {
      if (sid === 'svc1') return Promise.resolve(ok(null)); // data 为 null
      if (sid === 'svc2') return Promise.resolve(ok({})); // hostCanModify 缺省
      return Promise.reject(new Error('500'));
    }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[provider] fetch runtime config failed:', expect.any(Error));
    expect(wrapper.text()).not.toContain('改期');
  });

  it('同一服务的多行只拉一次 runtime；再次加载命中已缓存映射不再请求', async () => {
    const a = await api();
    // 每次返回新的 rows 数组引用，才能让 watch 的 getter 真正再次触发
    a.fetchWorkbenchPending.mockImplementation((() =>
      Promise.resolve(
        pageOk([order({ id: 'o1', serviceId: 'svc1' }), order({ id: 'o2', serviceId: 'svc1' })], 2)
      )) as never);
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ hostCanModify: true }) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledTimes(1); // 同一服务多行去重

    // 切 tab 触发重新加载（同一批 serviceId）→ 命中 `!== undefined` 早退
    wrapper.findComponent({ name: 'NTabs' }).vm.$emit('update:value', 'serving');
    await flushPromises();
    expect(a.fetchServiceRuntimeConfig).toHaveBeenCalledTimes(1);
  });

  it('切换 Tab 重置到第一页并按新 tab 重拉', async () => {
    const a = await api();
    const wrapper = await mountPage();
    await flushPromises();
    a.fetchWorkbenchPending.mockClear();

    wrapper.findComponent({ name: 'NTabs' }).vm.$emit('update:value', 'serving');
    await flushPromises();
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, tab: 'serving' });

    await wrapper.find('.n-tabs__switch').trigger('click');
    await flushPromises();
    expect(a.fetchWorkbenchPending).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10, tab: '__next__' });
  });

  it('点击卡片跳订单详情', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1' })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await wrapper.find('.rsv-provider__card').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=o1');

    routerPush.mockClear();
    await wrapper.find('.rsv-provider__detail').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=o1');
  });

  it('四栏 KPI 并发统计各 tab 数量，并展示在统计卡', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockImplementation(((params: { tab: string }) => {
      const totals: Record<string, number> = { pending_confirm: 3, pending_service: 5, serving: 2, finished: 8 };
      return Promise.resolve(pageOk([], totals[params.tab] ?? 0));
    }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 1, tab: 'pending_service' });
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 1, pageSize: 1, tab: 'finished' });
    const kpis = wrapper.findAll('.rsv-provider__kpi');
    expect(kpis).toHaveLength(4);
    expect(kpis[0].find('.rsv-stat__value').text()).toBe('3');
    expect(kpis[1].find('.rsv-stat__value').text()).toBe('5');
    expect(kpis[2].find('.rsv-stat__value').text()).toBe('2');
    expect(kpis[3].find('.rsv-stat__value').text()).toBe('8');
  });

  it('改期/改人分别带 action=reschedule/transfer 跳详情（不冒泡到卡片）', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', serviceId: 'svc1' })], 1) as never);
    a.fetchServiceRuntimeConfig.mockResolvedValue(ok({ hostCanModify: true }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await btnByText(wrapper, '改期')!.trigger('click');
    expect(routerPush).toHaveBeenCalledWith({
      path: '/reservation/order-detail',
      query: { id: 'o1', action: 'reschedule' }
    });
    await btnByText(wrapper, '转派')!.trigger('click');
    expect(routerPush).toHaveBeenLastCalledWith({
      path: '/reservation/order-detail',
      query: { id: 'o1', action: 'transfer' }
    });
  });

  it('分页：下/上一页改 pageNum 重拉，首页上一页禁用', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1' })], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(pagerBtn(wrapper, '←')!.props('disabled')).toBe(true); // pageNum=1
    expect(pagerBtn(wrapper, '→')!.props('disabled')).toBe(false); // 3 页

    a.fetchWorkbenchPending.mockClear();
    await pagerBtn(wrapper, '→')!.trigger('click');
    await flushPromises();
    expect(a.fetchWorkbenchPending).toHaveBeenCalledWith({ pageNum: 2, pageSize: 10, tab: 'pending_confirm' });

    await pagerBtn(wrapper, '←')!.trigger('click');
    await flushPromises();
    expect(a.fetchWorkbenchPending).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10, tab: 'pending_confirm' });
  });

  it('待确认 Tab 且行带 taskId 时出接单/拒单，接单成功刷新列表', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();
    a.fetchWorkbenchPending.mockClear();

    await btnByText(wrapper, '接单')!.trigger('click');
    await flushPromises();
    // taskId 走 params，action 必填
    expect(a.handleProviderTask).toHaveBeenCalledWith({ taskId: 't1', action: 'accept' });
    expect(a.fetchWorkbenchPending).toHaveBeenCalledTimes(1); // 接单后刷新
  });

  it('非待确认 Tab 即使行带 taskId 也不出接单/拒单', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();
    wrapper.findComponent({ name: 'NTabs' }).vm.$emit('update:value', 'serving');
    await flushPromises();

    expect(btnByText(wrapper, '接单')).toBeUndefined();
  });

  it('接单接口 reject 进 catch 留日志，handling 复位', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);
    a.handleProviderTask.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();
    await btnByText(wrapper, '接单')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[provider] accept failed:', expect.any(Error));
    expect(btnByText(wrapper, '接单')!.props('loading')).toBe(false);
  });

  it('接单进行中重入被 handling 守卫拦住', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);
    let release: (v: unknown) => void = () => {};
    a.handleProviderTask.mockImplementation(
      (() =>
        new Promise(r => {
          release = r;
        })) as never
    );

    const wrapper = await mountPage();
    await flushPromises();
    const acceptBtn = btnByText(wrapper, '接单')!;
    // loading 让 stub 变 disabled，DOM 点击不触发，从实例派发
    acceptBtn.vm.$emit('click');
    await flushPromises();
    acceptBtn.vm.$emit('click');
    await flushPromises();
    expect(a.handleProviderTask).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('行无 taskId 时接单/拒单守卫直接返回（按钮本就不渲染）', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1' })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();
    const vm = wrapper.vm as unknown as {
      acceptTask: (o: Api.Reservation.Order) => Promise<void>;
      openReject: (o: Api.Reservation.Order) => void;
    };
    await vm.acceptTask(order({ id: 'o1' }));
    vm.openReject(order({ id: 'o1' }));

    expect(a.handleProviderTask).not.toHaveBeenCalled();
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);
  });

  it('拒单：打开弹窗、未填原因确认禁用，填后提交 reject 成功关窗刷新', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();
    a.fetchWorkbenchPending.mockClear();

    await btnByText(wrapper, '受约人拒单')!.trigger('click');
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(true);
    expect(btnByText(wrapper, '确认')!.props('disabled')).toBe(true); // 后端 reject 强校验 opinion

    await wrapper.find('.n-input').setValue('时间冲突');
    expect(btnByText(wrapper, '确认')!.props('disabled')).toBe(false);

    await btnByText(wrapper, '确认')!.trigger('click');
    await flushPromises();
    expect(a.handleProviderTask).toHaveBeenCalledWith({ taskId: 't1', action: 'reject', opinion: '时间冲突' });
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);
    expect(a.fetchWorkbenchPending).toHaveBeenCalledTimes(1);
  });

  it('拒单提交守卫：无 taskId / 未填原因 均不发请求', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();
    const vm = wrapper.vm as unknown as { confirmReject: () => Promise<void> };

    await vm.confirmReject(); // 未打开弹窗，rejectTaskId 为空
    await btnByText(wrapper, '受约人拒单')!.trigger('click');
    btnByText(wrapper, '确认')!.vm.$emit('click'); // 原因仍为空
    await flushPromises();
    expect(a.handleProviderTask).not.toHaveBeenCalled();
  });

  it('拒单接口 reject 进 catch 留日志', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);
    a.handleProviderTask.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();
    await btnByText(wrapper, '受约人拒单')!.trigger('click');
    await wrapper.find('.n-input').setValue('冲突');
    await btnByText(wrapper, '确认')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[provider] reject failed:', expect.any(Error));
  });

  it('拒单进行中重入被 handling 守卫拦住', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);
    let release: (v: unknown) => void = () => {};
    a.handleProviderTask.mockImplementation(
      (() =>
        new Promise(r => {
          release = r;
        })) as never
    );

    const wrapper = await mountPage();
    await flushPromises();
    await btnByText(wrapper, '受约人拒单')!.trigger('click');
    await wrapper.find('.n-input').setValue('冲突');
    const confirmBtn = btnByText(wrapper, '确认')!;
    confirmBtn.vm.$emit('click');
    await flushPromises();
    confirmBtn.vm.$emit('click');
    await flushPromises();
    expect(a.handleProviderTask).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('拒单弹窗可经遮罩回调或关闭按钮关闭', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([order({ id: 'o1', taskId: 't1' })], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await btnByText(wrapper, '受约人拒单')!.trigger('click');
    await wrapper.find('.n-modal__close').trigger('click');
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);

    await btnByText(wrapper, '受约人拒单')!.trigger('click');
    await btnByText(wrapper, '×')!.trigger('click');
    expect(wrapper.findComponent({ name: 'NModal' }).props('show')).toBe(false);
  });

  it('nav 文案缺失时 Tab 退回 action 文案', async () => {
    const a = await api();
    a.fetchWorkbenchPending.mockResolvedValue(pageOk([], 0) as never);
    // nav 组一律返回原 key（模拟门户未配置 provider_* 页签名），action 组返回可辨识值
    portalMock.override = (group, key) => (group === 'nav' ? key : `act:${key}`);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAllComponents({ name: 'NTabPane' }).map(t => t.props('tab'))).toEqual([
      'act:confirm',
      'act:service',
      'act:serving',
      'act:finished'
    ]);
  });
});
