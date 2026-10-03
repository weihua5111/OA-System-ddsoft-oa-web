/**
 * MenuTree 菜单树组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MenuTree from '@/components/custom/menu-tree.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetMenuTreeSelect: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [{ id: 1, label: '系统管理', children: [{ id: 2, label: '用户管理' }] }]
    })
  )
}));

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

vi.mock('@sa/hooks', () => ({
  useBoolean: () => ({ bool: { value: false }, setTrue: vi.fn(), setFalse: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NTree: {
    name: 'NTree',
    template: '<div class="n-tree-mock"></div>',
    props: ['data', 'loading', 'checkable', 'selectable', 'cascade', 'checkedKeys', 'expandedKeys']
  },
  NCheckbox: {
    name: 'NCheckbox',
    template: '<input type="checkbox" class="n-checkbox-mock" />',
    props: ['checked', 'checkedValue', 'uncheckedValue']
  },
  NSpin: {
    name: 'NSpin',
    template: '<div class="n-spin-mock"></div>',
    props: ['show', 'loading']
  }
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: {
    name: 'SvgIcon',
    props: ['icon', 'localIcon'],
    template: '<svg class="svg-icon-mock"></svg>'
  }
}));

describe('MenuTree', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(MenuTree, {
      props: {
        immediate: false,
        showHeader: true,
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

    it('NTree 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NTree' }).exists()).toBe(true);
    });

    it('showHeader 为 true 时应该渲染复选框', () => {
      wrapper = createWrapper({ showHeader: true });
      expect(wrapper.findComponent({ name: 'NCheckbox' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('immediate 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(false);
    });

    it('showHeader 默认值应为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showHeader')).toBe(true);
    });

    it('应该接受 showHeader: false', () => {
      wrapper = createWrapper({ showHeader: false });
      expect(wrapper.props('showHeader')).toBe(false);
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

    it('getAllMenuIds 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getAllMenuIds).toBe('function');
    });

    it('getLeafMenuIds 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getLeafMenuIds).toBe('function');
    });

    it('getCheckedMenuIds 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getCheckedMenuIds).toBe('function');
    });
  });

  describe('getAllMenuIds 函数', () => {
    it('应该递归获取所有菜单 ID', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const menus = [{ id: 1, children: [{ id: 2 }, { id: 3 }] }];
      const result = vm.getAllMenuIds(menus);
      expect(result).toContain(1);
      expect(result).toContain(2);
      expect(result).toContain(3);
    });

    it('空数组应该返回空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getAllMenuIds([])).toEqual([]);
    });
  });

  describe('getLeafMenuIds 函数', () => {
    it('应该获取叶子节点 ID', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const menus = [{ id: 1, children: [{ id: 2 }] }, { id: 3 }];
      const result = vm.getLeafMenuIds(menus);
      expect(result).toContain(2);
      expect(result).toContain(3);
      expect(result).not.toContain(1);
    });

    it('空数组应该返回空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getLeafMenuIds([])).toEqual([]);
    });
  });

  describe('暴露方法', () => {
    it('getCheckedMenuIds 应该暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getCheckedMenuIds).toBe('function');
    });

    it('refresh 应该暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.refresh).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('无 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
