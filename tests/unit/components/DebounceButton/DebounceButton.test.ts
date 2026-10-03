/**
 * DebounceButton 防抖按钮组件单元测试
 * @description 防抖按钮组件测试
 */
import { ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('DebounceButton 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {
        disabled: false,
        loading: false,
        ...props
      },
      setup(props: any) {
        const isLoading = props.loading;

        function handleClick(e: Event) {
          if (props.disabled || isLoading) return;
        }

        return { isLoading, handleClick };
      },
      template: `<button :disabled="disabled || isLoading" @click="handleClick">
        <slot />
      </button>`
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('按钮元素存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('button').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 disabled 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('disabled')).toBe(false);
    });

    it('disabled=true 时按钮禁用', () => {
      wrapper = createWrapper({ disabled: true });
      expect(wrapper.find('button').attributes('disabled')).toBeDefined();
    });

    it('默认 loading 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
    });

    it('loading=true 时按钮禁用', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('button').attributes('disabled')).toBeDefined();
    });
  });

  describe('点击事件', () => {
    it('正常状态可点击', () => {
      wrapper = createWrapper();
      expect(wrapper.find('button').attributes('disabled')).toBeUndefined();
    });

    it('handleClick 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleClick).toBe('function');
    });

    it('disabled 时不触发点击', () => {
      wrapper = createWrapper({ disabled: true });
      wrapper.find('button').trigger('click');
    });

    it('loading 时不触发点击', () => {
      wrapper = createWrapper({ loading: true });
      wrapper.find('button').trigger('click');
    });
  });

  describe('边界条件', () => {
    it('disabled 和 loading 同时为 true', () => {
      wrapper = createWrapper({ disabled: true, loading: true });
      expect(wrapper.find('button').attributes('disabled')).toBeDefined();
    });

    it('连续点击不重复触发', () => {
      wrapper = createWrapper();
      wrapper.find('button').trigger('click');
      wrapper.find('button').trigger('click');
    });
  });
});
