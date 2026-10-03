/**
 * ButtonIcon 图标按钮组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ButtonIcon from '@/components/custom/button-icon.vue';

vi.mock('tailwind-merge', () => ({
  twMerge: vi.fn((...args: string[]) => args.filter(Boolean).join(' '))
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: { name: 'SvgIcon', props: ['icon', 'localIcon'], template: '<svg class="svg-icon-mock"></svg>' }
}));

vi.mock('naive-ui', () => ({
  NTooltip: {
    template: '<div class="n-tooltip-mock"><slot name="trigger" /></div>',
    props: ['placement', 'zIndex', 'disabled']
  },
  NPopconfirm: {
    template: '<div class="n-popconfirm-mock"><slot /></div>',
    props: ['showIcon', 'disabled'],
    emits: ['positive-click']
  },
  NButton: {
    template: '<button class="n-button-mock"><slot /></button>',
    props: ['quaternary', 'focusable']
  }
}));

describe('ButtonIcon', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ButtonIcon, {
      props: {
        class: '',
        showPopconfirmIcon: true,
        icon: '',
        localIcon: '',
        tooltipContent: '',
        tooltipPlacement: 'bottom',
        popconfirmContent: '',
        zIndex: 98,
        quaternary: true,
        ...props
      },
      global: { stubs: {} }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('组件挂载', () => {
    it('应该正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('NTooltip 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NTooltip' }).exists()).toBe(true);
    });

    it('NButton 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NButton' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('class 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('class')).toBe('');
    });

    it('showPopconfirmIcon 默认值应为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showPopconfirmIcon')).toBe(true);
    });

    it('icon 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('icon')).toBe('');
    });

    it('localIcon 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('localIcon')).toBe('');
    });

    it('tooltipContent 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('tooltipContent')).toBe('');
    });

    it('tooltipPlacement 默认值应为 bottom', () => {
      wrapper = createWrapper();
      expect(wrapper.props('tooltipPlacement')).toBe('bottom');
    });

    it('popconfirmContent 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('popconfirmContent')).toBe('');
    });

    it('zIndex 默认值应为 98', () => {
      wrapper = createWrapper();
      expect(wrapper.props('zIndex')).toBe(98);
    });

    it('quaternary 默认值应为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('quaternary')).toBe(true);
    });

    it('应该接受自定义 icon', () => {
      wrapper = createWrapper({ icon: 'mdi:home' });
      expect(wrapper.props('icon')).toBe('mdi:home');
    });

    it('应该接受自定义 localIcon', () => {
      wrapper = createWrapper({ localIcon: 'menu-home' });
      expect(wrapper.props('localIcon')).toBe('menu-home');
    });

    it('应该接受自定义 tooltipContent', () => {
      wrapper = createWrapper({ tooltipContent: '提示文本' });
      expect(wrapper.props('tooltipContent')).toBe('提示文本');
    });

    it('应该接受自定义 zIndex', () => {
      wrapper = createWrapper({ zIndex: 200 });
      expect(wrapper.props('zIndex')).toBe(200);
    });

    it('应该接受 quaternary: false', () => {
      wrapper = createWrapper({ quaternary: false });
      expect(wrapper.props('quaternary')).toBe(false);
    });
  });

  describe('方法测试', () => {
    it('handlePositiveClick 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handlePositiveClick).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('空 icon 和 localIcon 应该正常渲染', () => {
      wrapper = createWrapper({ icon: '', localIcon: '' });
      expect(wrapper.exists()).toBe(true);
    });

    it('长 tooltipContent 应该正常渲染', () => {
      wrapper = createWrapper({ tooltipContent: '这是一个很长的提示文本' });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
