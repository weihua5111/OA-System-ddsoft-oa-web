import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MonitorOnlineVue from '@/views/monitor/online/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'title', 'size'],
    template: '<div class="n-card"><slot /><slot name="header-extra" /></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'size', 'flex-height', 'scroll-x', 'loading', 'remote', 'row-key'],
    template: '<div class="n-data-table"></div>'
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
vi.mock('@/service/api/monitor/online', () => ({
  fetchGetOnlineUserList: vi.fn().mockResolvedValue({
    code: 200,
    data: { list: [], total: 0 }
  }),
  fetchForceLogout: vi.fn().mockResolvedValue({ code: 200 })
}));

// Mock hooks
vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({
    hasAuth: vi.fn().mockReturnValue(true)
  })
}));

vi.mock('@/hooks/business/dict', () => ({
  useDict: vi.fn()
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    isMobile: false
  })
}));

vi.mock('@/hooks/common/table', () => ({
  useNaivePaginatedTable: vi.fn().mockReturnValue({
    columns: ref([]),
    columnChecks: ref([]),
    data: ref([]),
    getData: vi.fn(),
    loading: ref(false),
    scrollX: ref(1200)
  }),
  defaultTransform: vi.fn().mockReturnValue({ rows: [], total: 0 })
}));

describe('MonitorOnline 组件测试', () => {
  const createWrapper = () => {
    return mount(MonitorOnlineVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="header-extra" /></div>' },
          'n-data-table': { template: '<div class="n-data-table"></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'online-search': { template: '<div class="online-search"></div>' },
          'table-header-operation': { template: '<div class="table-header-operation"></div>' },
          'dict-tag': { template: '<span class="dict-tag"></span>' },
          'svg-icon': { template: '<span class="svg-icon"></span>' },
          'button-icon': { template: '<button class="button-icon"></button>' }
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
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });

    it('应该渲染数据表格', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-data-table').exists()).toBe(true);
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('OnlineList');
    });
  });

  describe('状态测试', () => {
    it('searchParams 应该有默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.searchParams).toBeDefined();
      expect(instance.searchParams.userName).toBeNull();
      expect(instance.searchParams.ipaddr).toBeNull();
    });
  });
});
