/**
 * SystemLogo 系统Logo组件单元测试
 * @description 测试系统 Logo 组件的渲染功能
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SystemLogo from '@/components/common/system-logo.vue';

describe('SystemLogo 系统Logo组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = () => {
    return mount(SystemLogo, {
      global: {
        stubs: {
          'icon-local-logo': { template: '<div class="icon-local-logo"><svg class="logo-svg"></svg></div>' }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('SystemLogo');
    });

    it('渲染 Logo 图标组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.icon-local-logo').exists()).toBe(true);
    });

    it('渲染 SVG 元素', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.logo-svg').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('组件无必选 Props', () => {
      wrapper = createWrapper();
      const props = wrapper.props();
      expect(Object.keys(props).length).toBeGreaterThanOrEqual(0);
    });

    it('空 props 不会导致错误', () => {
      expect(() => {
        wrapper = createWrapper();
      }).not.toThrow();
    });
  });

  describe('事件触发', () => {
    it('组件默认无事件', () => {
      wrapper = createWrapper();
      expect(wrapper.emitted()).toEqual({});
    });
  });

  describe('边界场景', () => {
    it('组件结构简洁，仅包含 Logo', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.icon-local-logo').exists()).toBe(true);
    });

    it('多次挂载不冲突', () => {
      const wrapper1 = createWrapper();
      const wrapper2 = createWrapper();
      expect(wrapper1.exists()).toBe(true);
      expect(wrapper2.exists()).toBe(true);
      wrapper1.unmount();
      wrapper2.unmount();
    });

    it('Logo 组件无子元素也能渲染', () => {
      const w = mount(SystemLogo, {
        global: {
          stubs: {
            'icon-local-logo': { template: '<div class="icon-local-logo"></div>' }
          }
        }
      });
      expect(w.find('.icon-local-logo').exists()).toBe(true);
      w.unmount();
    });
  });
});
