/**
 * SvgIcon 组件单元测试
 * @description SVG图标组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SvgIcon from '@/components/custom/svg-icon.vue';

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('SvgIcon 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(SvgIcon, {
      props: {
        icon: '',
        localIcon: '',
        ...props
      },
      global: {
        stubs: {}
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
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('本地图标渲染', () => {
      wrapper = createWrapper({ localIcon: 'home' });
      expect(wrapper.find('svg').exists()).toBe(true);
    });

    it('Iconify图标渲染', () => {
      wrapper = createWrapper({ icon: 'mdi:home' });
      expect(wrapper.find('.icon').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('icon')).toBe('');
      expect(wrapper.props('localIcon')).toBe('');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        icon: 'mdi:user',
        localIcon: 'user'
      });
      expect(wrapper.props('icon')).toBe('mdi:user');
      expect(wrapper.props('localIcon')).toBe('user');
    });
  });

  describe('边界条件', () => {
    it('无图标时显示本地图标', () => {
      wrapper = createWrapper({ localIcon: 'no-icon' });
      const vm = wrapper.vm as any;
      expect(vm.renderLocalIcon).toBe(true);
    });
  });
});
