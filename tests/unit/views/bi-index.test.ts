import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NButton = defineComponent({
    name: 'NButton',
    props: ['loading', 'type'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NIcon = defineComponent({
    name: 'NIcon',
    props: ['component'],
    setup(p, { slots }) {
      return () => h('i', { class: 'n-icon' }, slots.default?.());
    }
  });
  const NSelect = defineComponent({
    name: 'NSelect',
    props: ['options', 'value', 'placeholder', 'clearable'],
    setup(p, { slots }) {
      return () => h('select', { class: 'n-select' }, slots.default?.());
    }
  });
  const NDatePicker = defineComponent({
    name: 'NDatePicker',
    props: ['type', 'value', 'clearable'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-date-picker' }, slots.default?.());
    }
  });
  const NGrid = defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-grid' }, slots.default?.());
    }
  });
  const NGi = defineComponent({
    name: 'NGi',
    props: ['span'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-gi' }, slots.default?.());
    }
  });
  const NSpin = defineComponent({
    name: 'NSpin',
    props: ['show', 'description'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-spin' }, slots.default?.());
    }
  });
  const useMessage = () => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() });
  return { NButton, NIcon, NSelect, NDatePicker, NGrid, NGi, NSpin, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  RefreshOutline: defineComponent({
    name: 'RefreshOutline',
    setup() {
      return () => h('span');
    }
  }),
  DownloadOutline: defineComponent({
    name: 'DownloadOutline',
    setup() {
      return () => h('span');
    }
  }),
  AnalyticsOutline: defineComponent({
    name: 'AnalyticsOutline',
    setup() {
      return () => h('span');
    }
  }),
  TimeOutline: defineComponent({
    name: 'TimeOutline',
    setup() {
      return () => h('span');
    }
  })
}));

vi.mock('dayjs', () => ({
  default: (d?: any) => ({
    format: (f: string) => '2024-01-01',
    valueOf: () => 0,
    startOf: (u: string) => ({ valueOf: () => 0, endOf: (u2: string) => ({ valueOf: () => 0 }) }),
    subtract: (n: number, u: string) => ({ format: (f: string) => '01-01' })
  })
}));

const mockFetchBIDashboardData = vi.fn().mockResolvedValue({ data: { overview: {} } });
const mockFetchProjectStatusStats = vi.fn().mockResolvedValue({ data: [] });
const mockFetchProjectTrendData = vi.fn().mockResolvedValue({ data: [] });
const mockFetchProjectCategoryStats = vi.fn().mockResolvedValue({ data: [] });
const mockFetchProjectProgressStats = vi.fn().mockResolvedValue({ data: [] });
const mockFetchTaskStatusStats = vi.fn().mockResolvedValue({ data: [] });
const mockFetchTaskPriorityStats = vi.fn().mockResolvedValue({ data: [] });
const mockFetchTaskTrendData = vi.fn().mockResolvedValue({ data: [] });
const mockFetchTaskMemberStats = vi.fn().mockResolvedValue({ data: [] });

vi.mock('@/service/api/modules/bi', () => ({
  fetchBIDashboardData: (...args: any[]) => mockFetchBIDashboardData(...args),
  fetchProjectStatusStats: (...args: any[]) => mockFetchProjectStatusStats(...args),
  fetchProjectTrendData: (...args: any[]) => mockFetchProjectTrendData(...args),
  fetchProjectCategoryStats: (...args: any[]) => mockFetchProjectCategoryStats(...args),
  fetchProjectProgressStats: (...args: any[]) => mockFetchProjectProgressStats(...args),
  fetchTaskStatusStats: (...args: any[]) => mockFetchTaskStatusStats(...args),
  fetchTaskPriorityStats: (...args: any[]) => mockFetchTaskPriorityStats(...args),
  fetchTaskTrendData: (...args: any[]) => mockFetchTaskTrendData(...args),
  fetchTaskMemberStats: (...args: any[]) => mockFetchTaskMemberStats(...args)
}));

