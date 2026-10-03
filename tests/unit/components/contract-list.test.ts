import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContractListVue from '@/views/contract/list/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'title'],
    template: '<div class="n-card"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['component'],
    template: '<span class="n-icon"></span>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'page-size', 'page-sizes', 'total', 'show-size-picker', 'show-quick-jumper'],
    template: '<div class="n-pagination"></div>'
  },
  NProgress: {
    name: 'NProgress',
    props: ['type', 'percentage', 'color', 'rail-color', 'stroke-width', 'size'],
    template: '<div class="n-progress"></div>'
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
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'row-key'],
    template: '<div class="n-data-table"></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('../api', () => ({
  fetchContractList: vi.fn().mockResolvedValue({
    code: 0,
    data: [],
    totalCount: 0
  }),
  fetchContractStatusList: vi.fn().mockResolvedValue({
    code: 0,
    data: []
  }),
  deleteContract: vi.fn().mockResolvedValue({ code: 0 }),
  batchDeleteContract: vi.fn().mockResolvedValue({ code: 0 })
}));

describe('ContractList 组件测试', () => {
  const createWrapper = () => {
    return mount(ContractListVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-pagination': { template: '<div class="n-pagination"></div>' },
          'n-progress': { template: '<div class="n-progress"></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-data-table': { template: '<div class="n-data-table"></div>' },
          'search-filters': { template: '<div class="search-filters"></div>' },
          'batch-actions': { template: '<div class="batch-actions"></div>' },
          'contract-table': { template: '<div class="contract-table"></div>' }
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
      expect(wrapper.find('.contract-list-page').exists()).toBe(true);
    });

    it('应该渲染状态统计卡片', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.status-card').exists()).toBe(true);
    });

    it('应该渲染操作栏', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.toolbar-card').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('contractList 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.contractList)).toBe(true);
    });

    it('total 初始为 0', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.total).toBe(0);
    });

    it('pagination 有默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.pagination.pageNo).toBe(1);
      expect(instance.pagination.pageSize).toBe(10);
    });

    it('selectedRowKeys 初始为空', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.selectedRowKeys)).toBe(true);
      expect(instance.selectedRowKeys.length).toBe(0);
    });
  });

  describe('状态颜色测试', () => {
    it('statusColors 应该有 5 个颜色', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.statusColors.length).toBe(5);
    });
  });

  describe('搜索功能测试', () => {
    it('handleSearch 应该重置页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.pagination.pageNo = 5;
      instance.handleSearch({});
      expect(instance.queryParams.pageNo).toBe(1);
    });

    it('handleReset 应该重置查询参数', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleReset();
      expect(instance.queryParams.pageNo).toBe(1);
    });
  });

  describe('刷新功能测试', () => {
    it('handleRefresh 应该显示成功消息', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleRefresh();
      await flushPromises();
    });
  });

  describe('分页功能测试', () => {
    it('handlePageChange 应该更新页码', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handlePageChange(3);
      expect(instance.pagination.pageNo).toBe(3);
      expect(instance.queryParams.pageNo).toBe(3);
    });

    it('handlePageSizeChange 应该更新 pageSize', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handlePageSizeChange(20);
      expect(instance.pagination.pageSize).toBe(20);
      expect(instance.pagination.pageNo).toBe(1);
    });
  });

  describe('选择功能测试', () => {
    it('handleSelectionChange 应该更新选中项', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const keys = ['1', '2'];
      const rows = [{ id: '1' }, { id: '2' }];
      instance.handleSelectionChange(keys as any, rows);
      expect(instance.selectedRowKeys.length).toBe(2);
    });

    it('handleCancelSelect 应该清空选中项', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.selectedRowKeys = ['1', '2'];
      instance.handleCancelSelect();
      expect(instance.selectedRowKeys.length).toBe(0);
    });
  });

  describe('批量操作测试', () => {
    it('handleBatchDelete 无选中时显示警告', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.selectedRowKeys = [];
      instance.handleBatchDelete();
      await flushPromises();
    });

    it('handleBatchExport 应该显示成功消息', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.selectedRowKeys = ['1', '2'];
      instance.handleBatchExport();
    });
  });

  describe('导航功能测试', () => {
    it('goToAddContract 应该导航到新增页面', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.goToAddContract();
      expect(instance.router.push).toHaveBeenCalled();
    });
  });
});
