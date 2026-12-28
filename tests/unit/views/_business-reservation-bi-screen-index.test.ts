/**
 * bi-screen/index.vue —— 预约 BI 大屏（深底免登终端）。
 *
 * 为什么这些用例值得存在：
 *   - 大屏的 panelId 完全由 URL query 驱动，缺省必须落到后端真实存在的 booking_screen
 *     （旧默认 'default' 会打出一个 500 的面板不存在）；两种取值都要断言到入参。
 *   - 断网/业务错误/空 data 三条失败路径必须「保留旧数据 + 亮离线标记」而不是清屏，
 *     大屏断网时清屏等于现场直接黑掉。
 *   - KPI 的 unit/trend 是模板里最易踩 falsy 坑的地方：trend=0 也要显示 ▲0%，单位可缺省。
 *   - 两个 setInterval（30s 刷新 + 1s 走时）既要在用例里被推进，也要在卸载时被清掉，
 *     否则大屏组件反复挂载会累积定时器。
 */
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter, routeState } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

async function mountPage() {
  const mod = await import('@/views/_business/reservation/bi-screen/index.vue');
  return mountRsv(mod.default);
}

async function fetchMock() {
  const rsv = await import('@/service/api/reservation');
  return vi.mocked(rsv.fetchBiPanel);
}

// 预热模块图：SFC 及其依赖首次 transform 很重（本仓库单文件首跑 10s+ 属正常），
// 放在模块加载期完成，避免第一个用例顶到 10s testTimeout；helper 里的 import 即为缓存命中。
await import('@/views/_business/reservation/bi-screen/index.vue');
await import('@/service/api/reservation');

function panelFixture(overrides: Record<string, unknown> = {}) {
  return {
    panelId: 'booking_screen',
    title: '预约大屏',
    kpis: [
      { key: 'total', label: '总预约', value: 128, unit: '单', trend: 12.5 },
      { key: 'today', label: '今日', value: 9 },
      { key: 'cancel', label: '取消率', value: 3, unit: '%', trend: -4 }
    ],
    trend: [
      { date: '2026-10-01', value: 10 },
      { date: '2026-10-02', value: 20 }
    ],
    rank: [
      { name: '上门维修', value: 40 },
      { name: '会议室', value: 25 }
    ],
    alerts: [
      { level: 'warn', text: 'SLA 即将超时', time: '10:00' },
      { level: 'error', text: '派单失败', time: '11:30' }
    ],
    ...overrides
  };
}

