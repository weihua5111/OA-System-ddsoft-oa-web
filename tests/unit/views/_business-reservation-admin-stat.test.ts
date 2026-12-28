/**
 * admin/stat/index.vue —— 部门维度统计 + 概览可视化 + 导出。
 *
 * 20261228-chenweihua：页面新增 KPI 统计卡、部门完成率排行与状态构成纯 CSS 面板，
 * 空/失败/加载态统一走 RsvEmpty；表格只在有数据时渲染。
 *
 * 覆盖点：
 *   - onMounted 默认区间用**本地日期**（不能用 toISOString，UTC+8 下会把区间整体前移一天）
 *   - load 的日期守卫：缺任一端就早退
 *   - 完成率 / 爽约率的除零回落（分母为 0 必须给 '--'，不能给 NaN%）
 *   - 表格 rate 列的派生、avgScore 为空的 '--' 回落
 *   - 部门排行 / 状态构成条形面板数据全部来自接口聚合
 *   - 导出走 useDownload（POST + form 参数），bizForm 为空时**不能**把空串塞进参数
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok } from './reservation-harness';

const { downloadSpy } = vi.hoisted(() => ({ downloadSpy: vi.fn() }));

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('@/hooks/business/download', () => ({ useDownload: () => ({ download: downloadSpy }) }));

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountStat() {
  const mod = await import('@/views/_business/reservation/admin/stat/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    fetchDeptStat: vi.mocked(rsv.fetchDeptStat),
    STAT_EXPORT_URL: (rsv as unknown as Record<string, unknown>).STAT_EXPORT_URL as string
  };
}

type W = Awaited<ReturnType<typeof mountStat>>;

function btn(w: W, text: string) {
  return w.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[0];
}

function kpiValue(w: W, i: number) {
  return w.findAll('.st__kpi')[i].find('.rsv-stat__value').text();
}

const ROWS = [
  { deptName: '维修部', total: 10, completed: 8, cancelled: 1, noshow: 1, avgScore: 4.5 },
  { deptName: '客服部', total: 0, completed: 0, cancelled: 0, noshow: 0, avgScore: null }
];

beforeEach(() => {
  setActivePinia(createPinia());
  errSpy.mockClear();
  downloadSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/stat 统计页', () => {
  it('挂载即用本地日期初始化「最近 30 天」并发起查询', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok(ROWS) as never);

    const wrapper = await mountStat();
    await flushPromises();

    expect(fetchDeptStat).toHaveBeenCalledTimes(1);
    const arg = fetchDeptStat.mock.calls[0][0] as { dateFrom: string; dateTo: string; bizForm?: string };
    // 两端都必须是 yyyy-MM-dd 本地日期
    expect(arg.dateFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(arg.dateTo).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // 区间长度 = 30 天（含首尾）
    const from = new Date(`${arg.dateFrom}T00:00:00`);
    const to = new Date(`${arg.dateTo}T00:00:00`);
    expect(Math.round((to.getTime() - from.getTime()) / 86400000)).toBe(29);
    // bizForm 为空时不带该参数
    expect(arg.bizForm).toBeUndefined();
    expect(wrapper.findAll('.st__kpi')).toHaveLength(3);
    expect(wrapper.findAll('.n-data-table__row')).toHaveLength(2);
  });

  it('KPI 与表格 rate 列做展示层换算，分母为 0 时回落 --', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok(ROWS) as never);

    const wrapper = await mountStat();
    await flushPromises();

    expect(kpiValue(wrapper, 0)).toBe('10');
    expect(kpiValue(wrapper, 1)).toBe('80%'); // completed / total = 8/10
    expect(kpiValue(wrapper, 2)).toBe('10%'); // noshow / total = 1/10

    const table = wrapper.findComponent({ name: 'NDataTable' });
    const data = table.props('data') as Array<Record<string, unknown>>;
    expect(data[0].rate).toBe('80%');
    // 第二行 total = 0 → 除零回落 '--'
    expect(data[1].rate).toBe('--');
    // KPI 都不会出现 NaN
    expect(wrapper.text()).not.toContain('NaN');
  });

  it('全空列表时 KPI 显示 0 / -- / --，表格走空态', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok([]) as never);

    const wrapper = await mountStat();
    await flushPromises();

    expect(kpiValue(wrapper, 0)).toBe('0');
    expect(kpiValue(wrapper, 1)).toBe('--');
    expect(kpiValue(wrapper, 2)).toBe('--');
    expect(wrapper.findComponent({ name: 'NDataTable' }).exists()).toBe(false);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('所选区间暂无统计数据');
  });

  it('部门完成率排行与状态构成面板按接口数据聚合并排序', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok(ROWS) as never);

    const wrapper = await mountStat();
    await flushPromises();

    const bars = wrapper.findAll('.st__bar-row');
    // 2 个部门 + 3 个状态构成
    expect(bars).toHaveLength(5);
    expect(bars[0].find('.st__bar-name').text()).toBe('维修部');
    expect(bars[0].find('.st__bar-val').text()).toBe('8 / 10 · 80%');
    expect(bars[0].find('.st__fill').attributes('style')).toContain('width: 80%');
    expect(bars[1].find('.st__bar-name').text()).toBe('客服部');
    expect(bars[1].find('.st__bar-val').text()).toBe('0 / 0 · --');
    expect(bars[2].find('.st__bar-name').text()).toBe('已完成');
    expect(bars[3].find('.st__bar-name').text()).toBe('已取消');
    expect(bars[4].find('.st__bar-name').text()).toBe('爽约');
    expect(bars[4].find('.st__bar-val').text()).toBe('1 单 · 10%');
  });

  it('avgScore 为空渲染 --，有值时渲染字符串', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok(ROWS) as never);

    const wrapper = await mountStat();
    await flushPromises();

    const table = wrapper.findComponent({ name: 'NDataTable' });
    const cols = table.props('columns') as Array<{ key?: string; render?: (r: unknown) => string }>;
    const avg = cols.find(c => c.key === 'avgScore')!;
    expect(avg.render!({ avgScore: 4.5 })).toBe('4.5');
    expect(avg.render!({ avgScore: null })).toBe('--');
    expect(avg.render!({})).toBe('--');
  });

  it('响应 data 为 null 时落到空态；reject 时清空并留日志', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok(null) as never);
    const w1 = await mountStat();
    await flushPromises();
    expect(w1.findComponent({ name: 'NDataTable' }).exists()).toBe(false);
    expect(w1.find('.rsv-empty__title').text()).toBe('所选区间暂无统计数据');

    fetchDeptStat.mockRejectedValue(new Error('db down'));
    const w2 = await mountStat();
    await flushPromises();
    expect(w2.findComponent({ name: 'NDataTable' }).exists()).toBe(false);
    expect(w2.find('.rsv-empty__title').text()).toBe('统计数据加载失败');
    expect(errSpy).toHaveBeenCalledWith('[stat] load failed:', expect.any(Error));
  });

  it('业务错误（res.error）不抛异常，进失败空态且不记控制台错误', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(fail('no auth') as never);

    const wrapper = await mountStat();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NDataTable' }).exists()).toBe(false);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('统计数据加载失败');
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('日期被清空后点查询直接早退（避免用空区间打接口）', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok(ROWS) as never);

    const wrapper = await mountStat();
    await flushPromises();
    expect(fetchDeptStat).toHaveBeenCalledTimes(1);

    const pickers = wrapper.findAllComponents({ name: 'NDatePicker' });
    // 起始端清空 → null 落成 ''，load 早退
    pickers[0].vm.$emit('update:formatted-value', null);
    await flushPromises();
    // state 落成 ''（load 早退），但传给 NDatePicker 的 formatted-value 必须是 null
    expect(pickers[0].props('formattedValue')).toBeNull();
    await btn(wrapper, '查询').trigger('click');
    await flushPromises();
    expect(fetchDeptStat).toHaveBeenCalledTimes(1);

    // 结束端清空同样要落成 '' 并早退（两端是各自独立的处理函数，不能只测一边）
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    pickers[1].vm.$emit('update:formatted-value', null);
    await flushPromises();
    expect(pickers[1].props('formattedValue')).toBeNull();
    await btn(wrapper, '查询').trigger('click');
    await flushPromises();
    expect(fetchDeptStat).toHaveBeenCalledTimes(1);
  });

  it('选业务形态后查询带上 bizForm', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok(ROWS) as never);

    const wrapper = await mountStat();
    await flushPromises();

    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 'repair');
    await flushPromises();
    await btn(wrapper, '查询').trigger('click');
    await flushPromises();

    expect(fetchDeptStat).toHaveBeenLastCalledWith(expect.objectContaining({ bizForm: 'repair' }));
    // 业务形态下拉含「全部」空值档
    const options = wrapper.findComponent({ name: 'NSelect' }).props('options') as Array<{
      label: string;
      value: string;
    }>;
    expect(options[0]).toEqual({ label: '全部形态', value: '' });
  });

  it('导出走 useDownload，URL 取常量而非硬编码字面量，文件名带区间且为 .xlsx', async () => {
    const { fetchDeptStat, STAT_EXPORT_URL } = await api();
    fetchDeptStat.mockResolvedValue(ok(ROWS) as never);

    const wrapper = await mountStat();
    await flushPromises();

    expect(STAT_EXPORT_URL).toBe('/reservation/stat/export');

    // 未选 bizForm：参数里不应出现 bizForm 键（空串会被后端当成一个合法形态过滤掉）
    await btn(wrapper, '导出 Excel').trigger('click');
    const [url1, params1, filename1] = downloadSpy.mock.calls[0] as [string, Record<string, string>, string];
    expect(url1).toBe(STAT_EXPORT_URL);
    expect(Object.keys(params1).sort()).toEqual(['dateFrom', 'dateTo']);
    expect(filename1).toMatch(/^统计_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.xlsx$/);

    // 选了 bizForm：必须带上
    wrapper.findComponent({ name: 'NSelect' }).vm.$emit('update:value', 'onsite');
    await flushPromises();
    await btn(wrapper, '导出 Excel').trigger('click');
    const [, params2] = downloadSpy.mock.calls[1] as [string, Record<string, string>, string];
    expect(params2.bizForm).toBe('onsite');
  });

  it('查询与导出按钮文案走门户文案（不能泄漏 query / export_excel 内部键）', async () => {
    const { fetchDeptStat } = await api();
    fetchDeptStat.mockResolvedValue(ok([]) as never);

    const wrapper = await mountStat();
    await flushPromises();

    expect(btn(wrapper, '查询')).toBeTruthy();
    expect(btn(wrapper, '导出 Excel')).toBeTruthy();
    expect(wrapper.text()).not.toContain('export_excel');
    expect(wrapper.text()).not.toContain('action.query');
  });
});
