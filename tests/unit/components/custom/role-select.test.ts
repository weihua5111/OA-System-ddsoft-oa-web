/**
 * RoleSelect 角色选择下拉组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RoleSelect from '@/components/custom/role-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetRoleSelect: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [
        { roleId: 1, roleName: '管理员' },
        { roleId: 2, roleName: '普通用户' }
      ]
    })
  )
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({ loading: { value: false }, startLoading: vi.fn(), endLoading: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NSelect: {
    template: '<div class="n-select-mock"></div>',
    props: ['value', 'options', 'loading', 'placeholder'],
    emits: ['update:value']
  }
}));

describe('RoleSelect', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(RoleSelect, {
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

    it('NSelect 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NSelect' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('value 默认值应为 null', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.value).toBeNull();
    });

    it('应该接受自定义 value', () => {
      wrapper = createWrapper({ value: [1, 2] });
      const vm = wrapper.vm as any;
      expect(vm.value).toEqual([1, 2]);
    });
  });

  describe('方法测试', () => {
    it('getRoleOptions 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getRoleOptions).toBe('function');
    });

    it('roleOptions 应该为数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.roleOptions)).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
