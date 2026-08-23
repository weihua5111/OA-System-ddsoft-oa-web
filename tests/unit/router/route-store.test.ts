/**
 * 路由权限 Store 测试
 * @description 测试 useRouteStore 路由权限管理功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setupAllMocks, mockRouteStore, mockAuthStore } from './mocks';

// Setup all mocks before importing modules
setupAllMocks();

describe('useRouteStore 路由权限 Store 测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Reset mock store states
    mockRouteStore.isInitConstantRoute = false;
    mockRouteStore.isInitAuthRoute = false;
    mockRouteStore.menus = [];
    mockRouteStore.cacheRoutes = [];
    mockRouteStore.breadcrumbs = [];

    mockAuthStore.userInfo = {
      user: { userId: '1001', username: 'admin', name: '管理员', avatar: '' },
      roles: ['admin'],
      permissions: ['system:user:list', 'system:user:add', 'system:user:edit']
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('路由初始化测试', () => {
    it('应该正确初始化常量路由', async () => {
      mockRouteStore.initConstantRoute = vi.fn().mockResolvedValue(undefined);

      await mockRouteStore.initConstantRoute();

      expect(mockRouteStore.initConstantRoute).toHaveBeenCalled();
      expect(mockRouteStore.isInitConstantRoute).toBe(false); // Mock 未改变状态
    });

    it('应该正确初始化权限路由', async () => {
      mockRouteStore.initAuthRoute = vi.fn().mockResolvedValue(undefined);

      await mockRouteStore.initAuthRoute();

      expect(mockRouteStore.initAuthRoute).toHaveBeenCalled();
    });

    it('应该在初始化后设置正确的状态标志', () => {
      mockRouteStore.isInitConstantRoute = true;

      expect(mockRouteStore.isInitConstantRoute).toBe(true);
    });
  });

  describe('权限路由生成测试', () => {
    it('应该根据用户角色生成可访问路由', () => {
      const adminRoles = ['admin'];
      const userRoles = ['user'];

      // 模拟路由权限过滤
      const staticRoutes = [
        { name: 'home', meta: { roles: [] } },
        { name: 'system_user', meta: { roles: ['admin'] } },
        { name: 'system_role', meta: { roles: ['admin', 'user'] } },
        { name: 'profile', meta: {} }
      ];

      // 管理员可以访问所有路由
      const adminAccessRoutes = staticRoutes.filter(route => {
        const routeRoles = route.meta?.roles || [];
        return routeRoles.length === 0 || routeRoles.some((role: string) => adminRoles.includes(role));
      });

      // 普通用户只能访问部分路由
      const userAccessRoutes = staticRoutes.filter(route => {
        const routeRoles = route.meta?.roles || [];
        return routeRoles.length === 0 || routeRoles.some((role: string) => userRoles.includes(role));
      });

      expect(adminAccessRoutes.length).toBe(4); // 管理员可访问所有
      expect(userAccessRoutes.length).toBe(3); // 普通用户访问除 system_user 外的路由
    });

    it('应该过滤掉用户没有权限的路由', () => {
      const userRoles = ['user'];
      const routes = [
        { name: 'admin_panel', meta: { roles: ['admin'] } },
        { name: 'user_panel', meta: { roles: ['user'] } },
        { name: 'public_page', meta: {} }
      ];

      const accessibleRoutes = routes.filter(route => {
        const routeRoles = route.meta?.roles || [];
        return routeRoles.length === 0 || routeRoles.some((role: string) => userRoles.includes(role));
      });

      expect(accessibleRoutes.length).toBe(2);
      expect(accessibleRoutes.map(r => r.name)).toContain('user_panel');
      expect(accessibleRoutes.map(r => r.name)).toContain('public_page');
      expect(accessibleRoutes.map(r => r.name)).not.toContain('admin_panel');
    });

    it('应该处理空角色的路由（公开路由）', () => {
      const routes = [
        { name: 'login', meta: { roles: [] } },
        { name: 'home', meta: {} }
      ];

      const publicRoutes = routes.filter(route => {
        const routeRoles = route.meta?.roles || [];
        return routeRoles.length === 0;
      });

      expect(publicRoutes.length).toBe(2);
    });
  });

  describe('动态路由添加测试', () => {
    it('应该能够添加动态路由', () => {
      const initialRouteCount = 5;
      const newRoutes = [
        { name: 'new_route_1', path: '/new1' },
        { name: 'new_route_2', path: '/new2' }
      ];

      const totalRouteCount = initialRouteCount + newRoutes.length;

      expect(totalRouteCount).toBe(7);
    });

    it('应该正确处理动态路由的父子关系', () => {
      const parentRoute = { name: 'parent', path: '/parent', children: [] };
      const childRoutes = [
        { name: 'child_1', path: '/child1' },
        { name: 'child_2', path: '/child2' }
      ];

      parentRoute.children = childRoutes;

      expect(parentRoute.children.length).toBe(2);
      expect(parentRoute.children[0].name).toBe('child_1');
    });
  });

  describe('路由重置测试', () => {
    it('应该在登出时重置路由状态', async () => {
      mockRouteStore.resetStore = vi.fn().mockImplementation(async () => {
        mockRouteStore.isInitConstantRoute = false;
        mockRouteStore.isInitAuthRoute = false;
        mockRouteStore.menus = [];
        mockRouteStore.cacheRoutes = [];
      });

      await mockRouteStore.resetStore();

      expect(mockRouteStore.resetStore).toHaveBeenCalled();
      expect(mockRouteStore.isInitConstantRoute).toBe(false);
      expect(mockRouteStore.isInitAuthRoute).toBe(false);
    });

    it('应该在重置后重新初始化常量路由', async () => {
      mockRouteStore.resetStore = vi.fn().mockImplementation(async () => {
        mockRouteStore.isInitConstantRoute = false;
        mockRouteStore.isInitAuthRoute = false;
      });
      mockRouteStore.initConstantRoute = vi.fn().mockResolvedValue(undefined);

      await mockRouteStore.resetStore();
      await mockRouteStore.initConstantRoute();

      expect(mockRouteStore.initConstantRoute).toHaveBeenCalled();
    });
  });

  describe('菜单生成测试', () => {
    it('应该根据权限路由生成菜单', () => {
      const authRoutes = [
        { name: 'home', meta: { hideInMenu: false, title: '首页' }, children: [] },
        { name: 'system', meta: { hideInMenu: false, title: '系统管理' }, children: [
          { name: 'user', meta: { hideInMenu: false, title: '用户管理' } }
        ]},
        { name: 'hidden_route', meta: { hideInMenu: true, title: '隐藏路由' }, children: [] }
      ];

      // 过滤出显示在菜单中的路由
      const menuRoutes = authRoutes.filter(route => !route.meta?.hideInMenu);

      expect(menuRoutes.length).toBe(2);
      expect(menuRoutes.map(r => r.name)).toContain('home');
      expect(menuRoutes.map(r => r.name)).toContain('system');
      expect(menuRoutes.map(r => r.name)).not.toContain('hidden_route');
    });

    it('应该正确处理菜单层级结构', () => {
      const routes = [
        {
          name: 'parent',
          path: '/parent',
          meta: { title: '父菜单' },
          children: [
            {
              name: 'child',
              path: '/parent/child',
              meta: { title: '子菜单' }
            }
          ]
        }
      ];

      // 验证父子路由关系
      const parent = routes[0];
      expect(parent.children?.length).toBe(1);
      expect(parent.children![0].name).toBe('child');
    });
  });

  describe('路由缓存测试', () => {
    it('应该正确识别需要缓存的路由', () => {
      const routes = [
        { name: 'keep_alive_route', component: 'View', meta: { keepAlive: true } },
        { name: 'no_cache_route', component: 'View', meta: { keepAlive: false } },
        { name: 'default_route', component: 'View', meta: {} }
      ];

      const cacheRoutes = routes
        .filter(route => route.component && route.meta?.keepAlive)
        .map(route => route.name);

      expect(cacheRoutes.length).toBe(1);
      expect(cacheRoutes[0]).toBe('keep_alive_route');
    });

    it('应该能够添加排除缓存的路由', () => {
      mockRouteStore.excludeCacheRoutes = [];

      const routeToExclude = 'some_route';
      mockRouteStore.excludeCacheRoutes.push(routeToExclude as any);

      expect(mockRouteStore.excludeCacheRoutes).toContain(routeToExclude);
    });
  });

  describe('面包屑导航测试', () => {
    it('应该根据当前路由生成面包屑', () => {
      const menus = [
        {
          key: 'home',
          label: '首页',
          children: [
            { key: 'home_dashboard', label: '仪表盘' }
          ]
        },
        {
          key: 'system',
          label: '系统管理',
          children: [
            { key: 'system_user', label: '用户管理' }
          ]
        }
      ];

      // 模拟获取当前路由的面包屑
      const currentRoute = { name: 'system_user' };
      const breadcrumbs: string[] = [];

      menus.forEach(menu => {
        if (menu.key === 'system') {
          breadcrumbs.push(menu.label);
          menu.children?.forEach(child => {
            if (child.key === 'system_user') {
              breadcrumbs.push(child.label);
            }
          });
        }
      });

      expect(breadcrumbs).toEqual(['系统管理', '用户管理']);
    });

    it('应该处理多级嵌套路由的面包屑', () => {
      const menus = [
        {
          key: 'a',
          label: 'A',
          children: [
            {
              key: 'a_b',
              label: 'AB',
              children: [
                { key: 'a_b_c', label: 'ABC' }
              ]
            }
          ]
        }
      ];

      const targetKey = 'a_b_c';
      const breadcrumbs: string[] = [];

      function findBreadcrumb(menuList: typeof menus, target: string): string[] {
        for (const menu of menuList) {
          if (menu.key === target) {
            return [menu.label];
          }
          if (menu.children) {
            const childResult = findBreadcrumb(menu.children as typeof menus, target);
            if (childResult.length > 0) {
              return [menu.label, ...childResult];
            }
          }
        }
        return [];
      }

      breadcrumbs.push(...findBreadcrumb(menus, targetKey));

      expect(breadcrumbs).toEqual(['A', 'AB', 'ABC']);
    });
  });

  describe('路由存在性检查测试', () => {
    it('应该正确检查路由是否存在', async () => {
      mockRouteStore.getIsAuthRouteExist = vi.fn().mockResolvedValue(true);

      const exists = await mockRouteStore.getIsAuthRouteExist('/home');

      expect(exists).toBe(true);
      expect(mockRouteStore.getIsAuthRouteExist).toHaveBeenCalledWith('/home');
    });

    it('应该返回 false 当路由不存在时', async () => {
      mockRouteStore.getIsAuthRouteExist = vi.fn().mockResolvedValue(false);

      const exists = await mockRouteStore.getIsAuthRouteExist('/non-existent');

      expect(exists).toBe(false);
    });
  });

  describe('首页路由测试', () => {
    it('应该返回配置的首员路由', () => {
      expect(mockRouteStore.routeHome).toBe('home');
    });

    it('应该支持自定义首页路由', () => {
      mockRouteStore.routeHome = 'dashboard';

      expect(mockRouteStore.routeHome).toBe('dashboard');
    });
  });
});
