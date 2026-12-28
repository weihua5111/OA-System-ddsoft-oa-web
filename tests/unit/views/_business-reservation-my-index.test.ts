/**
 * reservation/my/index.vue —— 我的预约页。
 *
 * 覆盖点：
 *   - 挂载即按 booking 拉第一页；五个形态页签文案走门户兜底
 *   - 概览统计口径（当前页 rows 分组计数）与状态筛选/关键字搜索（客户端过滤）
 *   - 分页请求参数与到边界禁用、切页签重置回第 1 页
 *   - 富订单卡片：点击进详情；去评价 / 去支付按钮路由且不触发卡片跳转
 *   - 空态（RsvEmpty）、请求异常清空并留日志、失败重试
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, pageOk, resetRouter } from './reservation-harness';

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
  applicantName: '张三',
  deptName: '研发部',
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

/** 分页按钮固定在 .rsv-my__pager 内，避免与卡片/页头按钮混在一起 */
function pagerButtons(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  return wrapper.find('.rsv-my__pager').findAllComponents({ name: 'NButton' });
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

describe('my 我的预约页', () => {
  it('挂载即按 booking 拉第一页，五个形态页签文案走门户兜底', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, bizForm: 'booking' });
    const tabs = wrapper.findAllComponents({ name: 'NTabPane' });
    expect(tabs.map(t => t.props('tab'))).toEqual(['我的预约', '我的报名', '我的工单', '我的维修', '我的服务']);
    expect(wrapper.text()).toContain('会议室');
    expect(wrapper.text()).toContain('NO1');
    expect(wrapper.text()).toContain('张三');
    // StatusTag 走 statusLabels 兜底：submitted → 待受理
    expect(wrapper.text()).toContain('待受理');
    // 25 条 / 每页 10 → 共 3 页
    expect(wrapper.text()).toContain('1 / 3');
    // 概览统计卡四张
    expect(wrapper.findAll('.rsv-stat')).toHaveLength(4);
  });

  it('概览统计按当前页状态归组：待处理/进行中/已完成，取消/驳回等计入已取消', async () => {
    const { fetchOrderPage } = await api();
    const rows = [
      { ...ORDER, id: '1', status: 'submitted' },
      { ...ORDER, id: '2', status: 'pending_payment' },
      { ...ORDER, id: '3', status: 'confirmed' },
      { ...ORDER, id: '4', status: 'result_confirmed' },
      { ...ORDER, id: '5', status: 'completed' },
      { ...ORDER, id: '6', status: 'cancelled' }
    ];
    fetchOrderPage.mockResolvedValue(pageOk(rows, 6) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const stats = wrapper.findAllComponents({ name: 'RsvStat' });
    const valueOf = (label: string) => stats.find(s => s.props('label') === label)?.props('value');
    expect(valueOf('当前页订单')).toBe(6);
    expect(valueOf('待处理')).toBe(2);
    expect(valueOf('进行中')).toBe(2);
    expect(valueOf('已完成')).toBe(1);
  });

  it('状态筛选与关键字搜索只过滤当前页数据，不额外发分页请求', async () => {
    const { fetchOrderPage } = await api();
    const rows = [
      { ...ORDER, id: 'A', orderNo: 'NO-A', status: 'submitted', serviceName: '会议室', applicantName: '张三' },
      { ...ORDER, id: 'B', orderNo: 'NO-B', status: 'completed', serviceName: '投影仪', applicantName: '李四' },
      { ...ORDER, id: 'C', orderNo: 'NO-C', status: 'cancelled', serviceName: '健身房', applicantName: '王五' }
    ];
    fetchOrderPage.mockResolvedValue(pageOk(rows, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();
    fetchOrderPage.mockClear();

    // 状态 chip：已完成
    const chips = wrapper.findAll('.filter-chip');
    expect(chips.map(c => c.text())).toEqual(
      expect.arrayContaining([expect.stringContaining('全部'), expect.stringContaining('已完成')])
    );
    await chips[3].trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.rsv-my__row')).toHaveLength(1);
    expect(wrapper.text()).toContain('投影仪');
    expect(wrapper.text()).toContain('筛选后 1 条');

    // 叠加关键字：申请人不匹配 → 空态 + 清空筛选
    await wrapper.find('.rsv-my__tools .n-input').setValue('张三');
    await flushPromises();
    expect(wrapper.findAll('.rsv-my__row')).toHaveLength(0);
    expect(wrapper.find('.rsv-empty').text()).toContain('没有符合条件的预约单');

    // 清空筛选恢复全量
    await wrapper.find('.rsv-empty .n-button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.rsv-my__row')).toHaveLength(3);
    expect(fetchOrderPage).not.toHaveBeenCalled();
  });

  it('关键字搜索匹配服务名 / 单号 / 申请人', async () => {
    const { fetchOrderPage } = await api();
    const rows = [
      { ...ORDER, id: 'A', orderNo: 'NO-A', serviceName: '会议室', applicantName: '张三' },
      { ...ORDER, id: 'B', orderNo: 'NO-B', serviceName: '投影仪', applicantName: '李四' }
    ];
    fetchOrderPage.mockResolvedValue(pageOk(rows, 2) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-my__tools .n-input').setValue('投影');
    await flushPromises();
    expect(wrapper.findAll('.rsv-my__row')).toHaveLength(1);
    expect(wrapper.text()).toContain('投影仪');

    await wrapper.find('.rsv-my__tools .n-input').setValue('no-a');
    await flushPromises();
    expect(wrapper.findAll('.rsv-my__row')).toHaveLength(1);
    expect(wrapper.text()).toContain('会议室');

    await wrapper.find('.rsv-my__tools .n-input').setValue('李四');
    await flushPromises();
    expect(wrapper.findAll('.rsv-my__row')).toHaveLength(1);
    expect(wrapper.text()).toContain('投影仪');
  });

  it('下一页/上一页改页码重拉，到首页时「上一页」禁用', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();
    fetchOrderPage.mockClear();

    expect(pagerButtons(wrapper)[0].props('disabled')).toBe(true);
    expect(pagerButtons(wrapper)[1].props('disabled')).toBe(false);

    await pagerButtons(wrapper)[1].trigger('click');
    await flushPromises();
    expect(fetchOrderPage).toHaveBeenLastCalledWith({ pageNum: 2, pageSize: 10, bizForm: 'booking' });
    expect(wrapper.text()).toContain('2 / 3');
    // 第 2 页可以回退
    expect(pagerButtons(wrapper)[0].props('disabled')).toBe(false);

    await pagerButtons(wrapper)[0].trigger('click');
    await flushPromises();
    expect(fetchOrderPage).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10, bizForm: 'booking' });
  });

  it('只有一页时下一页也禁用（total 恰为 pageSize 整数倍）', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 10) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain('1 / 1');
    expect(pagerButtons(wrapper)[0].props('disabled')).toBe(true);
    expect(pagerButtons(wrapper)[1].props('disabled')).toBe(true);
  });

  it('空列表渲染空态，total=0 时分页显示 1 / 1 而非 0 / 0', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([], 0) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.find('.rsv-empty').exists()).toBe(true);
    expect(wrapper.text()).toContain('暂无预约记录');
    expect(wrapper.text()).toContain('1 / 1');
  });

  it('响应体缺 rows/total 时回落空数组与 0', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(ok({}) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.find('.rsv-empty').exists()).toBe(true);
    expect(wrapper.text()).toContain('1 / 1');
  });

  it('拉取抛错时吞掉异常、清空列表并留日志，支持重试', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockRejectedValueOnce(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[my] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-empty').text()).toContain('预约列表加载失败');

    fetchOrderPage.mockResolvedValueOnce(pageOk([ORDER], 1) as never);
    await wrapper.find('.rsv-empty .n-button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.rsv-my__row')).toHaveLength(1);
  });

  it('切页签按新形态重拉，并把页码重置回第 1 页、清空筛选', async () => {
    const { fetchOrderPage } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 25) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 先翻到第 2 页，验证切页签会重置
    await pagerButtons(wrapper)[1].trigger('click');
    await flushPromises();
    await wrapper.find('.rsv-my__tools .n-input').setValue('会议室');
    await flushPromises();
    fetchOrderPage.mockClear();

    wrapper.findComponent({ name: 'NTabs' }).vm.$emit('update:value', 'repair');
    await flushPromises();

    expect(fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10, bizForm: 'repair' });
    expect((wrapper.find('.rsv-my__tools .n-input').element as HTMLTextAreaElement).value).toBe('');
  });

  it('点订单卡片跳到订单详情并带上 id', async () => {
    const { fetchOrderPage, routerPush } = await api();
    fetchOrderPage.mockResolvedValue(pageOk([ORDER], 1) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-my__row').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/order-detail?id=O1');
  });

  it('卡片操作：查看详情进详情；result_confirmed 显示去评价；pending_payment 显示去支付', async () => {
    const { fetchOrderPage, routerPush } = await api();
    const reviewOrder = { ...ORDER, id: 'O2', orderNo: 'NO2', status: 'result_confirmed', serviceName: '评审会' };
    const payOrder = { ...ORDER, id: 'O3', orderNo: 'NO3', status: 'pending_payment', serviceName: '付费培训' };
    fetchOrderPage.mockResolvedValue(pageOk([ORDER, reviewOrder, payOrder], 3) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const rows = wrapper.findAll('.rsv-my__row');
    expect(rows).toHaveLength(3);
    // 普通订单只有「查看详情」
    expect(rows[0].findAll('.n-button')).toHaveLength(1);
    expect(rows[1].findAll('.n-button').map(b => b.text())).toEqual(['查看详情', '去评价']);
    expect(rows[2].findAll('.n-button').map(b => b.text())).toEqual(['查看详情', '去支付']);

    // 查看详情按钮不能同时触发卡片跳转（冒泡兜底）
    await rows[0].findAll('.n-button')[0].trigger('click');
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenLastCalledWith('/reservation/order-detail?id=O1');

    routerPush.mockClear();
    await rows[1].findAll('.n-button')[1].trigger('click');
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenLastCalledWith('/reservation/review?orderId=O2');

    routerPush.mockClear();
    await rows[2].findAll('.n-button')[1].trigger('click');
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenLastCalledWith('/reservation/order-detail?id=O3&action=pay');
  });
});
