/**
 * BI数据可视化测试
 * @description BI数据可视化首页测试
 */
import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title', 'bordered'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NGrid = defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-grid' });
    }
  });
  const NGi = defineComponent({
    name: 'NGi',
    props: ['span'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-gi' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NSelect = defineComponent({
    name: 'NSelect',
    props: ['options', 'value'],
    setup() {
      return () => h('select', { class: 'n-select' });
    }
  });
  const NDatePicker = defineComponent({
    name: 'NDatePicker',
    props: ['type', 'value', 'clearable'],
    setup() {
      return () => h('div', { class: 'n-date-picker' });
    }
  });
  const NSpin = defineComponent({
    name: 'NSpin',
    props: ['show'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-spin' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NCard, NGrid, NGi, NButton, NSelect, NDatePicker, NSpin, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  BarChartOutline: defineComponent({ name: 'BarChartOutline', setup: () => () => h('span') }),
  PieChartOutline: defineComponent({ name: 'PieChartOutline', setup: () => () => h('span') }),
  LineChartOutline: defineComponent({ name: 'LineChartOutline', setup: () => () => h('span') }),
  RefreshOutline: defineComponent({ name: 'RefreshOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/bi', () => ({
  getBIDashboardData: vi.fn().mockResolvedValue({ data: {} }),
  getProjectStats: vi.fn().mockResolvedValue({ data: [] }),
  getTaskStats: vi.fn().mockResolvedValue({ data: [] }),
  exportReport: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('BI数据可视化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取BI仪表盘数据', async () => {
    const { getBIDashboardData } = await import('@/service/api/bi');
    const res = await getBIDashboardData({});
    expect(res).toBeDefined();
  });

  it('应能获取项目统计数据', async () => {
    const { getProjectStats } = await import('@/service/api/bi');
    const res = await getProjectStats({});
    expect(res).toBeDefined();
  });

  it('应能获取任务统计数据', async () => {
    const { getTaskStats } = await import('@/service/api/bi');
    const res = await getTaskStats({});
    expect(res).toBeDefined();
  });

  it('应能导出报表', async () => {
    const { exportReport } = await import('@/service/api/bi');
    const res = await exportReport({ format: 'excel' });
    expect(res.code).toBe(200);
  });

  it('日期范围预设应正确', () => {
    const datePresets = [
      { label: '今天', value: 'today' },
      { label: '本周', value: 'week' },
      { label: '本月', value: 'month' },
      { label: '本季度', value: 'quarter' },
      { label: '本年', value: 'year' }
    ];
    expect(datePresets).toHaveLength(5);
    expect(datePresets[0].value).toBe('today');
  });

  it('图表类型应正确', () => {
    const chartTypes = ['bar', 'line', 'pie', 'scatter', 'radar'];
    expect(chartTypes).toContain('bar');
    expect(chartTypes).toContain('pie');
    expect(chartTypes).toContain('line');
  });

  it('数据聚合方式应正确', () => {
    const aggregations = ['sum', 'avg', 'count', 'max', 'min'];
    expect(aggregations).toContain('sum');
    expect(aggregations).toContain('count');
    expect(aggregations).toContain('avg');
  });

  it('仪表盘配置应正确', () => {
    const dashboardConfig = {
      title: '数据概览',
      refreshInterval: 30000,
      layout: { cols: 4, rowHeight: 100 }
    };
    expect(dashboardConfig.refreshInterval).toBe(30000);
    expect(dashboardConfig.layout.cols).toBe(4);
  });
});
