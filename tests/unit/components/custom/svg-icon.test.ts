/**
 * SvgIcon SVG图标组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SvgIcon from '@/components/custom/svg-icon.vue';

vi.mock('@iconify/vue', () => ({
  Icon: {
    name: 'Icon',
    props: ['icon'],
    template: '<span class="iconify-mock">{{ icon }}</span>'
  }
}));

describe('SvgIcon', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(SvgIcon, {
      props: { icon: '', localIcon: '', ...props },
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
  });

  describe('Props 验证', () => {
    it('icon 默认值应为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('icon')).toBe('');
    });

    it('localIcon 默认值应为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('localIcon')).toBe('');
    });

    it('应该接受 icon 属性', () => {
      wrapper = createWrapper({ icon: 'mdi:home' });
      expect(wrapper.props('icon')).toBe('mdi:home');
    });

    it('应该接受 localIcon 属性', () => {
      wrapper = createWrapper({ localIcon: 'menu-home' });
      expect(wrapper.props('localIcon')).toBe('menu-home');
    });
  });

  describe('symbolId 计算', () => {
    it('当有 localIcon 时 symbolId 格式正确', () => {
      wrapper = createWrapper({ localIcon: 'menu-user' });
      const vm = wrapper.vm as any;
      expect(vm.symbolId).toMatch(/^#.*menu-user$/);
    });

    it('无 localIcon 时使用默认 no-icon', () => {
      wrapper = createWrapper({ icon: '' });
      const vm = wrapper.vm as any;
      expect(vm.symbolId).toMatch(/no-icon/);
    });
  });

  describe('渲染模式', () => {
    it('无 icon 和 localIcon 时渲染本地 SVG', () => {
      wrapper = createWrapper({ icon: '', localIcon: '' });
      const vm = wrapper.vm as any;
      const renderLocalIcon = vm.renderLocalIcon;
      expect(renderLocalIcon).toBeTruthy();
      expect(wrapper.find('svg').exists()).toBe(true);
    });

    it('仅有 localIcon 时渲染本地 SVG', () => {
      wrapper = createWrapper({ localIcon: 'menu-home' });
      const vm = wrapper.vm as any;
      const renderLocalIcon = vm.renderLocalIcon;
      expect(renderLocalIcon).toBeTruthy();
      expect(wrapper.find('svg').exists()).toBe(true);
    });

    it('仅有 icon 时渲染 iconify 图标', () => {
      wrapper = createWrapper({ icon: 'mdi:home' });
      const vm = wrapper.vm as any;
      const renderLocalIcon = vm.renderLocalIcon;
      expect(renderLocalIcon).toBeFalsy();
      expect(wrapper.find('.iconify-mock').exists()).toBe(true);
    });

    it('同时有 icon 和 localIcon 时优先渲染本地 SVG', () => {
      wrapper = createWrapper({ icon: 'mdi:home', localIcon: 'menu-home' });
      const vm = wrapper.vm as any;
      const renderLocalIcon = vm.renderLocalIcon;
      expect(renderLocalIcon).toBeTruthy();
      expect(wrapper.find('svg').exists()).toBe(true);
    });
  });

  describe('SVG 元素属性', () => {
    it('SVG 元素应包含 aria-hidden', () => {
      wrapper = createWrapper({ localIcon: 'menu-home' });
      const svg = wrapper.find('svg');
      expect(svg.attributes('aria-hidden')).toBe('true');
    });

    it('SVG 元素应包含 use 元素', () => {
      wrapper = createWrapper({ localIcon: 'menu-home' });
      expect(wrapper.find('use').exists()).toBe(true);
    });
  });

  describe('bindAttrs 计算', () => {
    it('bindAttrs 应返回 class 和 style', () => {
      wrapper = createWrapper({ localIcon: 'menu-home' });
      const vm = wrapper.vm as any;
      expect(vm.bindAttrs).toHaveProperty('class');
      expect(vm.bindAttrs).toHaveProperty('style');
    });
  });

  describe('边界条件', () => {
    it('空字符串 icon 和 localIcon', () => {
      wrapper = createWrapper({ icon: '', localIcon: '' });
      expect(wrapper.exists()).toBe(true);
    });

    it('特殊字符 localIcon', () => {
      wrapper = createWrapper({ localIcon: 'icon-with-dash_underscore' });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
