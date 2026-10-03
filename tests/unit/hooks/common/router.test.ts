/**
 * useRouterPush Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRouterPush } from '@/hooks/common/router';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

const mockRouterPush = vi.fn().mockResolvedValue(undefined);
const mockRouterBack = vi.fn();
const mockRouterGetRoutes = vi.fn().mockReturnValue([]);

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockRouterPush,
    back: mockRouterBack,
    getRoutes: mockRouterGetRoutes,
    replace: vi.fn(),
    go: vi.fn()
  }),
  useRoute: () => ({
    path: '/',
    name: 'home',
    params: {},
    query: {},
    fullPath: '/'
  }),
  RouterLink: { name: 'RouterLink', render: () => null }
}));

vi.mock('@/router', () => ({
  router: {
    push: mockRouterPush,
    back: mockRouterBack,
    getRoutes: mockRouterGetRoutes,
    currentRoute: { value: { fullPath: '/', query: {}, params: {} } }
  }
}));

describe('useRouterPush Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRouterPush.mockResolvedValue(undefined);
    mockRouterGetRoutes.mockReturnValue([]);
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 routerPush 方法', () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { routerPush } = wrapper.vm.result;
      expect(typeof routerPush).toBe('function');
    });

    it('返回 routerBack 方法', () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { routerBack } = wrapper.vm.result;
      expect(typeof routerBack).toBe('function');
    });

    it('返回 routerPushByKey 方法', () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { routerPushByKey } = wrapper.vm.result;
      expect(typeof routerPushByKey).toBe('function');
    });

    it('返回 toLogin 方法', () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toLogin } = wrapper.vm.result;
      expect(typeof toLogin).toBe('function');
    });

    it('返回 toggleLoginModule 方法', () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toggleLoginModule } = wrapper.vm.result;
      expect(typeof toggleLoginModule).toBe('function');
    });

    it('返回 redirectFromLogin 方法', () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { redirectFromLogin } = wrapper.vm.result;
      expect(typeof redirectFromLogin).toBe('function');
    });

    it('返回 toHome 方法', () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toHome } = wrapper.vm.result;
      expect(typeof toHome).toBe('function');
    });
  });

  describe('routerPushByKey 方法', () => {
    it('构建正确的路由路径（无参数）', async () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { routerPushByKey } = wrapper.vm.result;
      await routerPushByKey('root');
      expect(mockRouterPush).toHaveBeenCalledWith(expect.objectContaining({ name: 'root' }));
    });

    it('构建正确的路由路径（带 query）', async () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { routerPushByKey } = wrapper.vm.result;
      await routerPushByKey('root', { query: { id: '1' } });
      expect(mockRouterPush).toHaveBeenCalledWith(expect.objectContaining({ name: 'root', query: { id: '1' } }));
    });

    it('构建正确的路由路径（带 params）', async () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { routerPushByKey } = wrapper.vm.result;
      await routerPushByKey('root', { params: { module: 'pwd-login' } });
      expect(mockRouterPush).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'root', params: { module: 'pwd-login' } })
      );
    });
  });

  describe('toLogin 方法', () => {
    it('跳转到登录页（默认模块）', async () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toLogin } = wrapper.vm.result;
      await toLogin();
      expect(mockRouterPush).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'login',
          params: expect.objectContaining({ module: 'pwd-login' }),
          query: expect.objectContaining({ redirect: '/' })
        })
      );
    });

    it('跳转到指定登录模块', async () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toLogin } = wrapper.vm.result;
      await toLogin('register');
      expect(mockRouterPush).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'login',
          params: expect.objectContaining({ module: 'register' })
        })
      );
    });
  });

  describe('toHome 方法', () => {
    it('跳转到首页', async () => {
      wrapper = mount({
        setup() {
          const result = useRouterPush();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { toHome } = wrapper.vm.result;
      await toHome();
      expect(mockRouterPush).toHaveBeenCalledWith(expect.objectContaining({ name: 'root' }));
    });
  });
});
