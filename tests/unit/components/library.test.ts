import { nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LibraryVue from '@/views/library/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'size'],
    template:
      '<input class="n-input" :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"><slot /></span>'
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
  NCard: {
    name: 'NCard',
    props: ['title', 'bordered', 'hoverable', 'class'],
    template: '<div class="n-card"><slot /></div>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name', 'tab'],
    template: '<div class="n-tab-pane"><slot /></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['bordered', 'type'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'page-count', 'page-slot', 'show-quick-jumper'],
    template: '<div class="n-pagination"></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  useMessage: () => ({
    error: vi.fn(),
    success: vi.fn()
  })
}));

// Mock API
vi.mock('./api', () => ({
  fetchBookList: vi.fn().mockResolvedValue({
    list: [],
    total: 0
  }),
  fetchBookCategories: vi.fn().mockResolvedValue([]),
  fetchEditorRecommend: vi.fn().mockResolvedValue([]),
  fetchHotSearchWords: vi.fn().mockResolvedValue([])
}));

describe('Library 组件测试', () => {
  const createWrapper = () => {
    return mount(LibraryVue, {
      global: {
        stubs: {
          'n-input': { template: '<input class="n-input" />' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab-pane': { template: '<div class="n-tab-pane"><slot /></div>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-pagination': { template: '<div class="n-pagination"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' }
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
      expect(wrapper.find('.library-container').exists()).toBe(true);
    });

    it('应该渲染搜索区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.search-bar').exists()).toBe(true);
    });

    it('应该渲染热门搜索区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.hot-search').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('searchKeyword 初始为空', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.searchKeyword).toBe('');
    });

    it('activeCategory 初始为 all', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.activeCategory).toBe('all');
    });

    it('activeSort 初始为 rating', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.activeSort).toBe('rating');
    });

    it('pageNo 初始为 1', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.pageNo).toBe(1);
    });

    it('pageSize 初始为 12', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.pageSize).toBe(12);
    });

    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });
  });

  describe('分页计算测试', () => {
    it('totalPages 应该正确计算', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.totalCount.value = 50;
      instance.pageSize.value = 12;
      expect(instance.totalPages).toBe(5);
    });

    it('totalPages 为 0 时返回 0', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.totalCount.value = 0;
      expect(instance.totalPages).toBe(0);
    });
  });

  describe('搜索功能测试', () => {
    it('handleSearch 应该重置页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.pageNo = 5;
      instance.handleSearch();
      expect(instance.pageNo).toBe(1);
    });

    it('handleHotSearch 应该设置搜索关键词', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleHotSearch('Java');
      expect(instance.searchKeyword).toBe('Java');
    });
  });

  describe('分类切换测试', () => {
    it('handleCategoryChange 应该更新分类', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleCategoryChange('programming');
      expect(instance.activeCategory).toBe('programming');
    });

    it('handleCategoryChange 应该重置页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.pageNo = 3;
      instance.handleCategoryChange('database');
      expect(instance.pageNo).toBe(1);
    });
  });

  describe('排序切换测试', () => {
    it('handleSortChange 应该更新排序方式', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleSortChange('hot');
      expect(instance.activeSort).toBe('hot');
    });

    it('handleSortChange 应该重置页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.pageNo = 2;
      instance.handleSortChange('new');
      expect(instance.pageNo).toBe(1);
    });
  });

  describe('分页测试', () => {
    it('handlePageChange 应该更新页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handlePageChange(5);
      expect(instance.pageNo).toBe(5);
    });

    it('handlePageChange 应该调用 scrollTo', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const scrollSpy = vi.spyOn(window, 'scrollTo');
      instance.handlePageChange(2);
      expect(scrollSpy).toHaveBeenCalled();
    });
  });

  describe('数据加载测试', () => {
    it('loadBookList 应该设置 loading', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.loadBookList();
      expect(instance.loading).toBe(true);
      await flushPromises();
    });

    it('loadCategories 应该有默认值', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.categoryList)).toBe(true);
    });
  });
});