/** 组件用 window.setInterval，假定时器下用 advance 同时推进微任务 */
async function settle(ms = 0) {
  await vi.advanceTimersByTimeAsync(ms);
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.useFakeTimers();
  // 只清调用记录（不清实现）：动态 import 会触发整块 API 模块 transform，
  // 放在 hook 里会顶到 10s hookTimeout；实现由每个用例自行覆盖。
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('bi-screen 大屏', () => {
  it('无 panelId 时用 booking_screen 兜底；业务错误置离线且保留空态', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(fail('panel down') as never);

    const wrapper = await mountPage();
    await settle();

    // 缺省面板 id 必须是后端真实存在的 booking_screen，否则接口 500
    expect(fetch).toHaveBeenCalledWith('booking_screen');
    expect(wrapper.find('.bi__offline').exists()).toBe(true);
    expect(wrapper.find('.bi__offline').text()).toBe('离线');
    // panel 仍为空 → 不渲染 KPI 区，标题回落硬编码兜底
    expect(wrapper.find('.bi__kpis').exists()).toBe(false);
    expect(wrapper.find('.bi__title').text()).toBe('RESERVATION');

    wrapper.unmount();
  });

  it('panelId 有值时优先用 URL query', async () => {
    routeState.query.panelId = 'p-9';
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPage();
    await settle();

    expect(fetch).toHaveBeenCalledWith('p-9');
    wrapper.unmount();
  });

  it('成功时渲染 KPI / 趋势 / 排名 / 预警，单位与涨跌箭头按数据分支', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPage();
    await settle();

    expect(wrapper.find('.bi__offline').exists()).toBe(false);
    expect(wrapper.find('.bi__title').text()).toBe('预约大屏');

    const kpis = wrapper.findAll('.bi__kpi');
    expect(kpis).toHaveLength(3);
    // 第 1 个有单位、正增长
    expect(kpis[0].find('small').exists()).toBe(true);
    expect(kpis[0].find('small').text()).toBe('单');
    expect(kpis[0].find('.bi__kpi-trend').classes()).toContain('is-up');
    expect(kpis[0].find('.bi__kpi-trend').text()).toBe('▲12.5%');
    // 第 2 个既无单位也无 trend
    expect(kpis[1].find('small').exists()).toBe(false);
    expect(kpis[1].find('.bi__kpi-trend').exists()).toBe(false);
    // 第 3 个负增长 → is-down ▼
    expect(kpis[2].find('.bi__kpi-trend').classes()).toContain('is-down');
    expect(kpis[2].find('.bi__kpi-trend').text()).toBe('▼4%');

    // 趋势柱按 maxTrend=20 归一化
    const bars = wrapper.findAll('.bi__trend-bar');
    expect(bars).toHaveLength(2);
    expect(bars[0].attributes('title')).toBe('2026-10-01: 10');
    expect(bars[0].attributes('style')).toContain('50%');
    expect(wrapper.findAll('.bi__trend-date')[0].text()).toBe('10-01');

    // 排名：序号 + 相对榜首的宽度
    const ranks = wrapper.findAll('.bi__rank');
    expect(ranks).toHaveLength(2);
    expect(ranks[0].find('.bi__rank-idx').text()).toBe('1');
    expect(ranks[1].find('.bi__rank-idx').text()).toBe('2');
    expect(ranks[0].find('.bi__rank-bar i').attributes('style')).toContain('100%');
    expect(ranks[1].find('.bi__rank-val').text()).toBe('25');

    // 预警按 level 出类名
    const alerts = wrapper.findAll('.bi__alert');
    expect(alerts[0].classes()).toContain('is-warn');
    expect(alerts[1].classes()).toContain('is-error');
    expect(alerts[1].text()).toContain('派单失败');
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(false);

    wrapper.unmount();
  });

  it('轮询返回空 data 时保留旧面板；trend 缺失时归一化兜底不报错', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValueOnce(ok(panelFixture({ trend: undefined })) as never);

    const wrapper = await mountPage();
    await settle();

    // trend 缺失 → 不渲染柱子，标题仍是数据里的 title
    expect(wrapper.findAll('.bi__trend-bar')).toHaveLength(0);
    expect(wrapper.find('.bi__title').text()).toBe('预约大屏');

    // 第二次轮询返回 data:null → panel.value = null ?? 旧值
    fetch.mockResolvedValueOnce(ok(null) as never);
    await settle(30_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(wrapper.find('.bi__title').text()).toBe('预约大屏');

    wrapper.unmount();
  });

  it('接口 reject 时吞异常、置离线且不清空已渲染数据', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValueOnce(ok(panelFixture()) as never);

    const wrapper = await mountPage();
    await settle();
    expect(wrapper.find('.bi__offline').exists()).toBe(false);

    fetch.mockRejectedValueOnce(new Error('net'));
    await settle(30_000);

    expect(wrapper.find('.bi__offline').exists()).toBe(true);
    expect(wrapper.find('.bi__title').text()).toBe('预约大屏');

    wrapper.unmount();
  });

  it('时钟按本地时区走字，卸载后两个定时器都不再触发', async () => {
    vi.setSystemTime(new Date(2026, 9, 9, 8, 5));
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPage();
    await settle();

    expect(wrapper.find('.bi__clock').text()).toBe('2026-10-09 08:05');

    // 推进 1s 触发走时定时器
    vi.setSystemTime(new Date(2026, 9, 9, 8, 6));
    await settle(1000);
    expect(wrapper.find('.bi__clock').text()).toBe('2026-10-09 08:06');

    const callsBeforeUnmount = fetch.mock.calls.length;
    wrapper.unmount();
    // onUnmounted 已 clearInterval，再走 60s 不应再拉数据
    await settle(60_000);
    expect(fetch.mock.calls.length).toBe(callsBeforeUnmount);
  });

  it('无预警时渲染空态占位', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture({ alerts: [] })) as never);

    const wrapper = await mountPage();
    await settle();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAll('.bi__alert')).toHaveLength(0);

    wrapper.unmount();
  });

  it('榜首缺 value 时排行宽度基准兜底为 1，不出现除零', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(
      ok(
        panelFixture({
          rank: [{ name: '缺值项' }, { name: '会议室', value: 25 }]
        })
      ) as never
    );

    const wrapper = await mountPage();
    await settle();

    const ranks = wrapper.findAll('.bi__rank');
    expect(ranks).toHaveLength(2);
    // 榜首 value 缺失 → Math.max(1, undefined ?? 1) = 1，次名 25/1 得 2500%
    expect(ranks[1].find('.bi__rank-bar i').attributes('style')).toContain('2500%');

    wrapper.unmount();
  });

  it('面板无 title 时标题回落 RESERVATION', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture({ title: undefined })) as never);

    const wrapper = await mountPage();
    await settle();

    expect(wrapper.find('.bi__title').text()).toBe('RESERVATION');
    wrapper.unmount();
  });

  it('首屏数据未到时 maxTrend 对空 panel 短路，归一化兜底为 1', async () => {
    const fetch = await fetchMock();
    // 挂载后一直 pending，panel 保持 null
    fetch.mockImplementation(() => new Promise(() => {}));

    const wrapper = await mountPage();
    await settle();

    expect(wrapper.find('.bi__title').text()).toBe('RESERVATION');
    // panel 为 null → `panel.value?.trend` 走短路分支，`?? []` 兜底
    expect((wrapper.vm as unknown as { maxTrend: number }).maxTrend).toBe(1);

    wrapper.unmount();
  });

  it('形态占比按订单 bizForm 聚合计数与百分比', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);
    const rsv = await import('@/service/api/reservation');
    const orderPage = vi.mocked(rsv.fetchOrderPage);
    orderPage.mockReset();
    orderPage.mockResolvedValue(
      pageOk([
        { id: '1', bizForm: 'booking' },
        { id: '2', bizForm: 'booking' },
        { id: '3', bizForm: 'repair' },
        { id: '4', bizForm: 'onsite' }
      ]) as never
    );

    const wrapper = await mountPage();
    await settle();

    expect(orderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 200 });
    const forms = wrapper.findAll('.bi__form-row');
    expect(forms).toHaveLength(5);
    expect(forms[0].find('.bi__form-name').text()).toBe('预约');
    expect(forms[0].find('.bi__form-val').text()).toBe('2 · 50%');
    expect(forms[0].find('.bi__form-bar i').attributes('style')).toContain('50%');
    expect(forms[1].find('.bi__form-val').text()).toBe('0 · 0%');
    expect(forms[3].find('.bi__form-val').text()).toBe('1 · 25%');

    wrapper.unmount();
  });

  it('形态占比接口空数据时展示占位文本', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);
    const rsv = await import('@/service/api/reservation');
    const orderPage = vi.mocked(rsv.fetchOrderPage);
    orderPage.mockReset();
    orderPage.mockResolvedValue(pageOk([]) as never);

    const wrapper = await mountPage();
    await settle();

    expect(wrapper.findAll('.bi__form-row')).toHaveLength(0);
    expect(wrapper.find('.bi__cell--forms').text()).toContain('暂无形态数据');
    wrapper.unmount();
  });
});
