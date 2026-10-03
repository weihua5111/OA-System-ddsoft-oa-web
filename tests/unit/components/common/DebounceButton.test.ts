/**
 * DebounceButton (Element Plus) 组件单元测试
 * @description 防抖按钮组件测试 - index.vue 版本 (Element Plus)
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DebounceButton from '@/components/common/DebounceButton/index.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('DebounceButton (index.vue) 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DebounceButton, {
      props: {
        time: 2000,
        loading: false,
        disabled: false,
        ...props
      },
      global: {
        stubs: {
          'el-button': {
            template:
              '<button class="el-button" :disabled="$attrs.disabled" :loading="$attrs.loading" @click="$emit(\'click\', $event)"><slot /></button>',
            props: ['disabled', 'loading']
          }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('el-button 元素渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.el-button').exists()).toBe(true);
    });

    it('插槽内容渲染', () => {
      wrapper = createWrapper(
        {},
        {
          slots: {
            default: '<span>测试按钮</span>'
          }
        }
      );
      expect(wrapper.text()).toContain('测试按钮');
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('time')).toBe(2000);
      expect(wrapper.props('loading')).toBe(false);
      expect(wrapper.props('disabled')).toBe(false);
    });

    it('自定义 time', () => {
      wrapper = createWrapper({ time: 3000 });
      expect(wrapper.props('time')).toBe(3000);
    });

    it('自定义 loading', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });

    it('自定义 disabled', () => {
      wrapper = createWrapper({ disabled: true });
      expect(wrapper.props('disabled')).toBe(true);
    });
  });

  describe('事件触发', () => {
    it('debounce-click 事件', async () => {
      vi.useRealTimers();
      wrapper = createWrapper();
      const btn = wrapper.find('.el-button');
      await btn.trigger('click');
      expect(wrapper.emitted('debounce-click')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('外部禁用状态', () => {
      wrapper = createWrapper({ disabled: true });
      const vm = wrapper.vm as any;
      expect(vm.isDisabled).toBe(true);
    });

    it('内部 loading 状态', () => {
      wrapper = createWrapper({ loading: false });
      vi.useRealTimers();
      const btn = wrapper.find('.el-button');
      await btn.trigger('click');
      const vm = wrapper.vm as any;
      expect(vm.internalLoading).toBe(true);
    });

    it('外部 loading 状态', () => {
      wrapper = createWrapper({ loading: true });
      const vm = wrapper.vm as any;
      expect(vm.isLoading).toBe(true);
    });

    it('禁用时不触发事件', async () => {
      vi.useRealTimers();
      wrapper = createWrapper({ disabled: true });
      const btn = wrapper.find('.el-button');
      await btn.trigger('click');
      expect(wrapper.emitted('debounce-click')).toBeFalsy();
    });
  });

  describe('条件渲染', () => {
    it('isDisabled 计算属性', () => {
      wrapper = createWrapper({ disabled: false, loading: false });
      const vm = wrapper.vm as any;
      expect(vm.isDisabled).toBe(false);
    });

    it('isLoading 计算属性 - 外部 loading', () => {
      wrapper = createWrapper({ loading: true });
      const vm = wrapper.vm as any;
      expect(vm.isLoading).toBe(true);
    });

    it('isLoading 计算属性 - 内部 loading', async () => {
      vi.useRealTimers();
      wrapper = createWrapper({ loading: false });
      const vm = wrapper.vm as any;
      expect(vm.isLoading).toBe(false);
      const btn = wrapper.find('.el-button');
      await btn.trigger('click');
      expect(vm.internalLoading).toBe(true);
      expect(vm.isLoading).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('clearDebounceTimer 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.clearDebounceTimer).toBe('function');
    });

    it('handleClick 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleClick).toBe('function');
    });

    it('防抖定时器清理', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.clearDebounceTimer()).not.toThrow();
    });
  });

  describe('用户交互', () => {
    it('点击设置内部 loading', async () => {
      vi.useRealTimers();
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.internalLoading).toBe(false);
      const btn = wrapper.find('.el-button');
      await btn.trigger('click');
      expect(vm.internalLoading).toBe(true);
    });

    it('点击发送 debounce-click 事件', async () => {
      vi.useRealTimers();
      wrapper = createWrapper();
      const btn = wrapper.find('.el-button');
      await btn.trigger('click');
      const emitted = wrapper.emitted('debounce-click');
      expect(emitted).toBeTruthy();
      expect(emitted![0][0]).toBeInstanceOf(MouseEvent);
    });

    it('防抖期间重复点击', async () => {
      vi.useRealTimers();
      wrapper = createWrapper({ time: 2000 });
      const btn = wrapper.find('.el-button');
      await btn.trigger('click');
      await btn.trigger('click');
      const vm = wrapper.vm as any;
      expect(vm.internalLoading).toBe(true);
      expect(wrapper.emitted('debounce-click')!.length).toBe(1);
    });
  });
});
