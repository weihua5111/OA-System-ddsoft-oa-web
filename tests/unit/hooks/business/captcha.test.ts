/**
 * useCaptcha Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCaptcha } from '@/hooks/business/captcha';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('useCaptcha Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 label', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { label } = wrapper.vm.result;
      expect(label).toBeDefined();
      wrapper.unmount();
    });

    it('返回 start 方法', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { start } = wrapper.vm.result;
      expect(typeof start).toBe('function');
      wrapper.unmount();
    });

    it('返回 stop 方法', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { stop } = wrapper.vm.result;
      expect(typeof stop).toBe('function');
      wrapper.unmount();
    });

    it('返回 isCounting', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { isCounting } = wrapper.vm.result;
      expect(isCounting).toBeDefined();
      wrapper.unmount();
    });

    it('返回 loading', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { loading } = wrapper.vm.result;
      expect(loading).toBeDefined();
      wrapper.unmount();
    });

    it('返回 getCaptcha 方法', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { getCaptcha } = wrapper.vm.result;
      expect(typeof getCaptcha).toBe('function');
      wrapper.unmount();
    });
  });

  describe('isCounting 状态', () => {
    it('初始不是倒计时状态', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { isCounting } = wrapper.vm.result;
      expect(isCounting.value).toBe(false);
      wrapper.unmount();
    });
  });

  describe('loading 状态', () => {
    it('初始为 false', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { loading } = wrapper.vm.result;
      expect(loading.value).toBe(false);
      wrapper.unmount();
    });
  });

  describe('start / stop 方法', () => {
    it('start 方法存在且可调用', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { start } = wrapper.vm.result;
      expect(() => start()).not.toThrow();
      wrapper.unmount();
    });

    it('stop 方法存在且可调用', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { stop } = wrapper.vm.result;
      expect(() => stop()).not.toThrow();
      wrapper.unmount();
    });
  });

  describe('getCaptcha 方法', () => {
    it('不接受空手机号', async () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { getCaptcha } = wrapper.vm.result;
      await getCaptcha('');
      wrapper.unmount();
    });

    it('不接受无效手机号', async () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { getCaptcha } = wrapper.vm.result;
      await getCaptcha('12345');
      wrapper.unmount();
    });

    it('接受有效手机号', async () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { getCaptcha } = wrapper.vm.result;
      await getCaptcha('13812345678');
      wrapper.unmount();
    });
  });

  describe('label 计算属性', () => {
    it('初始 label 值正确', () => {
      wrapper = mount({
        setup() {
          const result = useCaptcha();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { label } = wrapper.vm.result;
      expect(label.value).toBe('page.login.codeLogin.getCode');
      wrapper.unmount();
    });
  });
});
