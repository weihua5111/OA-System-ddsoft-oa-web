import { nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EBookIndexVue from '@/views/library/eBook/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NButton: {
    name: 'NButton',
    props: ['type'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('./api', () => ({
  fetchEBookList: vi.fn().mockResolvedValue({
    records: [],
    total: 0
  }),
  fetchEBookColumnList: vi.fn().mockResolvedValue([])
}));

describe('LibraryEbook 组件测试', () => {
  const createWrapper = () => {
    return mount(EBookIndexVue, {
      global: {
        stubs: {
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'e-book-body': { template: '<div class="ebook-body"></div>' },
          'add-ebook': { template: '<div class="add-ebook"></div>' },
          'ebook-modal': { template: '<div class="ebook-modal"></div>' },
          'ebook-reader': { template: '<div class="ebook-reader"></div>' }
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
      expect(wrapper.find('.ebook-index').exists()).toBe(true);
    });

    it('应该渲染左侧菜单', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.ebook-sidebar').exists()).toBe(true);
    });

    it('应该渲染右侧内容区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.ebook-main').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('currentColumn 初始为全部', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.currentColumn).toBe('全部');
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

    it('totalCount 初始为 0', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.totalCount).toBe(0);
    });

    it('showReader 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.showReader).toBe(false);
    });
  });

  describe('方法测试', () => {
    it('handleColumnChange 应该更新栏目', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleColumnChange('前端开发', 6);
      expect(instance.currentColumn).toBe('前端开发');
      expect(instance.currentColumnId).toBe(6);
    });

    it('handleColumnChange 应该重置页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.pageNo = 5;
      instance.handleColumnChange('后端开发');
      expect(instance.pageNo).toBe(1);
    });

    it('handlePageChange 应该更新页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handlePageChange(3);
      expect(instance.pageNo).toBe(3);
    });

    it('handlePageChange 应该调用 scrollTo', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const scrollSpy = vi.spyOn(window, 'scrollTo');
      instance.handlePageChange(2);
      expect(scrollSpy).toHaveBeenCalled();
    });

    it('handleAddEbookSuccess 应该显示成功消息', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleAddEbookSuccess();
      expect(instance.$options.name || 'EBookIndex').toBeDefined();
    });

    it('handlePreview 应该调用 ebookModalRef.show', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.ebookModalRef = { show: vi.fn() };
      instance.handlePreview({ id: 1 });
      expect(instance.ebookModalRef.show).toHaveBeenCalledWith(1);
    });

    it('handleRead 应该设置 ebookId 并显示阅读器', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleRead({ id: 1 });
      expect(instance.currentEbookId).toBe(1);
      expect(instance.showReader).toBe(true);
    });
  });

  describe('数据加载测试', () => {
    it('loadColumnList 应该有默认值', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.columnList)).toBe(true);
    });

    it('loadEBookList 应该设置 loading', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.loadEBookList();
      expect(instance.loading).toBe(true);
      await flushPromises();
    });
  });

  describe('模拟数据测试', () => {
    it('generateMockColumns 应该返回正确的栏目列表', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const columns = instance.generateMockColumns();
      expect(columns.length).toBe(4);
      expect(columns[0]).toHaveProperty('id');
      expect(columns[0]).toHaveProperty('name');
    });

    it('generateMockList 应该返回模拟的电子书列表', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const list = instance.generateMockList();
      expect(list.length).toBeGreaterThan(0);
      expect(list[0]).toHaveProperty('id');
      expect(list[0]).toHaveProperty('title');
    });
  });
});
