/**
 * MenuTreeSelect 组件单元测试
 * @description 菜单树选择组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MenuTreeSelect from '@/components/custom/menu-tree-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetMenuList: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: { name: 'SvgIcon', template: '<span class="svg-icon"></span>', props: ['icon', 'localIcon'] }
}));

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/utils/common', () => ({
  handleTree: vi.fn((data, options) => ({ tree: data }))
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

describe('MenuTreeSelect 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(MenuTreeSelect, {
      props: {
        immediate: true,
        value: null,
        options: [],
        ...props
      },
      global: {
        stubs: {
          'n-tree-select': { template: '<div class="n-tree-select"></div>', props: ['value', 'options', 'loading'] },
          'svg-icon': { template: '<span class="svg-icon"></span>', props: ['icon', 'localIcon'] }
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

    it('树形选择器渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-tree-select').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(true);
      expect(wrapper.props('value')).toBe(null);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        immediate: false,
        value: 1
      });
      expect(wrapper.props('immediate')).toBe(false);
      expect(wrapper.props('value')).toBe(1);
    });
  });

  describe('边界条件', () => {
    it('空选项数据', () => {
      wrapper = createWrapper({ options: [] });
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.options)).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('getMenuList 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getMenuList).toBe('function');
    });
  });
});
