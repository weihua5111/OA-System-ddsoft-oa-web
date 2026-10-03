import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContractIndexVue from '@/views/contract/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title', 'class'],
    template: '<div class="n-card"><slot /><slot name="header" /></div>'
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
  NIcon: {
    name: 'NIcon',
    props: ['component', 'size'],
    template: '<span class="n-icon"></span>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'round'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NButton: {
    name: 'NButton',
    props: ['type'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NResult: {
    name: 'NResult',
    template: '<div class="n-result"></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

describe('Contract 组件测试', () => {
  const createWrapper = () => {
    return mount(ContractIndexVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="header" /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-result': { template: '<div class="n-result"></div>' }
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
      expect(wrapper.find('.contract-home').exists()).toBe(true);
    });

    it('应该渲染页面标题', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.page-header').exists()).toBe(true);
      expect(wrapper.find('.header-title').exists()).toBe(true);
    });

    it('应该渲染功能模块卡片', () => {
      const wrapper = createWrapper();
      expect(wrapper.findAll('.n-card').length).toBeGreaterThanOrEqual(2);
    });

    it('应该渲染合同状态说明区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.status-guide').exists()).toBe(true);
    });
  });

  describe('快捷入口测试', () => {
    it('quickEntries 应该有 4 个入口', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.quickEntries.length).toBe(4);
    });

    it('每个入口应该有必要的属性', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const entry = instance.quickEntries[0];
      expect(entry).toHaveProperty('key');
      expect(entry).toHaveProperty('title');
      expect(entry).toHaveProperty('description');
      expect(entry).toHaveProperty('routeName');
    });

    it('入口应该包含正确的路由名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.quickEntries[0].routeName).toBe('contractdashboard');
      expect(instance.quickEntries[1].routeName).toBe('contractlist');
      expect(instance.quickEntries[2].routeName).toBe('addcontract');
      expect(instance.quickEntries[3].routeName).toBe('contractplan');
    });
  });

  describe('导航功能测试', () => {
    it('navigateTo 应该调用 router.push', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const routerPushSpy = vi.spyOn(instance.router, 'push');
      instance.navigateTo('contractlist');
      expect(routerPushSpy).toHaveBeenCalledWith({ name: 'contractlist' });
    });

    it('navigateTo 应该传递正确的路由名称', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.navigateTo('addcontract');
      expect(instance.router.push).toHaveBeenCalled();
    });
  });

  describe('状态测试', () => {
    it('currentRouteName 应该从 route 获取', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.currentRouteName).toBeDefined();
    });
  });

  describe('卡片渲染测试', () => {
    it('应该渲染 4 个功能卡片', () => {
      const wrapper = createWrapper();
      const cards = wrapper.findAll('.entry-card');
      expect(cards.length).toBe(4);
    });

    it('每个卡片应该有 entry-content', () => {
      const wrapper = createWrapper();
      const cards = wrapper.findAll('.entry-content');
      expect(cards.length).toBe(4);
    });

    it('卡片应该有 icon 和信息区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.findAll('.entry-icon').length).toBe(4);
      expect(wrapper.findAll('.entry-info').length).toBe(4);
    });
  });

  describe('状态说明测试', () => {
    it('应该显示 6 种合同状态', () => {
      const wrapper = createWrapper();
      const statusItems = wrapper.findAll('.status-item');
      expect(statusItems.length).toBe(6);
    });

    it('每个状态项应该有描述', () => {
      const wrapper = createWrapper();
      const statusDescs = wrapper.findAll('.status-desc');
      expect(statusDescs.length).toBe(6);
    });
  });

  describe('交互测试', () => {
    it('点击卡片应该触发导航', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const navigateSpy = vi.spyOn(instance, 'navigateTo');
      const card = wrapper.findAll('.entry-card')[0];
      await card.trigger('click');
      expect(navigateSpy).toHaveBeenCalled();
    });
  });
});
