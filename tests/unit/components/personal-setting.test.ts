import { computed, nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PersonalSettingVue from '@/views/personal-setting/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered'],
    template: '<div class="n-card"><slot /><slot name="header" /></div>'
  },
  NMenu: {
    name: 'NMenu',
    props: ['value', 'options', 'indent', 'root-indent'],
    template: '<div class="n-menu"><slot /></div>'
  },
  NScrollbar: {
    name: 'NScrollbar',
    props: ['class'],
    template: '<div class="n-scrollbar"><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['align'],
    template: '<div class="n-space"><slot /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  }
}));

// Mock locales
vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('PersonalSetting 组件测试', () => {
  const createWrapper = () => {
    return mount(PersonalSettingVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="header" /></div>' },
          'n-menu': { template: '<div class="n-menu"><slot /></div>' },
          'n-scrollbar': { template: '<div class="n-scrollbar"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'system-setting': { template: '<div class="system-setting"></div>' },
          'basics-setting': { template: '<div class="basics-setting"></div>' },
          'url-setting': { template: '<div class="url-setting"></div>' },
          'process-setting': { template: '<div class="process-setting"></div>' },
          'task-setting': { template: '<div class="task-setting"></div>' },
          'clock-setting': { template: '<div class="clock-setting"></div>' },
          'demo-mode-setting': { template: '<div class="demo-mode-setting"></div>' },
          'style-setting': { template: '<div class="style-setting"></div>' },
          'app-classify-setting': { template: '<div class="app-classify-setting"></div>' },
          'major-app-setting': { template: '<div class="major-app-setting"></div>' },
          'quickly-app-setting': { template: '<div class="quickly-app-setting"></div>' },
          'menu-tab-setting': { template: '<div class="menu-tab-setting"></div>' },
          'add-business-setting': { template: '<div class="add-business-setting"></div>' },
          'carousel-setting': { template: '<div class="carousel-setting"></div>' },
          'system-backend-setting': { template: '<div class="system-backend-setting"></div>' },
          'market-config-setting': { template: '<div class="market-config-setting"></div>' },
          'project-setting': { template: '<div class="project-setting"></div>' },
          'flow-setting': { template: '<div class="flow-setting"></div>' }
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

    it('应该渲染左侧菜单', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-menu').exists()).toBe(true);
    });

    it('应该渲染右侧内容区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-scrollbar').exists()).toBe(true);
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('PersonalSetting');
    });
  });

  describe('菜单选项测试', () => {
    it('menuOptions 应该有多个选项', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.menuOptions.length).toBeGreaterThan(10);
    });

    it('每个菜单选项应该有必要的属性', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.menuOptions.forEach((option: any) => {
        expect(option).toHaveProperty('label');
        expect(option).toHaveProperty('key');
      });
    });

    it('菜单选项应该包含系统设置', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const systemOption = instance.menuOptions.find((opt: any) => opt.key === 'system');
      expect(systemOption).toBeDefined();
    });
  });

  describe('组件映射测试', () => {
    it('componentMap 应该包含所有设置组件', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Object.keys(instance.componentMap).length).toBeGreaterThan(10);
    });

    it('componentMap 应该有 system 键', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.componentMap.system).toBeDefined();
    });

    it('componentMap.system 应该是 SystemSetting', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.componentMap.system.name).toBe('SystemSetting');
    });
  });

  describe('状态测试', () => {
    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('activeKey 应该从路由获取默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.activeKey).toBeDefined();
    });
  });

  describe('currentComponent 测试', () => {
    it('currentComponent 应该返回对应的组件', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.currentComponent).toBeDefined();
    });

    it('未知 key 应该返回默认组件', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.currentComponent.name).toBe('SystemSetting');
    });
  });
});
