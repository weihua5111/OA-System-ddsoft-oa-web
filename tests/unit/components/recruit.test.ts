import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RecruitIndexVue from '@/views/recruit/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title'],
    template: '<div class="n-card"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap', 'item-responsive'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'quaternary'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NStatistic: {
    name: 'NStatistic',
    props: ['label', 'value'],
    template: '<div class="n-statistic"><slot /></div>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['align', 'size'],
    template: '<div class="n-space"><slot /></div>'
  },
  NAlert: {
    name: 'NAlert',
    props: ['type', 'title'],
    template: '<div class="n-alert"></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name'],
    template: '<div class="n-tab-pane"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/recruit', () => ({
  fetchRecruitList: vi.fn().mockResolvedValue({ code: 200, data: { list: [], total: 0 } }),
  fetchPublicRecruitList: vi.fn().mockResolvedValue({ code: 200, data: { list: [], total: 0 } }),
  fetchHotRecruitList: vi.fn().mockResolvedValue({ code: 200, data: [] })
}));

// Mock hooks
vi.mock('@/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

// Mock store
vi.mock('@/store', () => ({
  useAppStore: () => ({
    isMobile: false
  })
}));

describe('Recruit 组件测试', () => {
  const createWrapper = () => {
    return mount(RecruitIndexVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-statistic': { template: '<div class="n-statistic"></div>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-alert': { template: '<div class="n-alert"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab-pane': { template: '<div class="n-tab-pane"><slot /></div>' },
          'svg-icon': { template: '<span class="svg-icon"></span>' },
          'recruit-post': { template: '<div class="recruit-post"></div>' }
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
    });

    it('应该渲染页面标题区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.page-header').exists()).toBe(true);
    });

    it('应该渲染统计卡片区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.stats-grid').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('viewMode 初始为 card', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.viewMode).toBe('card');
    });

    it('total 初始为 0', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.total).toBe(0);
    });

    it('page 初始为 1', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.page).toBe(1);
    });

    it('pageSize 初始为 12', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.pageSize).toBe(12);
    });
  });

  describe('搜索参数测试', () => {
    it('searchParams 应该有默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.searchParams).toBeDefined();
      expect(instance.searchParams.status).toBe('1');
    });

    it('postTypeOptions 应该有 4 个选项', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.postTypeOptions.length).toBe(4);
    });

    it('addressOptions 应该有多个选项', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.addressOptions.length).toBeGreaterThan(1);
    });
  });

  describe('方法测试', () => {
    it('handleSearch 应该重置页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.page = 5;
      instance.handleSearch();
      expect(instance.page).toBe(1);
    });

    it('handleReset 应该重置搜索参数', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.searchParams.postName = '测试';
      instance.handleReset();
      expect(instance.searchParams.postName).toBe('');
    });

    it('handlePageChange 应该更新页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handlePageChange(3);
      expect(instance.page).toBe(3);
    });

    it('handlePageSizeChange 应该更新 pageSize', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handlePageSizeChange(24);
      expect(instance.pageSize).toBe(24);
      expect(instance.page).toBe(1);
    });

    it('toggleViewMode 应该切换视图', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.toggleViewMode('list');
      expect(instance.viewMode).toBe('list');
    });
  });

  describe('辅助方法测试', () => {
    it('getSalaryText 应该正确格式化薪资', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const post1 = { salaryMin: 3000, salaryMax: 5000, salaryUnit: 'month' };
      const result1 = instance.getSalaryText(post1);
      expect(result1).toContain('3K');
      expect(result1).toContain('5K');
    });

    it('getSalaryText 无薪资时返回面议', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const post = {};
      const result = instance.getSalaryText(post);
      expect(result).toBe('面议');
    });

    it('getPostTypeTagType 应该返回正确的类型', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.getPostTypeTagType('1')).toBe('success');
      expect(instance.getPostTypeTagType('2')).toBe('warning');
      expect(instance.getPostTypeTagType('3')).toBe('info');
    });

    it('getPostTypeText 应该返回正确的文本', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.getPostTypeText('1')).toBe('全职');
      expect(instance.getPostTypeText('2')).toBe('兼职');
      expect(instance.getPostTypeText('3')).toBe('实习');
    });

    it('formatDate 应该正确格式化日期', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const result = instance.formatDate('2024-01-15');
      expect(result).toBeTruthy();
    });

    it('formatDate 空值时返回空字符串', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const result = instance.formatDate(undefined);
      expect(result).toBe('');
    });
  });
});
