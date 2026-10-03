/**
 * MenuTreeSelect 菜单树选择组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MenuTreeSelect from '@/components/custom/menu-tree-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetMenuList: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [{ menuId: 1, menuName: '系统管理', children: [{ menuId: 2, menuName: '用户管理' }] }]
    })
  )
}));

vi.mock('@/utils/common', () => ({
  handleTree: vi.fn(data => ({ tree: data }))
}));

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({ loading: { value: false }, startLoading: vi.fn(), endLoading: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NTreeSelect: {
    name: 'NTreeSelect',
    template: '<div class="n-tree-select-mock"></div>',
    props: ['value', 'options', 'loading']
  }
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: {
    name: 'SvgIcon',
    props: ['icon', 'localIcon'],
    template: '<svg class="svg-icon-mock"></svg>'
  }
}));

describe('MenuTreeSelect', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(MenuTreeSelect, {
      props: {
        immediate: false,
        value: null,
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

    it('NTreeSelect 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NTreeSelect' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('immediate 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(false);
    });

    it('value 默认值应为 null', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.value).toBeNull();
    });

    it('应该接受自定义 value', () => {
      wrapper = createWrapper({ value: 1 });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe(1);
    });

    it('应该接受 immediate: true', () => {
      wrapper = createWrapper({ immediate: true });
      expect(wrapper.props('immediate')).toBe(true);
    });
  });

  describe('方法测试', () => {
    it('getMenuList 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getMenuList).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
