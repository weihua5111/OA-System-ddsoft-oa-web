/**
 * MenuToggler 菜单切换组件单元测试
 * @description 测试侧边栏菜单折叠切换按钮的图标和提示文本
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MenuToggler from '@/components/common/menu-toggler.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('MenuToggler 菜单切换组件测试', () => {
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
            template: '<button class="button-icon" :style="{ zIndex }"><slot /></button>',
            props: ['tooltipContent', 'tooltipPlacement', 'zIndex']
          },
          'svg-icon': { template: '<span class="svg-icon">{{ icon }}</span>', props: ['icon'] }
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

    it('渲染 ButtonIcon 组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });

    it('渲染 SvgIcon 图标', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('MenuToggler');
    });
  });

  describe('Props 验证', () => {
    it('默认 collapsed 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('collapsed')).toBe(false);
    });

    it('默认 arrowIcon 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('arrowIcon')).toBe(false);
    });

    it('默认 zIndex 为 98', () => {
      wrapper = createWrapper();
      expect(wrapper.props('zIndex')).toBe(98);
    });

    it('collapsed=true 正确接收', () => {
      wrapper = createWrapper({ collapsed: true });
      expect(wrapper.props('collapsed')).toBe(true);
    });

    it('arrowIcon=true 正确接收', () => {
      wrapper = createWrapper({ arrowIcon: true });
      expect(wrapper.props('arrowIcon')).toBe(true);
    });

    it('自定义 zIndex', () => {
      wrapper = createWrapper({ zIndex: 200 });
      expect(wrapper.props('zIndex')).toBe(200);
    });
  });

  describe('图标计算', () => {
    it('collapsed=false, arrowIcon=false 显示菜单折叠图标（左）', () => {
      wrapper = createWrapper({ collapsed: false, arrowIcon: false });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-left');
    });

    it('collapsed=true, arrowIcon=false 显示菜单折叠图标（右）', () => {
      wrapper = createWrapper({ collapsed: true, arrowIcon: false });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-right');
    });

    it('collapsed=false, arrowIcon=true 显示双箭头图标（左）', () => {
      wrapper = createWrapper({ collapsed: false, arrowIcon: true });
      expect(wrapper.vm.icon).toBe('ph-caret-double-left-bold');
    });

    it('collapsed=true, arrowIcon=true 显示双箭头图标（右）', () => {
      wrapper = createWrapper({ collapsed: true, arrowIcon: true });
      expect(wrapper.vm.icon).toBe('ph-caret-double-right-bold');
    });
  });

  describe('Tooltip 内容', () => {
    it('collapsed=false 时 tooltip 为"展开"', () => {
      wrapper = createWrapper({ collapsed: false });
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.props('tooltipContent')).toBe('icon.expand');
    });

    it('collapsed=true 时 tooltip 为"收起"', () => {
      wrapper = createWrapper({ collapsed: true });
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.props('tooltipContent')).toBe('icon.collapse');
    });

    it('tooltipPlacement 为 bottom-start', () => {
      wrapper = createWrapper();
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.props('tooltipPlacement')).toBe('bottom-start');
    });
  });

  describe('zIndex 传递', () => {
    it('zIndex 正确传递到 ButtonIcon', () => {
      wrapper = createWrapper({ zIndex: 100 });
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.props('zIndex')).toBe(100);
    });

    it('默认 zIndex=98 正确传递', () => {
      wrapper = createWrapper();
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.props('zIndex')).toBe(98);
    });
  });

  describe('边界场景', () => {
    it('collapsed 状态切换', async () => {
      wrapper = createWrapper({ collapsed: false });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-left');

      await wrapper.setProps({ collapsed: true });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-right');
    });

    it('arrowIcon 切换保持 collapsed 状态', () => {
      wrapper = createWrapper({ collapsed: true, arrowIcon: false });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-right');

      wrapper = createWrapper({ collapsed: true, arrowIcon: true });
      expect(wrapper.vm.icon).toBe('ph-caret-double-right-bold');
    });

    it('数字类型的 collapsed 正确处理', () => {
      wrapper = createWrapper({ collapsed: 0 as any });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-left');
    });

    it('数值类型的 arrowIcon 正确处理', () => {
      wrapper = createWrapper({ collapsed: false, arrowIcon: 0 as any });
      expect(wrapper.vm.icon).toBe('line-md:menu-fold-left');
    });
  });
});
