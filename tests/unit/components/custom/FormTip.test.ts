/**
 * FormTip 组件单元测试
 * @description 表单提示组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FormTip from '@/components/custom/form-tip.vue';

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: {
    name: 'SvgIcon',
    props: ['icon'],
    template: '<span class="svg-icon" :class="icon"></span>'
  }
}));

describe('FormTip 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(FormTip, {
      props: {
        content: '这是一条提示信息',
        ...props
      },
      global: {
        stubs: {
          'n-tooltip': {
            name: 'NTooltip',
            props: ['trigger'],
            template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
          }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('包含提示图标', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });

    it('提示图标使用正确的图标', () => {
      wrapper = createWrapper();
      const svgIcon = wrapper.find('.svg-icon');
      expect(svgIcon.classes()).toContain('ph:warning-circle-bold');
    });

    it('提示图标可点击', () => {
      wrapper = createWrapper();
      const trigger = wrapper.find('.cursor-pointer');
      expect(trigger.exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('content 是必需的', () => {
      wrapper = createWrapper({ content: '测试内容' });
      expect(wrapper.props('content')).toBe('测试内容');
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受自定义提示内容', () => {
      wrapper = createWrapper({ content: '自定义提示内容' });
      expect(wrapper.props('content')).toBe('自定义提示内容');
    });

    it('接受空内容', () => {
      wrapper = createWrapper({ content: '' });
      expect(wrapper.props('content')).toBe('');
    });

    it('接受长文本内容', () => {
      const longContent = '这是一条非常长的提示信息，用于测试长文本的显示效果。可能会换行显示。';
      wrapper = createWrapper({ content: longContent });
      expect(wrapper.props('content')).toBe(longContent);
    });

    it('接受多行文本内容', () => {
      const multilineContent = '第一行内容\n第二行内容\n第三行内容';
      wrapper = createWrapper({ content: multilineContent });
      expect(wrapper.props('content')).toBe(multilineContent);
    });
  });

  describe('Tooltip 渲染测试', () => {
    it('使用 NTooltip 组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-tooltip').exists()).toBe(true);
    });

    it('Tooltip trigger 设为 hover', () => {
      wrapper = createWrapper();
      const tooltip = wrapper.findComponent({ name: 'NTooltip' });
      expect(tooltip.props('trigger')).toBe('hover');
    });

    it('提示内容在 tooltip 插槽中', () => {
      wrapper = createWrapper({ content: '测试提示' });
      const tooltip = wrapper.findComponent({ name: 'NTooltip' });
      const defaultSlot = tooltip.find('span');
      expect(defaultSlot.exists()).toBe(true);
    });

    it('多行内容正确保留空白', () => {
      wrapper = createWrapper({ content: '第一行\n第二行' });
      const tooltip = wrapper.findComponent({ name: 'NTooltip' });
      const span = tooltip.find('span');
      expect(span.classes()).toContain('whitespace-pre-wrap');
    });
  });

  describe('样式测试', () => {
    it('触发区域可点击', () => {
      wrapper = createWrapper();
      const trigger = wrapper.find('.cursor-pointer');
      expect(trigger.classes()).toContain('cursor-pointer');
    });

    it('图标右侧有内边距', () => {
      wrapper = createWrapper();
      const trigger = wrapper.find('.pr-3px');
      expect(trigger.exists()).toBe(true);
    });

    it('图标字号为 15px', () => {
      wrapper = createWrapper();
      const svgIcon = wrapper.find('.svg-icon');
      expect(svgIcon.classes()).toContain('text-15px');
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
