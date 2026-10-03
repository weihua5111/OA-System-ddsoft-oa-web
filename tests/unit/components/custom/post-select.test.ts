/**
 * PostSelect 岗位选择下拉组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PostSelect from '@/components/custom/post-select.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetPostSelect: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [
        { postId: 1, postName: '工程师' },
        { postId: 2, postName: '经理' }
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

describe('PostSelect', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(PostSelect, {
      props: {
        deptId: undefined,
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

    it('NSelect 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NSelect' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('deptId 默认值应为 undefined', () => {
      wrapper = createWrapper();
      expect(wrapper.props('deptId')).toBeUndefined();
    });

    it('应该接受自定义 deptId', () => {
      wrapper = createWrapper({ deptId: 1 });
      expect(wrapper.props('deptId')).toBe(1);
    });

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
    it('getPostOptions 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getPostOptions).toBe('function');
    });

    it('postOptions 应该为数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.postOptions)).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });

    it('deptId 为 null 应该正常渲染', () => {
      wrapper = createWrapper({ deptId: null });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
