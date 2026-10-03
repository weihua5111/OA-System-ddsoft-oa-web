import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MonitorCacheVue from '@/views/monitor/cache/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'title'],
    template: '<div class="n-card"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap', 'responsive', 'item-responsive'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value'],
    template: '<div class="n-switch" @click="$emit(\'update:value\', !value)"></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'loading', 'disabled'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NInputNumber: {
    name: 'NInputNumber',
    props: ['value', 'min', 'max', 'size'],
    template: '<input class="n-input-number" type="number" />'
  },
  NSpace: {
    name: 'NSpace',
    props: ['vertical', 'size'],
    template: '<div class="n-space"><slot /></div>'
  },
  NAlert: {
    name: 'NAlert',
    props: ['type', 'closable'],
    template: '<div class="n-alert"></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NDescriptions: {
    name: 'NDescriptions',
    props: ['column', 'bordered', 'label-placement', 'label-class'],
    template: '<div class="n-descriptions"><slot /></div>'
  },
  NDescriptionsItem: {
    name: 'NDescriptionsItem',
    props: ['label'],
    template: '<div class="n-descriptions-item"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/monitor/cache', () => ({
  fetchGetMonitorCacheInfo: vi.fn().mockResolvedValue({
    error: null,
    data: {
      info: {
        redis_version: '7.0.0',
        tcp_port: 6379,
        connected_clients: 5
      },
      dbSize: 100,
      commandStats: []
    }
  })
}));

// Mock hooks
vi.mock('@sa/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

vi.mock('@/hooks/common/echarts', () => ({
  useEcharts: vi.fn().mockReturnValue({
    domRef: ref(null),
    updateOptions: vi.fn(),
    setOptions: vi.fn()
  })
}));

describe('MonitorCache 组件测试', () => {
  const createWrapper = () => {
    return mount(MonitorCacheVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-switch': { template: '<div class="n-switch"></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-input-number': { template: '<input class="n-input-number" />' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-alert': { template: '<div class="n-alert"></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-descriptions': { template: '<div class="n-descriptions"><slot /></div>' },
          'n-descriptions-item': { template: '<div class="n-descriptions-item"></div>' }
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

    it('应该渲染控制面板', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.control-panel').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('autoRefresh 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.autoRefresh).toBe(false);
    });

    it('refreshInterval 默认值为 30', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.refreshInterval).toBe(30);
    });

    it('refreshTimer 初始为 null', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.refreshTimer.value).toBeNull();
    });

    it('fetchError 初始为 null', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.fetchError.value).toBeNull();
    });
  });

  describe('方法测试', () => {
    it('toggleAutoRefresh 切换自动刷新状态', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.autoRefresh = true;
      instance.toggleAutoRefresh();
      expect(instance.autoRefresh).toBe(false);
    });

    it('updateRefreshInterval 应该更新刷新间隔', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.updateRefreshInterval(60);
      expect(instance.refreshInterval).toBe(60);
    });

    it('updateRefreshInterval 接受 null 值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.updateRefreshInterval(null);
      expect(instance).toBeDefined();
    });
  });

  describe('内存解析测试', () => {
    it('parseMemoryString 应该正确解析内存字符串', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const result = instance.parseMemoryString('100MB');
      expect(result.value).toBe(100);
      expect(result.unit).toBe('MB');
    });

    it('parseMemoryString 空字符串返回默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const result = instance.parseMemoryString('');
      expect(result.value).toBe(0);
    });

    it('parseMemoryString 应该正确计算字节数', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const result = instance.parseMemoryString('1GB');
      expect(result.bytes).toBe(1024 * 1024 * 1024);
    });
  });
});
