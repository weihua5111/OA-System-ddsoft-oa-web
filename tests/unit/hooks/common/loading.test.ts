/**
 * useContentLoading Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useContentLoading from '@/hooks/common/loading';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('useContentLoading Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 loading ref', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { loading } = wrapper.vm.result;
      expect(loading).toBeDefined();
      expect(loading.value).toBeDefined();
    });

    it('返回 description ref', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { description } = wrapper.vm.result;
      expect(description).toBeDefined();
      expect(description.value).toBe('loading...');
    });

    it('返回 startLoading 方法', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { startLoading } = wrapper.vm.result;
      expect(typeof startLoading).toBe('function');
    });

    it('返回 endLoading 方法', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { endLoading } = wrapper.vm.result;
      expect(typeof endLoading).toBe('function');
    });
  });

  describe('startLoading 方法', () => {
    it('设置 description', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { startLoading, description } = wrapper.vm.result;
      startLoading('正在加载数据...');
      expect(description.value).toBe('正在加载数据...');
    });

    it('使用默认描述', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { startLoading, description } = wrapper.vm.result;
      startLoading();
      expect(description.value).toBe('loading...');
    });
  });

  describe('endLoading 方法', () => {
    it('重置 description 为默认值', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { startLoading, endLoading, description } = wrapper.vm.result;
      startLoading('自定义加载中...');
      expect(description.value).toBe('自定义加载中...');
      endLoading();
      expect(description.value).toBe('loading...');
    });
  });

  describe('状态管理', () => {
    it('初始 description 为默认加载提示', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { description } = wrapper.vm.result;
      expect(description.value).toBe('loading...');
    });

    it('加载完成后重置状态', () => {
      wrapper = mount({
        setup() {
          const result = useContentLoading();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { startLoading, endLoading, description } = wrapper.vm.result;
      startLoading('处理中');
      expect(description.value).toBe('处理中');
      endLoading();
      expect(description.value).toBe('loading...');
    });
  });
});
