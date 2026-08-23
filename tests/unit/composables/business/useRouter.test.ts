/**
 * useRouter Hook 测试
 * 测试路由导航功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock 依赖
const mockPush = vi.fn();
const mockBack = vi.fn();
const mockGetRoutes = vi.fn();

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    getRoutes: mockGetRoutes
  })
}));

vi.mock('@/router', () => ({
  router: {
    push: mockPush,
    back: mockBack,
    getRoutes: mockGetRoutes,
    currentRoute: {
      value: {
        fullPath: '/current/path',
        query: {}
      }
    }
  }
}));

vi.mock('@elegant-router/types', () => ({
  RouteKey: {}
}));

describe('useRouterPush', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPush.mockResolvedValue(undefined);
    mockBack.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useRouterPush hook', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const router = useRouterPush();

      expect(router).toBeDefined();
      expect(router.routerPush).toBeDefined();
      expect(router.routerBack).toBeDefined();
      expect(router.routerPushByKey).toBeDefined();
      expect(router.toLogin).toBeDefined();
      expect(router.toHome).toBeDefined();
    });
  });

  describe('routerPush', () => {
    it('应该调用 router.push', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPush } = useRouterPush();

      await routerPush('/test');

      expect(mockPush).toHaveBeenCalledWith('/test');
    });
  });

  describe('routerBack', () => {
    it('应该调用 router.back', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerBack } = useRouterPush();

      await routerBack();

      expect(mockBack).toHaveBeenCalled();
    });
  });

  describe('routerPushByKey', () => {
    it('应该跳转到指定路由', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPushByKey } = useRouterPush();

      await routerPushByKey('dashboard' as any);

      expect(mockPush).toHaveBeenCalled();
    });

    it('应该正确处理 query 参数', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPushByKey } = useRouterPush();

      await routerPushByKey('dashboard' as any, { query: { id: '1' } });

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.query).toEqual({ id: '1' });
    });

    it('应该正确处理 params 参数', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPushByKey } = useRouterPush();

      await routerPushByKey('user-detail' as any, { params: { id: '123' } });

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.params).toEqual({ id: '123' });
    });

    it('空 query 应该不设置 query', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPushByKey } = useRouterPush();

      await routerPushByKey('dashboard' as any, { query: {} });

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.query).toBeUndefined();
    });
  });

  describe('routerPushByKeyWithMetaQuery', () => {
    it('应该从路由 meta 中提取 query 参数', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPushByKeyWithMetaQuery } = useRouterPush();

      mockGetRoutes.mockReturnValue([
        {
          name: 'dashboard',
          meta: {
            query: [
              { key: 'tab', value: 'overview' }
            ]
          }
        }
      ]);

      await routerPushByKeyWithMetaQuery('dashboard' as any);

      expect(mockPush).toHaveBeenCalled();
    });

    it('没有 meta query 时应该不设置 query', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPushByKeyWithMetaQuery } = useRouterPush();

      mockGetRoutes.mockReturnValue([
        {
          name: 'dashboard',
          meta: {}
        }
      ]);

      await routerPushByKeyWithMetaQuery('dashboard' as any);

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.query).toEqual({});
    });
  });

  describe('toHome', () => {
    it('应该跳转到首页', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toHome } = useRouterPush();

      await toHome();

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.name).toBe('root');
    });
  });

  describe('toLogin', () => {
    it('应该跳转到登录页', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toLogin } = useRouterPush();

      await toLogin();

      expect(mockPush).toHaveBeenCalled();
    });

    it('应该包含正确的 params', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toLogin } = useRouterPush();

      await toLogin('pwd-login');

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.params.module).toBe('pwd-login');
    });

    it('应该包含 redirect 参数', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toLogin } = useLoginModule();

      await toLogin();

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.query.redirect).toBeDefined();
    });

    it('应该使用默认登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toLogin } = useRouterPush();

      await toLogin();

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.params.module).toBe('pwd-login');
    });
  });

  describe('toggleLoginModule', () => {
    it('应该切换登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = useRouterPush();

      await toggleLoginModule('register');

      const pushCall = mockPush.mock.calls[0][0];
      expect(pushCall.params.module).toBe('register');
    });
  });

  describe('redirectFromLogin', () => {
    it('有 redirect 时应该重定向', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { redirectFromLogin } = useRouterPush();

      await redirectFromLogin(true);

      expect(mockPush).toHaveBeenCalled();
    });

    it('无 redirect 时应该跳转到首页', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { redirectFromLogin } = useRouterPush();

      mockPush.mockClear();

      await redirectFromLogin(false);

      expect(mockPush).toHaveBeenCalled();
    });

    it('needRedirect 为 false 时应该跳转到首页', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { redirectFromLogin } = useRouterPush();

      await redirectFromLogin(false);

      expect(mockPush).toHaveBeenCalled();
    });
  });
});
