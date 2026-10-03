import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ServiceIndexVue from '@/views/service/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NGrid: {
    name: 'NGrid',
    props: ['cols'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    template: '<div class="n-gi"><slot /></div>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered', 'title'],
    template: '<div class="n-card"><slot /><slot name="header-extra" /></div>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTab: {
    name: 'NTab',
    props: ['name'],
    template: '<div class="n-tab"><slot /></div>'
  }
}));

describe('Service 组件测试', () => {
  const createWrapper = () => {
    return mount(ServiceIndexVue, {
      global: {
        stubs: {
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-card': { template: '<div class="n-card"><slot /><slot name="header-extra" /></div>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab': { template: '<div class="n-tab"><slot /></div>' },
          'service-list': { template: '<div class="service-list"></div>' },
          'platform-list': { template: '<div class="platform-list"></div>' }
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

    it('应该渲染 n-grid', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-grid').exists()).toBe(true);
    });

    it('应该渲染 n-card', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });
  });

  describe('状态测试', () => {
    it('activeTab 初始为 service', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.activeTab).toBe('service');
    });

    it('tabs 应该有配置', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.tabs).toBeDefined();
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('ServiceManagement');
    });
  });
});
