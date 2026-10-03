/**
 * RoleSelect 组件单元测试
 * @description 角色选择组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RoleSelect from '@/components/custom/role-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetRoleSelect: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

describe('RoleSelect 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(RoleSelect, {
      props: {
        value: null,
        ...props
      },
      global: {
        stubs: {
          'n-select': {
            template: '<select class="n-select"></select>',
            props: ['options', 'value', 'loading', 'placeholder']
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

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('选择框渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-select').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('value')).toBe(null);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({ value: [1, 2] });
      expect(wrapper.props('value')).toEqual([1, 2]);
    });
  });

  describe('边界条件', () => {
    it('空选项', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.roleOptions).toEqual([]);
    });
  });

  describe('异步加载/请求', () => {
    it('getRoleOptions 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getRoleOptions).toBe('function');
    });
  });
});
