import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BiIndexVue from '@/views/bi/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['type', 'loading'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['component', 'size'],
    template: '<span class="n-icon"></span>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'placeholder', 'style', 'clearable'],
    template: '<div class="n-select"></div>'
  },
  NDatePicker: {
    name: 'NDatePicker',
    props: ['value', 'type', 'clearable', 'style'],
    template: '<div class="n-date-picker"></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'description'],
    template: '<div class="n-spin"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/modules/bi', () => ({
  fetchBIDashboardData: vi.fn().mockResolvedValue({ data: null }),
  fetchProjectStatusStats: vi.fn().mockResolvedValue({ data: [] }),
  fetchProjectTrendData: vi.fn().mockResolvedValue({ data: [] }),
  fetchProjectCategoryStats: vi.fn().mockResolvedValue({ data: [] }),
  fetchProjectProgressStats: vi.fn().mockResolvedValue({ data: [] }),
  fetchTaskStatusStats: vi.fn().mockResolvedValue({ data: [] }),
  fetchTaskPriorityStats: vi.fn().mockResolvedValue({ data: [] }),
  fetchTaskTrendData: vi.fn().mockResolvedValue({ data: [] }),
  fetchTaskMemberStats: vi.fn().mockResolvedValue({ data: [] })
}));

describe('Bi 组件测试', () => {
  const createWrapper = () => {
    return mount(BiIndexVue, {
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-select': { template: '<div class="n-select"></div>' },
          'n-date-picker': { template: '<div class="n-date-picker"></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'data-overview': { template: '<div class="data-overview"></div>' },
          'project-chart': { template: '<div class="project-chart"></div>' },
          'task-chart': { template: '<div class="task-chart"></div>' },
          'export-panel': { template: '<div class="export-panel"></div>' }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('组件挂载测试', () => {
    it('应该正确挂载组件', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.bi-index').exists()).toBe(true);
    });

    it('应该渲染页面头部', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.page-header').exists()).toBe(true);
    });

    it('应该渲染内容区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.content-area').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('exporting 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.exporting).toBe(false);
    });

    it('showExportPanel 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.showExportPanel).toBe(false);
    });

    it('datePreset 初始为 month', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.datePreset).toBe('month');
    });

    it('dateRange 初始为 null', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.dateRange).toBeNull();
    });
  });

  describe('数据初始化测试', () => {
    it('overviewData 应该有默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.overviewData.totalProjects).toBe(0);
      expect(instance.overviewData.totalTasks).toBe(0);
    });

    it('projectStatusData 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.projectStatusData)).toBe(true);
    });

    it('taskStatusData 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.taskStatusData)).toBe(true);
    });
  });

  describe('方法测试', () => {
    it('handleRefresh 应该加载数据', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleRefresh();
      expect(instance.loading).toBe(true);
    });

    it('handleOpenExport 应该打开导出面板', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleOpenExport();
      expect(instance.showExportPanel).toBe(true);
    });

    it('handleExportComplete 应该关闭导出状态', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.exporting = true;
      instance.handleExportComplete();
      expect(instance.exporting).toBe(false);
    });
  });

  describe('计算属性测试', () => {
    it('exportOptions 应该返回正确的导出配置', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const options = instance.exportOptions;
      expect(options.format).toBe('excel');
      expect(options.dataType).toBe('all');
      expect(options.includeCharts).toBe(true);
    });
  });
});
