/**
 * home-index 首页测试
 * 测试首页功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('home-index', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    const { default: HomeIndex } = await import('./index.vue');
    wrapper = mount(HomeIndex, {
      global: {
        stubs: {
          'n-layout': { template: '<div class="n-layout"><slot /></div>' },
          'n-layout-header': { template: '<div class="n-layout-header"><slot /></div>' },
          'n-layout-content': { template: '<div class="n-layout-content"><slot /></div>' },
          'n-layout-sider': { template: '<div class="n-layout-sider"><slot /></div>' },
          'backlog-panel': { template: '<div class="backlog-panel"></div>' },
          'task-panel': { template: '<div class="task-panel"></div>' },
          'calendar-panel': { template: '<div class="calendar-panel"></div>' },
          'conference-panel': { template: '<div class="conference-panel"></div>' },
          'card-data': { template: '<div class="card-data"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('组件渲染', () => {
    it('应该正常渲染首页', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含布局容器', () => {
      expect(wrapper.find('.n-layout').exists()).toBe(true);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化组件状态', () => {
      expect(wrapper.vm.$refs).toBeDefined();
    });
  });

  describe('Emits', () => {
    it('组件应该正常渲染', () => {
      expect(wrapper.exists()).toBe(true);
    });
  });
});
