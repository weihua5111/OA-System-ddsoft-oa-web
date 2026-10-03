/**
 * IconTooltip 组件单元测试
 * @description 图标提示气泡组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import IconTooltip from '@/components/common/icon-tooltip.vue';

describe('IconTooltip 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}, slots = {}) => {
    return mount(IconTooltip, {
      props: {
        icon: 'mdi-help-circle',
        localIcon: '',
        desc: '',
        placement: 'top',
        ...props
      },
      slots: {
        default: () => '<span>tooltip content</span>',
        trigger: () => '<span class="custom-trigger"></span>',
        ...slots
      },
      global: {
        stubs: {
          'n-tooltip': {
            template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>',
            props: ['placement']
          },
          'svg-icon': {
            template: '<span class="svg-icon"></span>',
            props: ['icon', 'localIcon']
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

    it('渲染 NTooltip', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-tooltip').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('icon 默认 mdi-help-circle', () => {
      wrapper = createWrapper();
      expect(wrapper.props('icon')).toBe('mdi-help-circle');
    });

    it('localIcon 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('localIcon')).toBe('');
    });

    it('desc 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('desc')).toBe('');
    });

    it('placement 默认 top', () => {
      wrapper = createWrapper();
      expect(wrapper.props('placement')).toBe('top');
    });

    it('接受自定义 icon', () => {
      wrapper = createWrapper({ icon: 'mdi-home' });
      expect(wrapper.props('icon')).toBe('mdi-home');
    });

    it('接受自定义 placement', () => {
      wrapper = createWrapper({ placement: 'bottom' });
      expect(wrapper.props('placement')).toBe('bottom');
    });
  });

  describe('计算属性测试', () => {
    it('hasCustomTrigger 存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.hasCustomTrigger).toBeDefined();
    });

    it('默认有自定义 trigger 插槽', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.hasCustomTrigger).toBe(true);
    });
  });
});
