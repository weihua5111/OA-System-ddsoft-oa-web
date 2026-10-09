/**
 * reservation/my/index.vue —— 我的单据页。
 *
 * 为什么值得单测：
 *   页签是按 bizForm 动态生成的，页签名走门户文案兜底（门户未配时不能显示成
 *   `my_booking` 这种内部键）；列表点击要带 id 跳详情；分页只有上一页/下一页，
 *   边界禁用条件算错就会出现「第 0 页」这种非法请求。
 *
 * 覆盖点：
 *   - 挂载即按 booking 拉第一页；五个形态页签文案
 *   - res.data 缺 rows/total 的回落、reject 进 catch 清空
 *   - 下一页/上一页改页码重拉、到首页/末页时按钮禁用
 *   - 切页签重置到第 1 页
 *   - 点卡片跳订单详情
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter, routeState } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const ORDER: Api.Reservation.Order = {
  id: 'O1',
  orderNo: 'NO1',
  bizForm: 'booking',
  status: 'submitted',
  serviceName: '会议室',
  slotTime: '2026-10-10 09:00',
  createTime: '2026-10-09 08:00'
};

async function mountPage() {
  const mod = await import('@/views/_business/reservation/my/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const { routerPush } = await import('./reservation-harness');
  return { fetchOrderPage: vi.mocked(rsv.fetchOrderPage), routerPush };
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  errSpy.mockClear();
});

// 预热：把首次 SFC transform 成本挪出用例，否则首个用例会撞 10s testTimeout
beforeAll(async () => {
  await import('@/views/_business/reservation/my/index.vue');
}, 60_000);

describe('my 我的单据页', () => {
  it('挂载即按 booking 拉第一页，五个形态页签文案走门户兜底', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, bizForm: 'booking' });
    const tabs = wrapper.findAllComponents({ name: 'NTabPane' });
    expect(tabs.map(t => t.props('tab'))).toEqual(['我的预约', '我的报名', '我的工单', '我的维修', '我的服务']);
    expect(wrapper.text()).toContain('会议室');
    // StatusTag 走 statusLabels 兜底：submitted → 待受理
    expect(wrapper.text()).toContain('待受理');
    // 25 条 / 每页 10 → 共 3 页
    expect(wrapper.text()).toContain('1 / 3');
  });

  it('下一页/上一页改页码重拉，到首页时「上一页」禁用', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();
    fetchOrderPage.mockClear();

    expect(wrapper.findAllComponents({ name: 'NButton' })[0].props('disabled')).toBe(true);
    expect(wrapper.findAllComponents({ name: 'NButton' })[1].props('disabled')).toBe(false);

    await wrapper.findAllComponents({ name: 'NButton' })[1].trigger('click');
    await flushPromises();
    expect(fetchOrderPage).toHaveBeenLastCalledWith({ pageNum: 2, pageSize: 10, bizForm: 'booking' });
    expect(wrapper.text()).toContain('2 / 3');
    // 第 2 页可以回退
    expect(wrapper.findAllComponents({ name: 'NButton' })[0].props('disabled')).toBe(false);

    await wrapper.findAllComponents({ name: 'NButton' })[0].trigger('click');
    await flushPromises();
    expect(fetchOrderPage).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10, bizForm: 'booking' });
  });

  it('只有一页时下一页也禁用（total 恰为 pageSize 整数倍）', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 10) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain('1 / 1');
    expect(wrapper.findAllComponents({ name: 'NButton' })[0].props('disabled')).toBe(true);
    expect(wrapper.findAllComponents({ name: 'NButton' })[1].props('disabled')).toBe(true);
  });

  it('空列表渲染空态，total=0 时分页显示 1 / 1 而非 0 / 0', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.text()).toContain('1 / 1');
  });

  it('响应体缺 rows/total 时回落空数组与 0', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(ok({}) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.text()).toContain('1 / 1');
  });

  it('拉取抛错时吞掉异常、清空列表并留日志', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[my] load failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('切页签按新形态重拉，并把页码重置回第 1 页', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 先翻到第 2 页，验证切页签会重置
    await wrapper.findAllComponents({ name: 'NButton' })[1].trigger('click');
    await flushPromises();
    fetchOrderPage.mockClear();

    wrapper.findComponent({ name: 'NTabs' }).vm.$emit('update:value', 'repair');
    await flushPromises();

    expect(fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, bizForm: 'repair' });
  });

  it('点订单卡片跳到订单详情并带上 id', async () => {
    const { fetchOrderPage, routerPush } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-my__row').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=O1');
  });
});
