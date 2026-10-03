/**
 * hhy-index 浩宇航页面测试
 * 测试浩宇航主页面功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    })
  };
});

describe('hhy-index', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    const { default: HhyIndex } = await import('./index.vue');
    wrapper = mount(HhyIndex, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-avatar': { template: '<div class="n-avatar"></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'router-view': { template: '<div class="router-view"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('状态初始化', () => {
    it('应该初始化活动导航为 app', () => {
      expect(wrapper.vm.activeNav).toBe('app');
    });

    it('应该初始化用户信息', () => {
      expect(wrapper.vm.userInfo).toBeDefined();
      expect(wrapper.vm.userInfo.name).toBe('开发者');
    });

    it('应该初始化导航菜单', () => {
      expect(wrapper.vm.navMenu).toBeDefined();
      expect(wrapper.vm.navMenu.length).toBeGreaterThan(0);
    });
  });

  describe('导航菜单', () => {
    it('应该包含应用市场菜单项', () => {
      const appMenu = wrapper.vm.navMenu.find(item => item.key === 'app');
      expect(appMenu).toBeDefined();
      expect(appMenu.label).toBe('应用市场');
    });

    it('应该包含表单市场菜单项', () => {
      const formMenu = wrapper.vm.navMenu.find(item => item.key === 'form');
      expect(formMenu).toBeDefined();
      expect(formMenu.label).toBe('表单市场');
    });

    it('应该包含流程市场菜单项', () => {
      const processMenu = wrapper.vm.navMenu.find(item => item.key === 'process');
      expect(processMenu).toBeDefined();
      expect(processMenu.label).toBe('流程市场');
    });
  });

  describe('导航切换', () => {
    it('应该能切换到应用市场', async () => {
      await wrapper.vm.handleNavChange('app');
      expect(wrapper.vm.activeNav).toBe('app');
    });

    it('应该能切换到表单市场', async () => {
      await wrapper.vm.handleNavChange('form');
      expect(wrapper.vm.activeNav).toBe('form');
    });

    it('应该能切换到流程市场', async () => {
      await wrapper.vm.handleNavChange('process');
      expect(wrapper.vm.activeNav).toBe('process');
    });
  });

  describe('用户信息', () => {
    it('应该显示用户名称', () => {
      expect(wrapper.vm.userInfo.name).toBe('开发者');
    });

    it('应该显示应用数量', () => {
      expect(wrapper.vm.userInfo.appCount).toBeGreaterThanOrEqual(0);
    });

    it('应该显示收藏数量', () => {
      expect(wrapper.vm.userInfo.favoriteCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Emits', () => {
    it('组件应该正常渲染', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含用户信息区域', () => {
      expect(wrapper.find('.user-info').exists()).toBe(true);
    });

    it('应该包含导航菜单区域', () => {
      expect(wrapper.find('.nav-menu').exists()).toBe(true);
    });

    it('应该包含内容区域', () => {
      expect(wrapper.find('.hhy-content').exists()).toBe(true);
    });
  });
});
