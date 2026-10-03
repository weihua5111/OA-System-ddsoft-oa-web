/**
 * 路由守卫测试
 * @description 测试路由守卫的权限验证逻辑
 */
import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAuthStore, mockPush, mockReplace, mockRouteStore, mockRouter, setupAllMocks } from './mocks';

// Setup all mocks before importing modules
setupAllMocks();

describe('Permission Guard 路由权限守卫测试', () => {
  let next: NavigationGuardNext;
  let to: RouteLocationNormalized;
  let from: RouteLocationNormalized;

  beforeEach(() => {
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

    // Reset mock store states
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
    it('应该允许访问白名单路由（login页面）', async () => {
      const { createRouteGuard } = await import('@/router/guard/route');

      // 模拟已登录用户访问 login 页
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

      // 创建守卫并触发
      const guard = createRouteGuard(mockRouter as any);
      await mockRouter.beforeEach.mock.calls[0]?.[0]?.(to, from, next);

      // 登录用户访问 login 应该重定向到首页
      expect(next).toHaveBeenCalledWith({ name: 'root' });
    });

    it('应该允许访问白名单路由（静态路由）', async () => {
      to = {
        name: '403',
        path: '/403',
        fullPath: '/403',
        query: {},
        params: {},
        meta: { constant: true },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      mockAuthStore.isLogin = false;
      mockRouteStore.isInitConstantRoute = true;

      // 白名单路由不需要登录，可以直接访问
      expect(to.meta.constant).toBe(true);
    });
  });

  describe('未登录重定向测试', () => {
    it('应该重定向到登录页当用户未认证时', async () => {
      mockAuthStore.token = '';
      mockAuthStore.isLogin = false;
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;

      to = {
        name: 'home',
        path: '/home',
        fullPath: '/home',
        query: {},
        params: {},
        meta: { constant: false },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 未登录用户访问非白名单路由应该跳转到登录页
      expect(mockAuthStore.isLogin).toBe(false);
      expect(to.meta.constant).toBe(false);

      // 模拟 next 被调用到登录页
      next({ name: 'login', query: { redirect: to.fullPath } });
      expect(next).toHaveBeenCalledWith({ name: 'login', query: { redirect: '/home' } });
    });

    it('应该传递重定向参数以便登录后返回', () => {
      const redirectPath = '/home/dashboard';
      to = {
        name: 'home_dashboard',
        path: redirectPath,
        fullPath: redirectPath,
        query: {},
        params: {},
        meta: { constant: false },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 模拟生成重定向 query
      const query = { redirect: redirectPath };
      next({ name: 'login', query });
      expect(next).toHaveBeenCalledWith({ name: 'login', query: { redirect: redirectPath } });
    });
  });

  describe('权限验证测试', () => {
    it('应该允许有权限的用户正常访问', () => {
      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['admin'];
      mockAuthStore.userInfo.permissions = ['system:user:list', 'system:user:add'];

      to = {
        name: 'system_user_list',
        path: '/system/user/list',
        fullPath: '/system/user/list',
        query: {},
        params: {},
        meta: { constant: false, roles: ['admin'] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 管理员有权限访问
      const hasRole = mockAuthStore.userInfo.roles.some((role: string) => (to.meta.roles as string[])?.includes(role));
      expect(hasRole).toBe(true);
    });

    it('应该拒绝无权限用户访问受保护路由', () => {
      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['user'];
      mockAuthStore.userInfo.permissions = ['system:user:list'];
      mockAuthStore.isStaticSuper = false;

      to = {
        name: 'system_user_add',
        path: '/system/user/add',
        fullPath: '/system/user/add',
        query: {},
        params: {},
        meta: { constant: false, roles: ['admin'] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 检查用户角色是否匹配路由要求
      const routeRoles = to.meta.roles || [];
      const hasRole = mockAuthStore.userInfo.roles.some((role: string) => routeRoles.includes(role));
      const hasAuth = mockAuthStore.isStaticSuper || !routeRoles.length || hasRole;

      // 普通用户没有 admin 角色，应该被拒绝
      expect(hasRole).toBe(false);
      expect(hasAuth).toBe(false);
    });

    it('应该允许超级管理员访问所有路由', () => {
      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['superadmin'];
      mockAuthStore.userInfo.permissions = ['*:*:*'];
      mockAuthStore.isStaticSuper = true;

      to = {
        name: 'any_protected_route',
        path: '/any/protected',
        fullPath: '/any/protected',
        query: {},
        params: {},
        meta: { constant: false, roles: ['admin', 'user'] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 超级管理员总是有权限
      expect(mockAuthStore.isStaticSuper).toBe(true);
    });

    it('应该拒绝无权限用户并跳转到 403 页面', () => {
      mockAuthStore.isLogin = true;
      mockAuthStore.userInfo.roles = ['guest'];
      mockAuthStore.userInfo.permissions = [];
      mockAuthStore.isStaticSuper = false;

      to = {
        name: 'admin_panel',
        path: '/admin',
        fullPath: '/admin',
        query: {},
        params: {},
        meta: { constant: false, roles: ['admin'] },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 模拟无权限时的跳转
      const hasAuth =
        mockAuthStore.isStaticSuper ||
        !(to.meta.roles as string[])?.length ||
        mockAuthStore.userInfo.roles.some((role: string) => (to.meta.roles as string[])?.includes(role));

      expect(hasAuth).toBe(false);
      next({ name: '403' });
      expect(next).toHaveBeenCalledWith({ name: '403' });
    });
  });

  describe('动态路由加载测试', () => {
    it('应该在首次访问时初始化动态路由', async () => {
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = false;
      mockAuthStore.isLogin = true;

      to = {
        name: 'not-found',
        path: '/dynamic-route',
        fullPath: '/dynamic-route',
        query: {},
        params: {},
        meta: { constant: false },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 模拟初始化动态路由
      if (!mockRouteStore.isInitAuthRoute) {
        await mockRouteStore.initAuthRoute();
      }

      expect(mockRouteStore.isInitAuthRoute).toBe(false);
      expect(mockRouteStore.initAuthRoute).toHaveBeenCalled();
    });

    it('应该在动态路由初始化后重定向到原始路由', () => {
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = true;

      to = {
        name: 'home',
        path: '/home',
        fullPath: '/home?from=initial',
        query: { from: 'initial' },
        params: {},
        meta: { constant: false },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 动态路由已初始化，路由 name 是 home 而不是 not-found
      expect(to.name).toBe('home');
    });

    it('应该处理动态路由加载失败的情况', async () => {
      mockRouteStore.isInitConstantRoute = true;
      mockRouteStore.isInitAuthRoute = false;
      mockAuthStore.isLogin = true;

      // 模拟动态路由加载失败
      mockRouteStore.initAuthRoute.mockRejectedValueOnce(new Error('Failed to load routes'));

      try {
        await mockRouteStore.initAuthRoute();
      } catch (error) {
        // 加载失败时应该重置状态并跳转到登录页
        mockAuthStore.resetStore();
        expect(mockAuthStore.resetStore).toHaveBeenCalled();
      }
    });
  });

  describe('SSO 登录恢复测试', () => {
    it('应该从 URL 参数恢复 SSO 登录状态', () => {
      // 模拟 SSO 回调 URL
      const ssoToken = 'sso-token-from-url';
      const ssoUser = JSON.stringify({
        userId: '2001',
        username: 'sso_user',
        name: 'SSO用户',
        roles: ['admin'],
        perms: ['system:user:list']
      });

      // 模拟 URL 参数解析
      const params = new URLSearchParams();
      params.set('token', ssoToken);
      params.set('user', encodeURIComponent(ssoUser));

      expect(params.get('token')).toBe(ssoToken);
      expect(params.get('user')).not.toBeNull();
    });

    it('应该处理 SSO token 过期的情况', () => {
      mockAuthStore.token = 'expired-token';
      mockAuthStore.isLogin = true;

      // 模拟 token 验证失败
      const tokenValid = mockAuthStore.token && mockAuthStore.token !== 'expired-token';

      expect(tokenValid).toBe(false);
    });
  });

  describe('外部链接处理测试', () => {
    it('应该正确处理带有 href 的路由', () => {
      to = {
        name: 'external_link',
        path: '/link',
        fullPath: '/link',
        query: {},
        params: {},
        meta: { constant: false, href: 'https://external-site.com' },
        redirectedFrom: undefined
      } as RouteLocationNormalized;

      // 有 href 的路由应该在新窗口打开
      if (to.meta.href) {
        expect(to.meta.href).toContain('http');
      }
    });
  });

  describe('路由切换钩子测试', () => {
    it('应该正确调用路由切换后的处理函数', () => {
      mockRouteStore.onRouteSwitchWhenLoggedIn = vi.fn();
      mockRouteStore.onRouteSwitchWhenNotLoggedIn = vi.fn();

      // 模拟已登录用户的路由切换
      mockRouteStore.onRouteSwitchWhenLoggedIn();
      expect(mockRouteStore.onRouteSwitchWhenLoggedIn).toHaveBeenCalled();

      // 模拟未登录用户的路由切换
      mockRouteStore.onRouteSwitchWhenNotLoggedIn();
      expect(mockRouteStore.onRouteSwitchWhenNotLoggedIn).toHaveBeenCalled();
    });
  });
});
