/**
 * DeptTree 部门树组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DeptTree from '@/components/custom/dept-tree.vue';

vi.mock('@/service/api/system/user', () => ({
  fetchGetDeptTree: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [{ id: 1, label: '总公司', children: [{ id: 2, label: '分公司' }] }]
    })
  )
}));

vi.mock('@sa/hooks', () => ({
  useBoolean: () => ({ bool: { value: false }, setTrue: vi.fn(), setFalse: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NTree: {
    name: 'NTree',
    template: '<div class="n-tree-mock"></div>',
    props: ['data', 'loading', 'checkable', 'checkedKeys', 'expandedKeys']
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

describe('DeptTree', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DeptTree, {
      props: {
        immediate: false,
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

    it('NCheckbox 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NCheckbox' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('immediate 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(false);
    });

    it('应该接受 immediate: true', () => {
      wrapper = createWrapper({ immediate: true });
      expect(wrapper.props('immediate')).toBe(true);
    });
  });

  describe('方法测试', () => {
    it('getDeptList 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getDeptList).toBe('function');
    });

    it('getAllDeptIds 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getAllDeptIds).toBe('function');
    });

    it('handleSubmit 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSubmit).toBe('function');
    });
  });

  describe('getAllDeptIds 函数', () => {
    it('应该递归获取所有部门 ID', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const depts = [{ id: 1, children: [{ id: 2 }, { id: 3 }] }];
      const result = vm.getAllDeptIds(depts);
      expect(result).toContain(1);
      expect(result).toContain(2);
      expect(result).toContain(3);
    });

    it('空数组应该返回空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getAllDeptIds([])).toEqual([]);
    });

    it('应该处理无 children 的节点', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const depts = [{ id: 1, label: '部门' }];
      const result = vm.getAllDeptIds(depts);
      expect(result).toEqual([1]);
    });
  });

  describe('暴露方法', () => {
    it('submit 应该暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.submit).toBe('function');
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
