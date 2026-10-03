/**
 * PinToggler 组件单元测试
 * @description 固定切换按钮组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PinToggler from '@/components/common/pin-toggler.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('PinToggler 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(PinToggler, {
      props: {
        pin: false,
        ...props
      },
      global: {
        stubs: {
          'button-icon': {
            template: '<div class="button-icon"><slot /></div>',
            props: ['tooltipContent', 'tooltipPlacement', 'zIndex']
          },
          'svg-icon': {
            template: '<span class="svg-icon"></span>',
            props: ['icon']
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 ButtonIcon', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });

    it('渲染 SvgIcon', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('pin 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('pin')).toBe(false);
    });

    it('pin 为 true', () => {
      wrapper = createWrapper({ pin: true });
      expect(wrapper.props('pin')).toBe(true);
    });
  });

  describe('计算属性测试', () => {
    it('icon 计算属性存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.icon).toBeDefined();
    });

    it('pin 为 false 时显示固定图标', () => {
      wrapper = createWrapper({ pin: false });
      expect(wrapper.vm.icon).toBe('mdi-pin');
    });

    it('pin 为 true 时显示取消固定图标', () => {
      wrapper = createWrapper({ pin: true });
      expect(wrapper.vm.icon).toBe('mdi-pin-off');
    });
  });
});
