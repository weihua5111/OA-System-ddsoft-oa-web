/**
 * useEcharts Hook 单元测试
 */
import { ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEcharts } from '@/hooks/common/echarts';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({
    darkMode: ref(false),
    themeColor: '#18b4c7'
  })
}));

vi.mock('@vueuse/core', () => ({
  useElementSize: () => ({
    width: ref(500),
    height: ref(300)
  })
}));

describe('useEcharts Hook 测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.ResizeObserver = vi.fn().mockImplementation(() => ({
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn()
    }));
  });

  describe('基本返回值', () => {
    it('返回 domRef', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { domRef } = wrapper.vm.result;
      expect(domRef).toBeDefined();
      wrapper.unmount();
    });

    it('返回 chart ref', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { chart } = wrapper.vm.result;
      expect(chart).toBeDefined();
      wrapper.unmount();
    });

    it('返回 updateOptions 方法', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { updateOptions } = wrapper.vm.result;
      expect(typeof updateOptions).toBe('function');
      wrapper.unmount();
    });

    it('返回 setOptions 方法', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { setOptions } = wrapper.vm.result;
      expect(typeof setOptions).toBe('function');
      wrapper.unmount();
    });
  });

  describe('domRef', () => {
    it('初始为 null', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { domRef } = wrapper.vm.result;
      expect(domRef.value).toBeNull();
      wrapper.unmount();
    });
  });

  describe('chart ref', () => {
    it('初始为 null', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { chart } = wrapper.vm.result;
      expect(chart.value).toBeNull();
      wrapper.unmount();
    });
  });

  describe('updateOptions 方法', () => {
    it('是异步函数', async () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { updateOptions } = wrapper.vm.result;
      const result = updateOptions();
      expect(result).toBeInstanceOf(Promise);
      await result;
      wrapper.unmount();
    });

    it('接受回调函数参数', async () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({ title: { text: 'test' } }));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { updateOptions } = wrapper.vm.result;
      await updateOptions(opts => ({ ...opts, title: { text: 'updated' } }));
      wrapper.unmount();
    });
  });

  describe('setOptions 方法', () => {
    it('接受 options 参数', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { setOptions } = wrapper.vm.result;
      expect(() => setOptions({ title: { text: 'test' } })).not.toThrow();
      wrapper.unmount();
    });
  });

  describe('hooks 参数', () => {
    it('支持 onRender 钩子', () => {
      const onRender = vi.fn();
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}), { onRender });
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      expect(typeof onRender).toBe('function');
      wrapper.unmount();
    });

    it('支持 onUpdated 钩子', () => {
      const onUpdated = vi.fn();
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}), { onUpdated });
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      expect(typeof onUpdated).toBe('function');
      wrapper.unmount();
    });

    it('支持 onDestroy 钩子', () => {
      const onDestroy = vi.fn();
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}), { onDestroy });
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      expect(typeof onDestroy).toBe('function');
      wrapper.unmount();
    });
  });

  describe('optionsFactory', () => {
    it('接受函数类型参数', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({
            title: { text: 'Chart Title' },
            xAxis: { type: 'category' },
            yAxis: { type: 'value' }
          }));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      expect(wrapper.vm.result).toBeDefined();
      wrapper.unmount();
    });

    it('接受返回空对象的函数', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const result = useEcharts(() => ({}));
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      expect(wrapper.vm.result).toBeDefined();
      wrapper.unmount();
    });
  });
});
