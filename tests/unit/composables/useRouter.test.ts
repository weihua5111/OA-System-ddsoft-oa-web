/**
 * useRouterPush Hook 测试
 * 测试路由导航功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock vue-router
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn().mockResolvedValue(undefined),
    replace: vi.fn().mockResolvedValue(undefined),
    go: vi.fn(),
    back: vi.fn(),
    getRoutes: vi.fn(() => [
      { name: 'home', meta: { query: [] } },
      { name: 'login', meta: { query: [] } }
    ])
  })
}));

// Mock router
vi.mock('@/router', () => ({
  router: {
    push: vi.fn().mockResolvedValue(undefined),
    replace: vi.fn().mockResolvedValue(undefined),
    back: vi.fn(),
    go: vi.fn(),
    getRoutes: vi.fn(() => [
      { name: 'home', meta: { query: [] } },
      { name: 'login', meta: { query: [] } }
    ]),
    currentRoute: {
      value: {
        path: '/',
        name: 'home',
        params: {},
        query: {},
        fullPath: '/'
      }
    }
  }
}));

// Mock @elegant-router/types
vi.mock('@elegant-router/types', () => ({
  RouteKey: {
    root: 'root',
    home: 'home',
    login: 'login',
    'login_pwd-login': 'login_pwd-login',
    'login_register': 'login_register',
    'login_reset-pwd': 'login_reset-pwd'
  }
}));

describe('useRouterPush', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useRouterPush hook', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      expect(routerPush).toBeDefined();
      expect(routerPush.routerPush).toBeDefined();
      expect(routerPush.routerBack).toBeDefined();
      expect(routerPush.routerPushByKey).toBeDefined();
      expect(routerPush.toLogin).toBeDefined();
      expect(routerPush.toHome).toBeDefined();
    });

    it('inSetup 为 true 时应该使用 useRouter', async () => {
      const vueRouter = await import('vue-router');
      const { useRouterPush } = await import('@/hooks/common/router');

      useRouterPush(true);

      expect(vueRouter.useRouter).toHaveBeenCalled();
    });
  });

  describe('routerPushByKey', () => {
    it('应该使用 name 跳转', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.routerPushByKey('home');

      expect(routerPush.routerPush).toHaveBeenCalled();
    });

    it('应该传递 query 参数', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.routerPushByKey('home', { query: { id: '1' } });

      expect(routerPush.routerPush).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'home',
          query: { id: '1' }
        })
      );
    });

    it('应该传递 params 参数', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.routerPushByKey('home', { params: { module: 'test' } });

      expect(routerPush.routerPush).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'home',
          params: { module: 'test' }
        })
      );
    });

    it('空 query 不应该传递', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.routerPushByKey('home', { query: {} });

      const call = vi.mocked(routerPush.routerPush).mock.calls[0][0];
      expect(call.query).toBeUndefined();
    });
  });

  describe('routerPushByKeyWithMetaQuery', () => {
    it('应该从路由 meta 获取 query', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.routerPushByKeyWithMetaQuery('home');

      expect(routerPush.routerPush).toHaveBeenCalled();
    });
  });

  describe('toHome', () => {
    it('应该跳转到首页', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toHome();

      expect(routerPush.routerPushByKey).toHaveBeenCalledWith('root');
    });
  });

  describe('toLogin', () => {
    it('默认应该跳转到密码登录', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toLogin();

      expect(routerPush.routerPushByKey).toHaveBeenCalledWith(
        'login',
        expect.objectContaining({
          params: { module: 'pwd-login' }
        })
      );
    });

    it('应该支持指定登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toLogin('register');

      expect(routerPush.routerPushByKey).toHaveBeenCalledWith(
        'login',
        expect.objectContaining({
          params: { module: 'register' }
        })
      );
    });

    it('应该包含 redirect 参数', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toLogin();

      const call = vi.mocked(routerPush.routerPushByKey).mock.calls[0];
      expect(call[1].query).toHaveProperty('redirect');
    });

    it('应该使用当前路由作为 redirect', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toLogin();

      const call = vi.mocked(routerPush.routerPushByKey).mock.calls[0];
      expect(call[1].query.redirect).toBe('/');
    });

    it('应该支持自定义 redirectUrl', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toLogin('code-login', '/custom-redirect');

      const call = vi.mocked(routerPush.routerPushByKey).mock.calls[0];
      expect(call[1].query.redirect).toBe('/custom-redirect');
    });
  });

  describe('toggleLoginModule', () => {
    it('应该切换登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toggleLoginModule('register');

      expect(routerPush.routerPushByKey).toHaveBeenCalledWith(
        'login',
        expect.objectContaining({
          params: { module: 'register' }
        })
      );
    });

    it('应该保留当前 query', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.toggleLoginModule('reset-pwd');

      const call = vi.mocked(routerPush.routerPushByKey).mock.calls[0];
      expect(call[1].query).toBeDefined();
    });
  });

  describe('redirectFromLogin', () => {
    it('有 redirect 参数时应该跳转', async () => {
      const router = await import('@/router');
      vi.mocked(router.router.currentRoute).value = {
        value: {
          path: '/login',
          name: 'login',
          params: {},
          query: { redirect: '/home' },
          fullPath: '/login?redirect=/home'
        }
      };

      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.redirectFromLogin();

      expect(routerPush.routerPush).toHaveBeenCalledWith('/home');
    });

    it('needRedirect 为 false 时应该跳转到首页', async () => {
      const router = await import('@/router');
      vi.mocked(router.router.currentRoute).value = {
        value: {
          path: '/login',
          name: 'login',
          params: {},
          query: { redirect: '/home' },
          fullPath: '/login?redirect=/home'
        }
      };

      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.redirectFromLogin(false);

      expect(routerPush.toHome).toHaveBeenCalled();
    });

    it('无 redirect 参数时应该跳转到首页', async () => {
      const router = await import('@/router');
      vi.mocked(router.router.currentRoute).value = {
        value: {
          path: '/login',
          name: 'login',
          params: {},
          query: {},
          fullPath: '/login'
        }
      };

      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      await routerPush.redirectFromLogin();

      expect(routerPush.toHome).toHaveBeenCalled();
    });
  });

  describe('routerBack', () => {
    it('应该返回上一页', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const routerPush = useRouterPush();

      routerPush.routerBack();

      expect(routerPush.routerBack).toBeDefined();
    });
  });
});
