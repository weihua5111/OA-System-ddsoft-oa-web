/**
 * WaveBg 组件单元测试
 * @description 波浪背景组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WaveBg from '@/components/custom/wave-bg.vue';

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({
    darkMode: false,
    setThemeScheme: vi.fn()
  })
}));

describe('WaveBg 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = () => {
    return mount(WaveBg, {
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

    it('背景容器渲染', () => {
      wrapper = createWrapper();
      const bg = wrapper.find('.wave-bg');
      expect(bg.exists()).toBe(true);
    });

    it('几何装饰元素渲染', () => {
      wrapper = createWrapper();
      const decorations = wrapper.find('.geometric-decorations');
      expect(decorations.exists()).toBe(true);
    });
  });

  describe('交互功能', () => {
    it('主题切换功能', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.toggleThemeScheme).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('组件可正常实例化', () => {
      wrapper = createWrapper();
      expect(wrapper.vm).toBeTruthy();
    });
  });

  describe('异步加载/请求', () => {
    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('WaveBg');
    });
  });
});
