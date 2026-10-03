/**
 * IconTooltip 图标提示组件单元测试
 * @description 测试图标提示组件的自定义触发器和描述文本功能
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import IconTooltip from '@/components/common/icon-tooltip.vue';

describe('IconTooltip 图标提示组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}, slots = {}) => {
    return mount(IconTooltip, {
      props: {
        icon: 'mdi-help-circle',
        localIcon: '',
        desc: 'Help description',
        placement: 'top',
        ...props
      },
      slots,
      global: {
        stubs: {
          'n-tooltip': {
            template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>',
            props: ['placement']
          },
          'svg-icon': {
            template: '<span class="svg-icon">{{ icon }}{{ localIcon }}</span>',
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

  describe('渲染测试', () => {
    it('组件正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 NTooltip 组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-tooltip').exists()).toBe(true);
    });

    it('渲染 SvgIcon 图标', () => {
      wrapper = createWrapper({ icon: 'mdi-help' });
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('IconTooltip');
    });

    it('光标样式为 pointer', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.cursor-pointer').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 icon', () => {
      wrapper = createWrapper();
      expect(wrapper.props('icon')).toBe('mdi-help-circle');
    });

    it('默认 localIcon 为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('localIcon')).toBe('');
    });

    it('默认 desc', () => {
      wrapper = createWrapper();
      expect(wrapper.props('desc')).toBe('Help description');
    });

    it('默认 placement 为 top', () => {
      wrapper = createWrapper();
      expect(wrapper.props('placement')).toBe('top');
    });

    it('自定义 icon', () => {
      wrapper = createWrapper({ icon: 'mdi-information' });
      expect(wrapper.props('icon')).toBe('mdi-information');
    });

    it('自定义 localIcon', () => {
      wrapper = createWrapper({ icon: '', localIcon: 'help' });
      expect(wrapper.props('localIcon')).toBe('help');
    });

    it('自定义 desc', () => {
      wrapper = createWrapper({ desc: 'Custom description' });
      expect(wrapper.props('desc')).toBe('Custom description');
    });

    it('自定义 placement', () => {
      wrapper = createWrapper({ placement: 'bottom' });
      expect(wrapper.props('placement')).toBe('bottom');
    });
  });

  describe('hasCustomTrigger 计算属性', () => {
    it('无自定义触发器时为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.hasCustomTrigger).toBe(false);
    });

    it('有自定义触发器插槽时为 true', () => {
      wrapper = createWrapper({}, { trigger: '<span>Custom</span>' });
      expect(wrapper.vm.hasCustomTrigger).toBe(true);
    });
  });

  describe('插槽测试', () => {
    it('默认插槽渲染描述文本', () => {
      wrapper = createWrapper({ desc: 'Test desc' });
      expect(wrapper.text()).toContain('Test desc');
    });

    it('自定义 trigger 插槽渲染', () => {
      wrapper = createWrapper({}, { trigger: '<button id="custom-trigger">Click me</button>' });
      expect(wrapper.find('#custom-trigger').exists()).toBe(true);
    });

    it('默认插槽可覆盖描述', () => {
      wrapper = createWrapper({ desc: 'Prop desc' }, { default: '<span class="slot-desc">Slot desc</span>' });
      expect(wrapper.find('.slot-desc').exists()).toBe(true);
    });
  });

  describe('边界场景', () => {
    it('placement=left 正确传递', () => {
      wrapper = createWrapper({ placement: 'left' });
      expect(wrapper.props('placement')).toBe('left');
    });

    it('placement=right 正确传递', () => {
      wrapper = createWrapper({ placement: 'right' });
      expect(wrapper.props('placement')).toBe('right');
    });

    it('placement=bottom 正确传递', () => {
      wrapper = createWrapper({ placement: 'bottom' });
      expect(wrapper.props('placement')).toBe('bottom');
    });

    it('空 desc 时不渲染 span', () => {
      wrapper = createWrapper({ desc: '' });
      expect(wrapper.text()).toBe('');
    });

    it('trigger 和 icon 同时存在时，trigger 优先', () => {
      wrapper = createWrapper({ icon: 'mdi-help' }, { trigger: '<button>Trigger</button>' });
      expect(wrapper.find('button').exists()).toBe(true);
    });
  });
});
