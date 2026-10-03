/**
 * MenuBadge 组件单元测试
 * @description 菜单徽章组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MenuBadge from '@/components/common/MenuBadge.vue';

vi.mock('@/components/common/Icon.vue', () => ({
  default: { name: 'Icon', template: '<span class="icon"></span>' }
}));

describe('MenuBadge 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(MenuBadge, {
      props: {
        value: 0,
        max: 99,
        hidden: false,
        dot: false,
        ...props
      },
      global: {
        stubs: {
          'n-badge': { template: '<div class="n-badge"></div>', props: ['value', 'max', 'hidden', 'dot'] },
          icon: { template: '<span class="icon"></span>', props: ['icon'] }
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
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('徽章渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-badge').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('value')).toBe(0);
      expect(wrapper.props('max')).toBe(99);
      expect(wrapper.props('hidden')).toBe(false);
      expect(wrapper.props('dot')).toBe(false);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        value: 50,
        max: 100,
        hidden: true,
        dot: true
      });
      expect(wrapper.props('value')).toBe(50);
      expect(wrapper.props('max')).toBe(100);
      expect(wrapper.props('hidden')).toBe(true);
      expect(wrapper.props('dot')).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('隐藏状态', () => {
      wrapper = createWrapper({ hidden: true });
      expect(wrapper.props('hidden')).toBe(true);
    });
  });
});
