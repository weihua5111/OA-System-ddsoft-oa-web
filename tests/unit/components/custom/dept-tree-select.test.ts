/**
 * DeptTreeSelect 部门树选择组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DeptTreeSelect from '@/components/custom/dept-tree-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetDeptTree: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [{ id: 1, label: '总公司', children: [{ id: 2, label: '分公司' }] }]
    })
  )
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({ loading: { value: false }, startLoading: vi.fn(), endLoading: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NTreeSelect: {
    name: 'NTreeSelect',
    template: '<div class="n-tree-select-mock"></div>',
    props: ['value', 'options', 'loading', 'expandedKeys']
  }
}));

describe('DeptTreeSelect', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DeptTreeSelect, {
      props: { value: null, ...props },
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
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
