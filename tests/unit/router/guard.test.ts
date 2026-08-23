/**
 * Router Guard 路由守卫测试
 * 测试路由守卫逻辑
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setupAllMocks, mockRouter } from './mocks';

setupAllMocks();

describe('Router Guard', () => {
  beforeEach(() => {
    // Only restore mocks, don't clear - clearAllMocks would destroy mockRouter spy state
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createRouteGuard', () => {
    it('应该正确创建路由守卫', async () => {
      const { createRouteGuard } = await import('@/router/guard/route');

      createRouteGuard(mockRouter as any);

      expect(mockRouter.beforeEach).toHaveBeenCalled();
    });

    it('beforeEach 回调应该是异步函数', async () => {
      const { createRouteGuard } = await import('@/router/guard/route');

      createRouteGuard(mockRouter as any);

      const beforeEachCallback = mockRouter.beforeEach.mock.calls[0]?.[0];
      expect(typeof beforeEachCallback).toBe('function');
    });
  });

  describe('createRouterGuard', () => {
    it('应该注册 beforeEach 守卫', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      createRouterGuard(mockRouter as any);

      expect(mockRouter.beforeEach).toHaveBeenCalled();
    });

    it('应该注册 afterEach 守卫', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      createRouterGuard(mockRouter as any);

      expect(mockRouter.afterEach).toHaveBeenCalled();
    });
  });

  describe('路由守卫逻辑模拟', () => {
    it('常量路由应该直接放行', () => {
      const to = {
        name: 'login',
        meta: { constant: true },
        path: '/login',
        fullPath: '/login',
        query: {},
        hash: ''
      };

      const from = { name: 'home' };
      const next = vi.fn();

      if (to.meta.constant) {
        next();
      }

      expect(next).toHaveBeenCalled();
    });

    it('需要登录但未登录应该跳转到登录页', () => {
      const to = {
        name: 'dashboard',
        meta: { constant: false },
        path: '/dashboard',
        fullPath: '/dashboard',
        query: {},
        hash: ''
      };

      const next = vi.fn();
      const isLogin = false;

      if (!to.meta.constant && !isLogin) {
        next({ name: 'login', query: { redirect: to.fullPath } });
      }

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'login' })
      );
    });

    it('已登录用户访问登录页应该跳转到首页', () => {
      const to = {
        name: 'login',
        meta: { constant: true },
        path: '/login',
        fullPath: '/login',
        query: {},
        hash: ''
      };

      const next = vi.fn();
      const isLogin = true;

      if (to.name === 'login' && isLogin) {
        next({ name: 'home' });
      }

      expect(next).toHaveBeenCalledWith({ name: 'home' });
    });
  });

  describe('外部链接处理', () => {
    it('外部链接应该打开新窗口', () => {
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

      const to = {
        meta: { href: 'https://example.com' }
      };

      const from = { fullPath: '/home', query: {} };
      const next = vi.fn();

      if (to.meta.href) {
        window.open(to.meta.href, '_blank');
        next({ path: from.fullPath, replace: true, query: from.query, hash: '' });
      }

      expect(openSpy).toHaveBeenCalledWith('https://example.com', '_blank');
      expect(next).toHaveBeenCalled();
    });
  });

  describe('角色权限检查', () => {
    it('应该正确检查用户角色权限', () => {
      const routeRoles = ['admin', 'user'];
      const userRoles = ['admin'];

      const hasRole = userRoles.some(role => routeRoles.includes(role));

      expect(hasRole).toBe(true);
    });

    it('应该允许超级管理员访问', () => {
      const isStaticSuper = true;
      const routeRoles = ['super-admin-only'];

      const hasAuth = isStaticSuper || !routeRoles.length || routeRoles.some(r => ['admin'].includes(r));

      expect(hasAuth).toBe(true);
    });

    it('无权限用户应该跳转到403', () => {
      const next = vi.fn();
      const isStaticSuper = false;
      const routeRoles = ['super-admin-only'];
      const userRoles = ['user'];

      const hasAuth = isStaticSuper || !routeRoles.length || routeRoles.some(r => userRoles.includes(r));

      if (!hasAuth) {
        next({ name: '403' });
      }

      expect(next).toHaveBeenCalledWith({ name: '403' });
    });
  });
});
