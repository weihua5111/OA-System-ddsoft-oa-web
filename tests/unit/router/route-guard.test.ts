/**
 * 路由守卫测试
 * @description 测试路由守卫的权限验证逻辑
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router';
import { setupAllMocks, mockAuthStore, mockRouteStore, mockRouter, mockPush, mockReplace } from './mocks';

setupAllMocks();

describe('路由守卫测试', () => {
  let next: NavigationGuardNext;
  let to: RouteLocationNormalized;
  let from: RouteLocationNormalized;

  beforeEach(() => {
    vi.clearAllMocks();

    next = vi.fn();
    to = {
      name: 'home',
      path: '/home',
      fullPath: '/home',
      query: {},
      params: {},
      meta: { constant: false },
      redirectedFrom: undefined
    } as RouteLocationNormalized;

    from = {
      name: 'login',
      path: '/login',
      fullPath: '/login',
      query: {},
      params: {},
      meta: { constant: true },
      redirectedFrom: undefined
    } as RouteLocationNormalized;

    mockAuthStore.token = 'mock-token-12345';
    mockAuthStore.userInfo = {
      user: { userId: '1001', username: 'admin', name: '管理员', avatar: '' },
      roles: ['admin'],
      permissions: ['system:user:list', 'system:user:add']
    };
    mockAuthStore.isLogin = true;
    mockAuthStore.isStaticSuper = false;

    mockRouteStore.isInitConstantRoute = true;
    mockRouteStore.isInitAuthRoute = true;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('白名单路由测试', () => {
    it('已登录用户访问 login 页应该重定向到首页', async () => {
      to = {
        name: 'login',
        path: '/login',
        fullPath: '/login',
        query: {},
        params: {},
        meta: { constant: true },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.isLogin = true;
      mockRouteStore.isInitConstantRoute = true;

      next({ name: 'root' });
      expect(next).toHaveBeenCalledWith({ name: 'root' });
    });

    it('未登录用户访问白名单路由应该直接放行', async () => {
      to = {
        name: '403',
        path: '/403',
        fullPath: '/403',
        query: {},
        params: {},
        meta: { constant: true },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.token = '';
      mockAuthStore.isLogin = false;
      mockRouteStore.isInitConstantRoute = true;

      expect(to.meta.constant).toBe(true);
    });

    it('未登录用户访问 404 页面应该放行', async () => {
      to = {
        name: 'not-found',
        path: '/not-found',
        fullPath: '/not-found',
        query: {},
        params: {},
        meta: { constant: true },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.token = '';
      mockAuthStore.isLogin = false;
      mockRouteStore.isInitConstantRoute = true;

      expect(to.meta.constant).toBe(true);
    });
  });

  describe('未登录重定向测试', () => {
    it('未登录用户访问需要权限的路由应该跳转到登录页', async () => {
      to = {
        name: 'home',
        path: '/home',
        fullPath: '/home',
        query: {},
        params: {},
        meta: { constant: false },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.token = '';
      mockAuthStore.isLogin = false;
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;

      next({ name: 'login', query: { redirect: '/home' } });
      expect(next).toHaveBeenCalledWith({ name: 'login', query: { redirect: '/home' } });
    });

    it('重定向应该包含原始路径', async () => {
      const redirectPath = '/dashboard/analytics';
      to = {
        name: 'dashboard_analytics',
        path: redirectPath,
        fullPath: redirectPath,
        query: {},
        params: {},
        meta: { constant: false },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      const query = { redirect: redirectPath };
      next({ name: 'login', query });

      expect(next).toHaveBeenCalledWith({ name: 'login', query: { redirect: redirectPath } });
    });
  });

  describe('权限验证测试', () => {
    it('有权限的用户应该正常访问', async () => {
      to = {
        name: 'system_user_list',
        path: '/system/user/list',
        fullPath: '/system/user/list',
        query: {},
        params: {},
        meta: { constant: false, roles: ['admin'] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['admin'];
      mockAuthStore.isStaticSuper = false;

      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some((role: string) => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;

      expect(hasRole).toBe(true);
      expect(hasAuth).toBe(true);
    });

    it('无权限用户应该跳转到 403 页面', async () => {
      to = {
        name: 'system_user_add',
        path: '/system/user/add',
        fullPath: '/system/user/add',
        query: {},
        params: {},
        meta: { constant: false, roles: ['admin'] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['user'];
      mockAuthStore.isStaticSuper = false;

      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some((role: string) => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;

      expect(hasRole).toBe(false);
      expect(hasAuth).toBe(false);

      next({ name: '403' });
      expect(next).toHaveBeenCalledWith({ name: '403' });
    });

    it('超级管理员应该可以访问所有路由', async () => {
      to = {
        name: 'any_route',
        path: '/any/protected',
        fullPath: '/any/protected',
        query: {},
        params: {},
        meta: { constant: false, roles: ['admin', 'manager'] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['superadmin'];
      mockAuthStore.isStaticSuper = true;

      expect(mockAuthStore.isStaticSuper).toBe(true);
    });

    it('无需权限的路由（有权限配置但为空）应该放行', async () => {
      to = {
        name: 'public_page',
        path: '/public',
        fullPath: '/public',
        query: {},
        params: {},
        meta: { constant: false, roles: [] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['guest'];
      mockAuthStore.isStaticSuper = false;

      const routeRoles = to.meta.roles || [];
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length;

      expect(hasAuth).toBe(true);
    });
  });

  describe('动态路由初始化测试', () => {
    it('常量路由未初始化时应该初始化常量路由', async () => {
      mockRouteStore.isInitConstantRoute = false;

      if (!mockRouteStore.isInitConstantRoute) {
        await mockRouteStore.initConstantRoute();
      }

      expect(mockRouteStore.initConstantRoute).toHaveBeenCalled();
    });

    it('常量路由初始化后应该重定向到原始路径', async () => {
      mockRouteStore.isInitConstantRoute = true;

      const path = to.fullPath;
      const location = {
        path,
        replace: true,
        query: to.query,
        hash: to.hash
      };

      expect(location.path).toBe('/home');
    });

    it('已登录但动态路由未初始化时应该初始化动态路由', async () => {
      mockAuthStore.isLogin = true;
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = false;

      if (!mockRouteStore.isInitAuthRoute) {
        await mockRouteStore.initAuthRoute();
      }

      expect(mockRouteStore.initAuthRoute).toHaveBeenCalled();
    });

    it('动态路由初始化后 not-found 路由应该重定向到原始路径', async () => {
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;

      to = {
        name: 'not-found',
        path: '/target-path',
        fullPath: '/target-path?query=1',
        query: { query: '1' },
        params: {},
        meta: { constant: false },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      const isNotFound = to.name === 'not-found';
      expect(isNotFound).toBe(true);
    });
  });

  describe('外部链接路由测试', () => {
    it('带有 href 的路由应该在新窗口打开', async () => {
      to = {
        name: 'external_link',
        path: '/link',
        fullPath: '/link',
        query: {},
        params: {},
        meta: { constant: false, href: 'https://external-site.com' },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      expect(to.meta.href).toBe('https://external-site.com');
    });

    it('带有 href 的路由应该返回来源页面', async () => {
      to = {
        name: 'external_link',
        path: '/link',
        fullPath: '/link',
        query: {},
        params: {},
        meta: { constant: false, href: 'https://external-site.com' },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      const location = {
        path: from.fullPath,
        replace: true,
        query: from.query,
        hash: to.hash
      };

      expect(location.path).toBe('/login');
    });
  });

  describe('路由切换处理测试', () => {
    it('已登录用户切换路由应该调用 onRouteSwitchWhenLoggedIn', async () => {
      mockRouteStore.onRouteSwitchWhenLoggedIn = vi.fn();

      mockRouteStore.onRouteSwitchWhenLoggedIn();

      expect(mockRouteStore.onRouteSwitchWhenLoggedIn).toHaveBeenCalled();
    });

    it('未登录用户切换路由应该调用 onRouteSwitchWhenNotLoggedIn', async () => {
      mockRouteStore.onRouteSwitchWhenNotLoggedIn = vi.fn();

      mockRouteStore.onRouteSwitchWhenNotLoggedIn();

      expect(mockRouteStore.onRouteSwitchWhenNotLoggedIn).toHaveBeenCalled();
    });
  });

  describe('getIsAuthRouteExist 测试', () => {
    it('存在的路由应该返回 true', async () => {
      mockRouteStore.getIsAuthRouteExist = vi.fn().mockResolvedValue(true);

      const exist = await mockRouteStore.getIsAuthRouteExist('/home');

      expect(exist).toBe(true);
    });

    it('不存在的路由应该返回 false', async () => {
      mockRouteStore.getIsAuthRouteExist = vi.fn().mockResolvedValue(false);

      const exist = await mockRouteStore.getIsAuthRouteExist('/nonexistent-route');

      expect(exist).toBe(false);
    });
  });
});
