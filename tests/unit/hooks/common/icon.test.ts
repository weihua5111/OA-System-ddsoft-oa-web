/**
 * useSvgIcon Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSvgIcon } from '@/hooks/common/icon';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('useSvgIcon Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 SvgIconVNode', () => {
      wrapper = mount({
        setup() {
          const result = useSvgIcon();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { SvgIconVNode } = wrapper.vm.result;
      expect(SvgIconVNode).toBeDefined();
    });

    it('SvgIconVNode 是函数', () => {
      wrapper = mount({
        setup() {
          const result = useSvgIcon();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { SvgIconVNode } = wrapper.vm.result;
      expect(typeof SvgIconVNode).toBe('function');
    });
  });

  describe('SvgIconVNode 函数', () => {
    it('返回 undefined 当无 icon 和 localIcon', () => {
      wrapper = mount({
        setup() {
          const result = useSvgIcon();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { SvgIconVNode } = wrapper.vm.result;
      const result = SvgIconVNode({});
      expect(result).toBeUndefined();
    });

    it('返回函数当有 icon 参数', () => {
      wrapper = mount({
        setup() {
          const result = useSvgIcon();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { SvgIconVNode } = wrapper.vm.result;
      const result = SvgIconVNode({ icon: 'test-icon' });
      expect(typeof result).toBe('function');
    });

    it('返回函数当有 localIcon 参数', () => {
      wrapper = mount({
        setup() {
          const result = useSvgIcon();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { SvgIconVNode } = wrapper.vm.result;
      const result = SvgIconVNode({ localIcon: 'local-test' });
      expect(typeof result).toBe('function');
    });

    it('处理 color 参数', () => {
      wrapper = mount({
        setup() {
          const result = useSvgIcon();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { SvgIconVNode } = wrapper.vm.result;
      const result = SvgIconVNode({ icon: 'test-icon', color: '#ff0000' });
      expect(typeof result).toBe('function');
    });

    it('处理 fontSize 参数', () => {
      wrapper = mount({
        setup() {
          const result = useSvgIcon();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { SvgIconVNode } = wrapper.vm.result;
      const result = SvgIconVNode({ icon: 'test-icon', fontSize: 24 });
      expect(typeof result).toBe('function');
    });
  });
});
