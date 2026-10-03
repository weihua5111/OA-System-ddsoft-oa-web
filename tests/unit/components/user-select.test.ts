/**
 * UserSelect 组件单元测试
 * @description 用户选择组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UserSelect from '@/components/custom/user-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetUserSelect: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

describe('UserSelect 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(UserSelect, {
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
      wrapper = createWrapper({ value: 1 });
      expect(wrapper.props('value')).toBe(1);
    });
  });

  describe('边界条件', () => {
    it('空选项', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.userOptions).toEqual([]);
    });
  });

  describe('异步加载/请求', () => {
    it('getUserOptions 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getUserOptions).toBe('function');
    });
  });
});
