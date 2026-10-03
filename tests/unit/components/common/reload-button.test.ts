/**
 * ReloadButton 组件单元测试
 * @description 刷新按钮组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReloadButton from '@/components/common/reload-button.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/components/custom/button-icon.vue', () => ({
  default: { name: 'ButtonIcon', template: '<div class="button-icon"><slot /></div>' }
}));

describe('ReloadButton 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ReloadButton, {
      props: {
        loading: false,
        ...props
      },
      global: {
        stubs: {
          'button-icon': {
            template: '<div class="button-icon"><slot /></div>',
            props: ['tooltipContent']
          },
          'icon-ant-design-reload-outlined': {
            template: '<span class="reload-icon"></span>',
            props: ['class']
          }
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
    it('组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 ButtonIcon', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });

    it('渲染重载图标', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.reload-icon').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('loading 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
    });

    it('loading 设置为 true', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });
  });

  describe('图标样式', () => {
    it('非加载状态无旋转动画', () => {
      wrapper = createWrapper({ loading: false });
      const icon = wrapper.find('.reload-icon');
      expect(icon.classes()).not.toContain('animate-spin');
    });

    it('加载状态有旋转动画', () => {
      wrapper = createWrapper({ loading: true });
      const icon = wrapper.find('.reload-icon');
      expect(icon.classes()).toContain('animate-spin');
    });

    it('加载状态动画时长类', () => {
      wrapper = createWrapper({ loading: true });
      const icon = wrapper.find('.reload-icon');
      expect(icon.classes()).toContain('animate-duration-750');
    });
  });

  describe('边界条件', () => {
    it('loading 为 false 时图标不旋转', () => {
      wrapper = createWrapper({ loading: false });
      expect(wrapper.props('loading')).toBe(false);
    });

    it('loading 切换', () => {
      wrapper = createWrapper({ loading: false });
      wrapper.setProps({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });
  });
});
