/**
 * Icon 图标组件 单元测试
 * @description 基于 iconify 的统一图标渲染组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Icon from '@/components/common/Icon.vue';

vi.mock('@iconify/vue', () => ({
  Icon: {
    name: 'Icon',
    props: ['icon'],
    template: '<span class="iconify-icon">{{ icon }}</span>'
  }
}));

describe('Icon 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(Icon, {
      props: {
        icon: '',
        ...props
      },
      global: {
        stubs: {}
      }
    });
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('icon 默认值为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('icon')).toBe('');
    });
  });

  describe('Props 验证', () => {
    it('接受 icon prop', () => {
      wrapper = createWrapper({ icon: 'material-symbols:add' });
      expect(wrapper.props('icon')).toBe('material-symbols:add');
    });

    it('接受任意 iconify 格式的图标名', () => {
      wrapper = createWrapper({ icon: 'ep:user' });
      expect(wrapper.props('icon')).toBe('ep:user');
    });

    it('接受带 collection 的图标名', () => {
      wrapper = createWrapper({ icon: 'mdi:home' });
      expect(wrapper.props('icon')).toBe('mdi:home');
    });

    it('接受空字符串', () => {
      wrapper = createWrapper({ icon: '' });
      expect(wrapper.props('icon')).toBe('');
    });
  });

  describe('条件渲染测试', () => {
    it('icon 为空时不渲染 Icon 组件', () => {
      wrapper = createWrapper({ icon: '' });
      expect(wrapper.find('.iconify-icon').exists()).toBe(false);
    });

    it('icon 有值时渲染 Icon 组件', () => {
      wrapper = createWrapper({ icon: 'material-symbols:add' });
      expect(wrapper.find('.iconify-icon').exists()).toBe(true);
    });

    it('icon 有值时显示图标名称', () => {
      wrapper = createWrapper({ icon: 'material-symbols:home' });
      expect(wrapper.find('.iconify-icon').text()).toBe('material-symbols:home');
    });
  });

  describe('边界场景', () => {
    it('多次更新 icon prop', async () => {
      wrapper = createWrapper({ icon: 'mdi:home' });
      await wrapper.setProps({ icon: 'mdi:user' });
      expect(wrapper.props('icon')).toBe('mdi:user');
    });

    it('组件可以正常销毁', () => {
      wrapper = createWrapper({ icon: 'material-symbols:menu' });
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
