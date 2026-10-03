/**
 * useLoginModule Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLoginModule } from '@/hooks/business/login-module';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

const mockToggleLoginModule = vi.fn().mockResolvedValue(undefined);

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: () => ({
    toggleLoginModule: mockToggleLoginModule
  })
}));

describe('useLoginModule Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockToggleLoginModule.mockResolvedValue(undefined);
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 toRegister 方法', () => {
      wrapper = mount({
        setup() {
          const result = useLoginModule();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toRegister } = wrapper.vm.result;
      expect(typeof toRegister).toBe('function');
      wrapper.unmount();
    });

    it('返回 toResetPwd 方法', () => {
      wrapper = mount({
        setup() {
          const result = useLoginModule();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toResetPwd } = wrapper.vm.result;
      expect(typeof toResetPwd).toBe('function');
      wrapper.unmount();
    });

    it('返回 toLoginModule 方法', () => {
      wrapper = mount({
        setup() {
          const result = useLoginModule();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toLoginModule } = wrapper.vm.result;
      expect(typeof toLoginModule).toBe('function');
      wrapper.unmount();
    });
  });

  describe('toRegister 方法', () => {
    it('调用 toggleLoginModule 并传入 register', async () => {
      wrapper = mount({
        setup() {
          const result = useLoginModule();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toRegister } = wrapper.vm.result;
      await toRegister();
      expect(mockToggleLoginModule).toHaveBeenCalledWith('register');
      wrapper.unmount();
    });
  });

  describe('toResetPwd 方法', () => {
    it('调用 toggleLoginModule 并传入 reset-pwd', async () => {
      wrapper = mount({
        setup() {
          const result = useLoginModule();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toResetPwd } = wrapper.vm.result;
      await toResetPwd();
      expect(mockToggleLoginModule).toHaveBeenCalledWith('reset-pwd');
      wrapper.unmount();
    });
  });

  describe('toLoginModule 方法', () => {
    it('接受 loginModule 参数', async () => {
      wrapper = mount({
        setup() {
          const result = useLoginModule();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toLoginModule } = wrapper.vm.result;
      await toLoginModule('register');
      expect(mockToggleLoginModule).toHaveBeenCalledWith('register');
      wrapper.unmount();
    });

    it('支持不同登录模块', async () => {
      wrapper = mount({
        setup() {
          const result = useLoginModule();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toLoginModule } = wrapper.vm.result;
      await toLoginModule('reset-pwd');
      expect(mockToggleLoginModule).toHaveBeenCalledWith('reset-pwd');
      wrapper.unmount();
    });
  });
});
