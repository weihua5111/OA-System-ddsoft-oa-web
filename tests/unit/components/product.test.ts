import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProductIndexVue from '@/views/product/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'title'],
    template: '<div class="n-card"><slot /><slot name="tab" /></div>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type', 'animated'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name'],
    template: '<div class="n-tab-pane"><slot name="tab" /><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'round'],
    template: '<span class="n-tag"><slot /><slot name="icon" /></span>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['align', 'size'],
    template: '<div class="n-space"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock locales
vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('Product 组件测试', () => {
  const createWrapper = () => {
    return mount(ProductIndexVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="tab" /></div>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab-pane': { template: '<div class="n-tab-pane"><slot name="tab" /><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          list: { template: '<div class="product-list"></div>' },
          item: { template: '<div class="product-item"></div>' }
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
      expect(wrapper.find('.product-management-container').exists()).toBe(true);
    });

    it('应该渲染页面标题', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.page-header').exists()).toBe(true);
    });

    it('应该渲染主卡片', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.main-card').exists()).toBe(true);
    });

    it('应该渲染标签页', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-tabs').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('activeTab 初始为 product', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.activeTab).toBe('product');
    });

    it('tabs 应该有 3 个配置', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.tabs.length).toBe(3);
    });

    it('tabs 应该包含正确的名称', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.tabs[0].name).toBe('product');
      expect(instance.tabs[1].name).toBe('item');
      expect(instance.tabs[2].name).toBe('category');
    });
  });

  describe('标签配置测试', () => {
    it('每个 tab 应该有必要的属性', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.tabs.forEach((tab: any) => {
        expect(tab).toHaveProperty('name');
        expect(tab).toHaveProperty('label');
        expect(tab).toHaveProperty('icon');
      });
    });

    it('tab 图标应该是组件', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(typeof instance.tabs[0].icon).toBe('function');
    });
  });

  describe('方法测试', () => {
    it('handleTabChange 应该更新 activeTab', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleTabChange('item');
      expect(instance.activeTab).toBe('item');
    });

    it('handleTabChange 应该调用 router.replace', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleTabChange('category');
      expect(instance.router.replace).toHaveBeenCalled();
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('ProductManagement');
    });
  });

  describe('渲染测试', () => {
    it('页面标题应该包含产品图标', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.page-title').exists()).toBe(true);
    });

    it('应该有标签页内容区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-tab-pane').exists()).toBe(true);
    });
  });
});
