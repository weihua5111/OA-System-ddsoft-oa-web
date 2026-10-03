/**
 * MenuToggler 组件单元测试
 * @description 菜单折叠切换按钮组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MenuToggler from '@/components/common/menu-toggler.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('MenuToggler 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(MenuToggler, {
      props: {
        collapsed: false,
        arrowIcon: false,
        zIndex: 98,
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
    it('collapsed 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('collapsed')).toBe(false);
    });

    it('arrowIcon 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('arrowIcon')).toBe(false);
    });

    it('zIndex 默认 98', () => {
      wrapper = createWrapper();
      expect(wrapper.props('zIndex')).toBe(98);
    });

    it('接受 collapsed 为 true', () => {
      wrapper = createWrapper({ collapsed: true });
      expect(wrapper.props('collapsed')).toBe(true);
    });

    it('接受 arrowIcon 为 true', () => {
      wrapper = createWrapper({ arrowIcon: true });
      expect(wrapper.props('arrowIcon')).toBe(true);
    });
  });

  describe('计算属性测试', () => {
    it('icon 计算属性存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.icon).toBeDefined();
    });

    it('collapsed 为 false 且 arrowIcon 为 false 时使用菜单折叠图标', () => {
      wrapper = createWrapper({ collapsed: false, arrowIcon: false });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-left');
    });

    it('collapsed 为 true 且 arrowIcon 为 false 时使用菜单展开图标', () => {
      wrapper = createWrapper({ collapsed: true, arrowIcon: false });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-right');
    });

    it('collapsed 为 false 且 arrowIcon 为 true 时使用箭头折叠图标', () => {
      wrapper = createWrapper({ collapsed: false, arrowIcon: true });
      expect(wrapper.vm.icon).toBe('ph-caret-double-left-bold');
    });

    it('collapsed 为 true 且 arrowIcon 为 true 时使用箭头展开图标', () => {
      wrapper = createWrapper({ collapsed: true, arrowIcon: true });
      expect(wrapper.vm.icon).toBe('ph-caret-double-right-bold');
    });
  });
});
