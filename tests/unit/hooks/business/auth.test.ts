/**
 * useAuth Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '@/hooks/business/auth';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('useAuth Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 hasAuth 方法', () => {
      wrapper = mount({
        setup() {
          const result = useAuth();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { hasAuth } = wrapper.vm.result;
      expect(typeof hasAuth).toBe('function');
      wrapper.unmount();
    });

    it('返回 hasRole 方法', () => {
      wrapper = mount({
        setup() {
          const result = useAuth();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { hasRole } = wrapper.vm.result;
      expect(typeof hasRole).toBe('function');
      wrapper.unmount();
    });
  });

  describe('hasAuth 权限检查', () => {
    it('检查单个权限码', () => {
      wrapper = mount({
        setup() {
          const result = useAuth();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { hasAuth } = wrapper.vm.result;
      // 默认 mock 的 userInfo permissions 为空，所以都返回 false
      expect(hasAuth('system:user:list')).toBe(false);
      wrapper.unmount();
    });

    it('检查多个权限码（数组）', () => {
      wrapper = mount({
        setup() {
          const result = useAuth();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { hasAuth } = wrapper.vm.result;
      expect(hasAuth(['system:user:list', 'system:user:add'])).toBe(false);
      wrapper.unmount();
    });

    it('未登录时返回 false', () => {
      wrapper = mount({
        setup() {
          const result = useAuth();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { hasAuth } = wrapper.vm.result;
      expect(hasAuth('system:user:list')).toBe(false);
      wrapper.unmount();
    });
  });

  describe('hasRole 角色检查', () => {
    it('检查单个角色码', () => {
      wrapper = mount({
        setup() {
          const result = useAuth();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { hasRole } = wrapper.vm.result;
      // 默认 mock 的 userInfo roles 为空，所以都返回 false
      expect(hasRole('admin')).toBe(false);
      wrapper.unmount();
    });

    it('未登录时返回 false', () => {
      wrapper = mount({
        setup() {
          const result = useAuth();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { hasRole } = wrapper.vm.result;
      expect(hasRole('admin')).toBe(false);
      wrapper.unmount();
    });
  });
});
