/**
 * ReloadButton 组件单元测试
 * @description 重新加载按钮组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReloadButton from '@/components/common/reload-button.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/components/common/ButtonIcon/index.vue', () => ({
  default: {
    name: 'ButtonIcon',
    props: ['tooltipContent', 'tooltipPlacement'],
    template: '<button class="button-icon"><slot /></button>'
  }
}));

describe('ReloadButton 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ReloadButton, {
      props,
      global: {
        stubs: {
          'icon-ant-design-reload-outlined': {
            name: 'IconAntDesignReloadOutlined',
            template: '<span class="icon-reload"></span>'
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

    it('包含按钮图标组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });

    it('包含刷新图标', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.icon-reload').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 loading 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 loading 属性', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });

    it('loading 为 true 时图标添加旋转动画类', () => {
      wrapper = createWrapper({ loading: true });
      const icon = wrapper.find('.icon-reload');
      expect(icon.classes()).toContain('animate-spin');
      expect(icon.classes()).toContain('animate-duration-750');
    });

    it('loading 为 false 时图标无旋转动画类', () => {
      wrapper = createWrapper({ loading: false });
      const icon = wrapper.find('.icon-reload');
      expect(icon.classes()).not.toContain('animate-spin');
    });
  });

  describe('工具提示测试', () => {
    it('包含工具提示文本', () => {
      wrapper = createWrapper();
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      expect(buttonIcon.props('tooltipContent')).toBe('icon.reload');
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
