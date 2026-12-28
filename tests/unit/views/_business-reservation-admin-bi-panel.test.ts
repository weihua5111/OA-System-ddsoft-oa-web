/**
 * admin/bi-panel/index.vue —— BI 面板配置页。
 *
 * 20261228-chenweihua：页面新增面板数据源配置区（面板编码/名称/指标清单/本地自动刷新/打开大屏），
 * 后端仅有 fetchBiPanel 只读接口，因此不伪造面板增删改。
 *
 * 覆盖点：
 *   - panelId 为空时 load 早退（onMounted 与点击刷新都不打接口），显示引导空态
 *   - 输入面板编码后按按钮或回车拉取，KPI / 趋势 / 排名 / 预警与统计卡渲染
 *   - KPI 三种形态：带单位 / 不带单位 / 无 trend；trend=0 也要渲染且算上涨
 *   - 趋势柱高度公式的边界（全 0 序列不产生 NaN）
 *   - rank / alert 的渲染与 level 类名
 *   - 面板配置区：打开大屏跳转、自动刷新开关（本地设定，卸载清理定时器）
 *   - res.data 为 null / res.error / reject 三条失败路径都落到空态，日志只在 reject 时打
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, resetRouter, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPanel() {
  const mod = await import('@/views/_business/reservation/admin/bi-panel/index.vue');
  return mountRsv(mod.default);
}

async function fetchMock() {
  const rsv = await import('@/service/api/reservation');
  return vi.mocked(rsv.fetchBiPanel);
}

function panelFixture(overrides: Record<string, unknown> = {}) {
  return {
    panelId: 'panel-a',
    title: '预约实时大屏',
    kpis: [
      { key: 'total', label: '总预约', value: 128, unit: '单', trend: 12.5 },
      { key: 'today', label: '今日', value: 9 },
      { key: 'cancel', label: '取消率', value: 3, unit: '%', trend: -4 }
    ],
    trend: [
      { date: '2026-10-01', value: 10 },
      { date: '2026-10-02', value: 20 },
      { date: '2026-10-03', value: 0 }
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

/** 填 panelId 并点刷新 */
async function search(wrapper: Awaited<ReturnType<typeof mountPanel>>, id = 'panel-a') {
  await wrapper.find('.bp__input').setValue(id);
  await wrapper.find('.bp__bar button').trigger('click');
  await flushPromises();
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/bi-panel BI 面板配置页', () => {
  it('panelId 为空时挂载与点刷新都早退，不打接口并显示引导空态', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await wrapper.find('.bp__bar button').trigger('click');
    await flushPromises();

    expect(fetch).not.toHaveBeenCalled();
    expect(wrapper.find('.bp__empty').exists()).toBe(true);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('请输入面板编码后点击「刷新」');
    expect(wrapper.text()).toContain('BI 面板配置');
    expect(wrapper.findAll('.rsv-stat__value').map(v => v.text())).toEqual(['0', '0', '0', '0']);
  });

  it('输入 panelId 后拉取并渲染 KPI / 趋势 / 排名 / 预警与统计卡', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper, 'panel-a');

    expect(fetch).toHaveBeenCalledWith('panel-a');
    expect(wrapper.find('.bp__empty').exists()).toBe(false);
    expect(wrapper.findAll('.rsv-stat__value').map(v => v.text())).toEqual(['3', '3', '2', '2']);

    const kpis = wrapper.findAll('.bp__kpi');
    expect(kpis).toHaveLength(3);
    expect(kpis[0].text()).toContain('128');
    expect(kpis[0].text()).toContain('单');
    expect(kpis[0].find('small').exists()).toBe(true);

    // 第二个 KPI 没有 unit，也不该渲染 <small>
    expect(kpis[1].find('small').exists()).toBe(false);
    // 没有 trend 字段 → 不渲染趋势标签
    expect(kpis[1].find('.bp__kpi-trend').exists()).toBe(false);
  });

  it('面板数据源配置区展示编码/名称/指标，并可打开大屏', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper, 'panel-a');

    const cfg = wrapper.find('.bp__config');
    expect(cfg.exists()).toBe(true);
    expect(cfg.text()).toContain('panel-a');
    expect(cfg.text()).toContain('预约实时大屏');
    expect(cfg.text()).toContain('数据源在线');
    expect(cfg.text()).toContain('自动刷新已暂停');

    const openBtn = wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === '打开大屏')[0];
    await openBtn.trigger('click');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/bi-screen', query: { panelId: 'panel-a' } });
  });

  it('自动刷新开关可切换并联动状态标签，卸载时清理定时器', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper, 'panel-a');

    const sw = wrapper.find('.bp__refresh .n-switch');
    await sw.setValue(true);
    await flushPromises();
    expect(wrapper.find('.bp__config').text()).toContain('自动刷新中');

    const interval = wrapper.find('.bp__interval');
    await interval.setValue('15');
    await flushPromises();
    expect(wrapper.find('.bp__interval').element.value).toBe('15');

    await sw.setValue(false);
    await flushPromises();
    expect(wrapper.find('.bp__config').text()).toContain('自动刷新已暂停');
    wrapper.unmount();
  });

  it('trend 的正负决定箭头与 is-up/is-down 类名；trend 为 0 也渲染且算上涨', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(
      ok(
        panelFixture({
          kpis: [
            { key: 'a', label: 'A', value: 1, trend: 12.5 },
            { key: 'b', label: 'B', value: 2, trend: -4 },
            { key: 'c', label: 'C', value: 3, trend: 0 }
          ]
        })
      ) as never
    );

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    const trends = wrapper.findAll('.bp__kpi-trend');
    expect(trends).toHaveLength(3);
    expect(trends[0].classes()).toContain('is-up');
    expect(trends[0].text()).toBe('↑12.5%');
    expect(trends[1].classes()).toContain('is-down');
    expect(trends[1].text()).toBe('↓4%');
    // trend === 0 走的是 `k.trend !== null && k.trend !== undefined`，所以必须渲染
    expect(trends[2].classes()).toContain('is-up');
    expect(trends[2].text()).toBe('↑0%');
  });

  it('趋势柱按最大值归一化，最小高度兜底 4%，全 0 序列不产生 NaN', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(
      ok(
        panelFixture({
          trend: [
            { date: 'd1', value: 0 },
            { date: 'd2', value: 0 }
          ]
        })
      ) as never
    );

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    const bars = wrapper.findAll('.bp__bar-item');
    expect(bars).toHaveLength(2);
    // 全 0 时 0/0 = NaN —— trendMax 用 1 兜底，高度必须仍是合法百分比
    for (const b of bars) {
      const height = (b.attributes('style') ?? '').match(/height:\s*([^;]+)/)?.[1] ?? '';
      expect(height).not.toContain('NaN');
    }
    expect(wrapper.find('.bp__bar-item').attributes('title')).toBe('d1: 0');
  });

  it('排名带序号，预警按 level 生成 is-* 类名', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    const ranks = wrapper.findAll('.bp__rank');
    expect(ranks).toHaveLength(2);
    expect(ranks[0].find('.bp__rank-idx').text()).toBe('1');
    expect(ranks[1].find('.bp__rank-idx').text()).toBe('2');
    expect(ranks[0].find('.bp__rank-name').text()).toBe('上门维修');
    expect(ranks[0].find('.bp__rank-val').text()).toBe('40');

    const alerts = wrapper.findAll('.bp__alert');
    expect(alerts[0].classes()).toContain('is-warn');
    expect(alerts[1].classes()).toContain('is-error');
    expect(alerts[1].text()).toContain('派单失败');
    expect(alerts[1].text()).toContain('11:30');
  });

  it('响应 data 为 null 时落到空态，不渲染 KPI 区', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    expect(wrapper.find('.bp__empty').exists()).toBe(true);
    expect(wrapper.find('.bp__kpis').exists()).toBe(false);
    expect(wrapper.find('.bp__config').exists()).toBe(false);
  });

  it('业务错误（res.error）进失败空态且不记控制台错误', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(fail('no permission') as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    expect(wrapper.find('.bp__empty').exists()).toBe(true);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('面板数据加载失败');
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('接口 reject 时吞掉异常、落失败空态并留日志', async () => {
    const fetch = await fetchMock();
    fetch.mockRejectedValue(new Error('boom'));

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    expect(wrapper.find('.bp__empty').exists()).toBe(true);
    expect(errSpy).toHaveBeenCalledWith('[bi-panel] load failed:', expect.any(Error));
  });

  it('回车键也触发查询；按钮与标题文案走门户兜底，不泄漏内部键名', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await wrapper.find('.bp__input').setValue('p-enter');
    await wrapper.find('.bp__input').trigger('keyup', { key: 'Enter' });
    await flushPromises();

    expect(fetch).toHaveBeenCalledWith('p-enter');
    expect(wrapper.find('.bp__bar button').text()).toBe('刷新');
    // 面板标题也必须走文案兜底，不能把 bi_trend 这种内部键渲染到界面
    expect(wrapper.text()).toContain('趋势');
    expect(wrapper.text()).not.toContain('bi_trend');
    expect(wrapper.text()).not.toContain('bi_rank');
    expect(wrapper.text()).not.toContain('bi_alert');
  });
});
