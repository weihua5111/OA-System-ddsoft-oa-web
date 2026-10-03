/**
 * DebounceButton 组件单元测试
 * @description 防抖按钮组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DebounceButton from '@/components/DebounceButton/DebounceButton.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('DebounceButton 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DebounceButton, {
      props: {
        loading: false,
        guardTime: 2000,
        disabled: false,
        type: 'default',
        size: 'medium',
        circle: false,
        text: false,
        dashed: false,
        secondary: false,
        block: false,
        icon: '',
        ...props
      },
      global: {
        stubs: {}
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

    it('按钮元素渲染', () => {
      wrapper = createWrapper();
      const btn = wrapper.find('button');
      expect(btn.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
      expect(wrapper.props('guardTime')).toBe(2000);
      expect(wrapper.props('disabled')).toBe(false);
      expect(wrapper.props('type')).toBe('default');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        loading: true,
        guardTime: 3000,
        disabled: true,
        type: 'primary'
      });
      expect(wrapper.props('loading')).toBe(true);
      expect(wrapper.props('guardTime')).toBe(3000);
      expect(wrapper.props('disabled')).toBe(true);
      expect(wrapper.props('type')).toBe('primary');
    });
  });

  describe('事件触发', () => {
    it('click 事件', async () => {
      wrapper = createWrapper();
      const btn = wrapper.find('button');
      await btn.trigger('click');
      expect(wrapper.emitted('click')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('禁用状态', () => {
      wrapper = createWrapper({ disabled: true });
      const btn = wrapper.find('button');
      expect(btn.attributes('disabled')).toBeDefined();
    });

    it('加载状态', () => {
      wrapper = createWrapper({ loading: true });
      const vm = wrapper.vm as any;
      expect(vm.showLoadingIcon).toBe(true);
    });
  });

  describe('条件渲染', () => {
    it('圆形按钮', () => {
      wrapper = createWrapper({ circle: true });
      const vm = wrapper.vm as any;
      expect(vm.circleClass).toContain('n-button--circle');
    });

    it('块级按钮', () => {
      wrapper = createWrapper({ block: true });
      const vm = wrapper.vm as any;
      expect(vm.blockClass).toContain('n-button--block');
    });
  });

  describe('异步加载/请求', () => {
    it('isDisabled 计算', () => {
      wrapper = createWrapper({ disabled: false, loading: false });
      const vm = wrapper.vm as any;
      expect(vm.isDisabled).toBe(false);
    });

    it('loading 禁用', () => {
      wrapper = createWrapper({ disabled: false, loading: true });
      const vm = wrapper.vm as any;
      expect(vm.isDisabled).toBe(true);
    });
  });

  describe('用户交互', () => {
    it('点击事件触发', async () => {
      wrapper = createWrapper();
      const btn = wrapper.find('button');
      await btn.trigger('click');
      expect(wrapper.emitted('click')).toBeTruthy();
    });
  });
});
