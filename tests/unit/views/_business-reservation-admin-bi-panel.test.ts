/**
 * admin/bi-panel/index.vue —— BI 面板轻预览页。
 *
 * 覆盖点：
 *   - panelId 为空时 load 必须**早退**（否则会拿空串去打接口）
 *   - KPI 三种形态：带单位 / 不带单位 / 无 trend（trend 为 0 也算有，不能被 falsy 吞掉）
 *   - 趋势柱高度公式的边界（全 0 序列不能让高度变成 NaN）
 *   - rank / alert 的渲染与 level 类名
 *   - res.data 为 null / 接口 reject 两条失败路径都要落到空态
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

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
async function search(wrapper: Awaited<ReturnType<typeof mountPanel>>, id = 'p1') {
  await wrapper.find('.bp__input').setValue(id);
  await wrapper.find('.bp__bar button').trigger('click');
  await flushPromises();
}

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
});

describe('admin/bi-panel BI 面板页', () => {
  it('panelId 为空时点刷新早退，不打接口', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await wrapper.find('.bp__bar button').trigger('click');
    await flushPromises();

    expect(fetch).not.toHaveBeenCalled();
    expect(wrapper.find('.bp__empty').exists()).toBe(true);
  });

  it('输入 panelId 后拉取并渲染 KPI / 趋势 / 排名 / 预警', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper, 'panel-a');

    expect(fetch).toHaveBeenCalledWith('panel-a');
    expect(wrapper.find('.bp__empty').exists()).toBe(false);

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
    // trend === 0 走的是 `k.trend != null` 而非 `k.trend`，所以必须渲染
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
    // 全 0 时 0/0 = NaN，Math.max(4, NaN) = NaN —— 这里必须仍是合法百分比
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
  });

  it('业务错误（res.error）不抛异常，panel 落空态', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(fail('no permission') as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    expect(wrapper.find('.bp__empty').exists()).toBe(true);
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('接口 reject 时吞掉异常、落空态并留日志', async () => {
    const fetch = await fetchMock();
    fetch.mockRejectedValue(new Error('boom'));

    const wrapper = await mountPanel();
    await flushPromises();
    await search(wrapper);

    expect(wrapper.find('.bp__empty').exists()).toBe(true);
    expect(errSpy).toHaveBeenCalledWith('[bi-panel] load failed:', expect.any(Error));
  });

  it('回车键也触发查询；刷新按钮文案走门户文案（不是内部键名）', async () => {
    const fetch = await fetchMock();
    fetch.mockResolvedValue(ok(panelFixture()) as never);

    const wrapper = await mountPanel();
    await flushPromises();
    await wrapper.find('.bp__input').setValue('p-enter');
    await wrapper.find('.bp__input').trigger('keyup', { key: 'enter' });
    await flushPromises();

    expect(fetch).toHaveBeenCalledWith('p-enter');
    expect(wrapper.find('.bp__bar button').text()).toBe('刷新');
    // 面板标题也必须走文案兜底，不能把 bi_trend 这种内部键渲染到界面
    expect(wrapper.text()).toContain('趋势');
    expect(wrapper.text()).not.toContain('bi_trend');
  });
});