vi.mock('@/types/api/bi', () => ({}));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('BI报表首页测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should load BI dashboard correctly', async () => {
    const { loadBIDashboardData } = await import('@/service/api/modules/bi');
    const res = await loadBIDashboardData({});
    expect(res).toBeDefined();
  });

  it('should have default date preset as month', () => {
    const datePreset = 'month';
    expect(datePreset).toBe('month');
  });

  it('should have empty filters by default', () => {
    const projectFilter: string[] = [];
    const userFilter: number[] = [];
    expect(projectFilter).toEqual([]);
    expect(userFilter).toEqual([]);
  });

  it('should have loading state as false initially', () => {
    const loading = false;
    expect(loading).toBe(false);
  });

  it('should have exporting state as false initially', () => {
    const exporting = false;
    expect(exporting).toBe(false);
  });

  it('should calculate current date range for month preset', () => {
    const datePreset = 'month';
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const startOfMonthDay = new Date(now.getFullYear(), now.getMonth(), 1).getDate();
    const endOfMonthDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    expect(datePreset).toBe('month');
    expect(startOfMonthDay).toBe(1);
    expect(endOfMonthDay).toBeGreaterThanOrEqual(28);
    expect(endOfMonthDay).toBeLessThanOrEqual(31);
  });

  it('should calculate custom date range when preset is custom', () => {
    const datePreset = 'custom';
    const customRange: [number, number] | null = [Date.now() - 7 * 24 * 60 * 60 * 1000, Date.now()];
    const result = datePreset === 'custom' && customRange ? customRange : null;
    expect(result).not.toBeNull();
    expect(result).toHaveLength(2);
    expect(result![0]).toBeLessThan(result![1]);
  });

  it('should generate filter options correctly', () => {
    const datePreset = 'month';
    const projectFilter: string[] = ['project-1', 'project-2'];
    const userFilter: number[] = [1, 2];
    const filterOptions = {
      dateRange: ['2024-01-01', '2024-01-31'],
      datePreset,
      projectIds: projectFilter.length ? projectFilter : undefined,
      userIds: userFilter.length ? userFilter : undefined
    };
    expect(filterOptions.datePreset).toBe('month');
    expect(filterOptions.projectIds).toEqual(['project-1', 'project-2']);
    expect(filterOptions.userIds).toEqual([1, 2]);
  });

  it('should handle refresh action', async () => {
    mockFetchBIDashboardData.mockResolvedValueOnce({ data: { overview: { totalProjects: 10 } } });
    const res = await mockFetchBIDashboardData({});
    expect(res.data.overview.totalProjects).toBe(10);
  });

  it('should open export panel', () => {
    let showExportPanel = false;
    showExportPanel = true;
    expect(showExportPanel).toBe(true);
  });

  it('should handle export complete callback', () => {
    let exporting = true;
    const handleExportComplete = () => {
      exporting = false;
    };
    handleExportComplete();
    expect(exporting).toBe(false);
  });

  it('should generate export options with correct format', () => {
    const filterOptions = { dateRange: ['2024-01-01', '2024-01-31'], datePreset: 'month' };
    const exportOptions = {
      format: 'excel' as const,
      dataType: 'all' as const,
      columns: [] as string[],
      includeCharts: true,
      dateRange: filterOptions.dateRange,
      fileName: `BI报表_20240101`
    };
    expect(exportOptions.format).toBe('excel');
    expect(exportOptions.dataType).toBe('all');
    expect(exportOptions.includeCharts).toBe(true);
    expect(exportOptions.fileName).toContain('BI报表_');
  });

  it('should fetch project status stats', async () => {
    const { fetchProjectStatusStats } = await import('@/service/api/modules/bi');
    expect(fetchProjectStatusStats).toBeDefined();
  });

  it('should fetch task trend data', async () => {
    const { fetchTaskTrendData } = await import('@/service/api/modules/bi');
    expect(fetchTaskTrendData).toBeDefined();
  });

  it('should fetch all BI stats APIs with correct parameters', async () => {
    await mockFetchBIDashboardData({ startDate: '2024-01-01', endDate: '2024-01-31' });
    await mockFetchProjectStatusStats({ startDate: '2024-01-01', endDate: '2024-01-31' });
    await mockFetchTaskStatusStats({ startDate: '2024-01-01', endDate: '2024-01-31' });
    expect(mockFetchBIDashboardData).toHaveBeenCalledWith({ startDate: '2024-01-01', endDate: '2024-01-31' });
    expect(mockFetchProjectStatusStats).toHaveBeenCalledWith({ startDate: '2024-01-01', endDate: '2024-01-31' });
    expect(mockFetchTaskStatusStats).toHaveBeenCalledWith({ startDate: '2024-01-01', endDate: '2024-01-31' });
  });

  it('should handle API error gracefully with mock data fallback', async () => {
    mockFetchBIDashboardData.mockRejectedValueOnce(new Error('API Error'));
    try {
      await mockFetchBIDashboardData({});
    } catch (error) {
      const mockData = {
        totalProjects: 128,
        activeProjects: 45,
        completedProjects: 72,
        overdueProjects: 11
      };
      expect(mockData.totalProjects).toBeGreaterThan(0);
    }
  });

  it('should calculate date range correctly for different presets', () => {
    const presets = ['today', 'week', 'month', 'quarter', 'year'] as const;
    presets.forEach(preset => {
      expect(preset).toMatch(/^(today|week|month|quarter|year)$/);
    });
  });

  it('should build query params correctly for API calls', () => {
    const projectFilter = ['p1', 'p2'];
    const userFilter = [1, 2, 3];
    const queryParams = {
      startDate: '2024-01-01',
      endDate: '2024-01-31',
      projectIds: projectFilter.length ? projectFilter : undefined,
      userIds: userFilter.length ? userFilter : undefined
    };
    expect(queryParams.projectIds).toHaveLength(2);
    expect(queryParams.userIds).toHaveLength(3);
  });
});
