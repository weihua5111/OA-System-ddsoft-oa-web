/**
 * UserSelect 用户选择下拉组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserSelect from '@/components/custom/user-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetUserSelect: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [
        { userId: 1, nickName: '张三', userName: 'zhangsan' },
        { userId: 2, nickName: '李四', userName: 'lisi' }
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

describe('UserSelect', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(UserSelect, {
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
      wrapper = createWrapper({ value: 1 });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe(1);
    });
  });

  describe('方法测试', () => {
    it('getUserOptions 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getUserOptions).toBe('function');
    });

    it('userOptions 应该为数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.userOptions)).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
