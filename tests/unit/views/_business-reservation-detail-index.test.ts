/**
 * detail/index.vue —— 服务详情页。
 *
 * 覆盖点：
 *   - 挂载并行拉详情/资源/时段；三个接口的参数形状（serviceId 走查询、日期用本地时区）
 *   - detail?.description 的 v-if 两侧
 *   - resources 的 `r.data?.rows ?? []` 与 slots 的 `s.data ?? []` 空值回落
 *   - 资源点击切换选中态（`resourceId === r.id`）
 *   - 时段日历的渲染门：config 未就绪 / slotMode==='quota' / 正常三种
 *   - goBook 的 URL 拼装：只带 serviceId、以及带 slotId+resourceId 两条路径
 *   - 任一接口 reject 时整批进 catch 留日志
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localDateStr } from '@/hooks/reservation';
import { fail, mountRsv, ok, pageOk, resetRouter, routeState, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const SLOT = {
  id: 'sl-1',
  slotTime: '2026-10-09 09:00:00',
  endTime: '2026-10-09 09:30:00',
  remain: 3,
  resourceName: '诊室A'
};

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/detail/index.vue');
  return mountRsv(mod.default);
}

/** 每个用例重置全部接口 spy：默认「详情空、资源空、时段空、运行时未就绪」 */
async function api() {
  const rsv = await import('@/service/api/reservation');
  const detail = vi.mocked(rsv.fetchServiceDetail);
  const resources = vi.mocked(rsv.fetchResources);
  const slots = vi.mocked(rsv.fetchSlots);
  const runtime = vi.mocked(rsv.fetchServiceRuntimeConfig);
  detail.mockReset().mockResolvedValue(ok(null) as never);
  resources.mockReset().mockResolvedValue(pageOk([]) as never);
  slots.mockReset().mockResolvedValue(ok([]) as never);
  runtime.mockReset().mockResolvedValue(ok(null) as never);
  return { detail, resources, slots, runtime };
}

describe('detail 服务详情页', () => {
  it('挂载并行拉详情/资源/时段：参数形状正确，资源可点选', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-1' };
    a.detail.mockResolvedValue(ok({ id: 'svc-1', name: '会议室预约', description: '支持全天候预约' }) as never);
    a.resources.mockResolvedValue(
      pageOk([
        { id: 'r1', name: '资源A', summary: 'sa' },
        { id: 'r2', name: '资源B', summary: 'sb' }
      ]) as never
    );
    a.slots.mockResolvedValue(ok([SLOT]) as never);
    a.runtime.mockResolvedValue(ok({ slotMode: 'interval' }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.detail).toHaveBeenCalledWith('svc-1');
    expect(a.resources).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50, serviceId: 'svc-1' });
    // 日期必须是本地时区，不能用 UTC
    expect(a.slots).toHaveBeenCalledWith({ serviceId: 'svc-1', dateFrom: localDateStr(), dateTo: localDateStr() });

    expect(wrapper.find('.rsv-detail__head h1').text()).toBe('会议室预约');
    expect(wrapper.find('.rsv-detail__head p').text()).toBe('支持全天候预约');
    expect(wrapper.findAll('.rsv-detail__resource')).toHaveLength(2);
    // 初始没有选中资源
    expect(wrapper.find('.rsv-detail__resource--active').exists()).toBe(false);

    // 点第二个资源 → 只有它带选中态
    await wrapper.findAll('.rsv-detail__resource')[1].trigger('click');
    const active = wrapper.findAll('.rsv-detail__resource--active');
    expect(active).toHaveLength(1);
    expect(active[0].text()).toContain('资源B');
    // 非 quota 且配置就绪 → 渲染时段日历
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(true);
  });

  it('详情无描述时不渲染说明段；资源/时段空 data 回落空数组', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-2' };
    a.detail.mockResolvedValue(ok({ name: '简易服务' }) as never);
    a.resources.mockResolvedValue(fail('500') as never);
    a.slots.mockResolvedValue(ok(null) as never);
    a.runtime.mockResolvedValue(ok({ slotMode: 'interval' }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.find('.rsv-detail__head h1').text()).toBe('简易服务');
    expect(wrapper.find('.rsv-detail__head p').exists()).toBe(false);
    expect(wrapper.findAll('.rsv-detail__resource')).toHaveLength(0);
    // 时段卡仍在（配置就绪），只是没有可点的格子
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(true);
    expect(wrapper.findAll('.rsv-slotcal__cell')).toHaveLength(0);
  });

  it('slotMode 为 quota 时隐藏时段日历（名额池不需要选具体时刻）', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-quota' };
    a.runtime.mockResolvedValue(ok({ slotMode: 'quota' }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
  });

  it('运行时配置未就绪（无 serviceId）时不渲染时段日历', async () => {
    const a = await api();
    const wrapper = await mountPage();
    await flushPromises();

    // serviceId 为空，hook 早退，不发运行时配置请求
    expect(a.runtime).not.toHaveBeenCalled();
    expect(wrapper.findComponent({ name: 'SlotCalendar' }).exists()).toBe(false);
  });

  it('goBook：未选时段/资源时只带 serviceId 跳转', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-book' };

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-detail__head .n-button').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/book?serviceId=svc-book');
  });

  it('goBook：选了时段与资源后 URL 带上 slotId 与 resourceId', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-book2' };
    a.resources.mockResolvedValue(pageOk([{ id: 'r1', name: '资源A', summary: 's' }]) as never);
    a.slots.mockResolvedValue(ok([SLOT]) as never);
    a.runtime.mockResolvedValue(ok({ slotMode: 'interval' }) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-detail__resource').trigger('click');
    await wrapper.find('.rsv-slotcal__cell').trigger('click');

    await wrapper.find('.rsv-detail__head .n-button').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/book?serviceId=svc-book2&slotId=sl-1&resourceId=r1');
  });

  it('任一接口 reject 时整批失败进 catch：留日志且详情不渲染', async () => {
    const a = await api();
    routeState.query = { serviceId: 'svc-err' };
    a.detail.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[detail] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-detail__head h1').text()).toBe('');
    expect(wrapper.findAll('.rsv-detail__resource')).toHaveLength(0);
  });
});
