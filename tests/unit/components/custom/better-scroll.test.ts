/**
 * BetterScroll 高级滚动组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BetterScroll from '@/components/custom/better-scroll.vue';

vi.mock('@vueuse/core', () => ({
  useElementSize: vi.fn(() => ({ width: { value: 100 }, height: { value: 200 } }))
}));

vi.mock('@better-scroll/core', () => ({
  default: vi.fn().mockImplementation(() => ({
    refresh: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    destroy: vi.fn()
  }))
}));

describe('BetterScroll', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(BetterScroll, {
      props: {
        options: { scrollY: true },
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

    it('应该包含滚动容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.h-full').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('options 应该正确传递', () => {
      wrapper = createWrapper({ options: { scrollY: true } });
      expect(wrapper.props('options')).toHaveProperty('scrollY');
      expect(wrapper.props('options').scrollY).toBe(true);
    });

    it('应该接受自定义 options', () => {
      wrapper = createWrapper({ options: { scrollY: false, scrollX: true } });
      expect(wrapper.props('options')).toEqual({ scrollY: false, scrollX: true });
    });

    it('应该接受空 options', () => {
      wrapper = createWrapper({ options: {} });
      expect(wrapper.props('options')).toEqual({});
    });
  });

  describe('暴露属性', () => {
    it('instance 应该被暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.instance).toBeDefined();
    });
  });

  describe('边界条件', () => {
    it('无 props 应该正常渲染', () => {
      wrapper = createWrapper({ options: {} });
      expect(wrapper.exists()).toBe(true);
    });

    it('复杂 options 应该正常渲染', () => {
      wrapper = createWrapper({
        options: {
          scrollY: true,
          scrollX: false,
          probeType: 3,
          click: true
        }
      });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
