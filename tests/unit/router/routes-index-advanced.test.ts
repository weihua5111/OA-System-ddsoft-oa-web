/**
 * 路由配置高级测试
 * @description 测试 src/router/routes/index.ts 的高级场景和边界情况
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockLayouts: Record<string, any> = {
  base: vi.fn(),
  blank: vi.fn()
};

const mockViews: Record<string, any> = {
  home: vi.fn(),
  '403': vi.fn(),
  'login': vi.fn(),
  about: vi.fn()
};

vi.mock('@/router/elegant/imports', () => ({
  layouts: mockLayouts,
  views: mockViews
}));

vi.mock('@/router/elegant/transform', () => ({
  transformElegantRoutesToVueRoutes: vi.fn((routes) =>
    routes.map((r: any) => ({ ...r, component: vi.fn() }))
  ),
  getRouteName: vi.fn((path: string) => {
    const map: Record<string, string> = {
      '/login': 'login',
      '/home': 'home',
      '/about': 'about',
      '/403': '403',
      '/404': '404',
      '/500': '500',
      '/personal-setting': 'personal-setting',
      '/menu-admin': 'menu-admin',
      '/workflow': 'workflow',
      '/design': 'design',
      '/design/editor': 'design_editor',
      '/design/preview': 'design_preview'
    };
    return map[path] || null;
  }),
  getRoutePath: vi.fn((name: string) => {
    const map: Record<string, string> = {
      'home': '/home',
      'login': '/login',
      'root': '/',
      'not-found': '/:pathMatch(.*)*'
    };
    return map[name] || `/${name}`;
  })
}));

vi.mock('@/router/elegant/routes', () => ({
  generatedRoutes: [
    {
      name: 'home',
      path: '/home',
      component: 'layout.base$view.home',
      meta: { title: 'home' }
    },
    {
      name: '403',
      path: '/403',
      component: 'layout.blank$view.403',
      meta: { title: '403', constant: true }
    }
  ]
}));

describe('routes/index 高级场景', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createStaticRoutes 过滤逻辑', () => {
    it('createStaticRoutes 应该返回 constantRoutes 和 authRoutes', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const result = createStaticRoutes();
      expect(result).toHaveProperty('constantRoutes');
      expect(result).toHaveProperty('authRoutes');
      expect(Array.isArray(result.constantRoutes)).toBe(true);
      expect(Array.isArray(result.authRoutes)).toBe(true);
    });

    it('createStaticRoutes constantRoutes 长度应该大于 0', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      expect(constantRoutes.length).toBeGreaterThan(0);
    });

    it('createStaticRoutes authRoutes 长度应该大于 0', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      expect(authRoutes.length).toBeGreaterThan(0);
    });
  });

  describe('createDynamicRoutes filteredAuthRoutes 逻辑', () => {
    it('createDynamicRoutes 应该返回 constantRoutes 和 authRoutes', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const result = createDynamicRoutes();
      expect(result).toHaveProperty('constantRoutes');
      expect(result).toHaveProperty('authRoutes');
    });

    it('createDynamicRoutes constantRoutes 长度应该大于 0', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      expect(constantRoutes.length).toBeGreaterThan(0);
    });
  });

  describe('constantRoutes 和 authRoutes 分离', () => {
    it('createStaticRoutes 中 constantRoutes 中的所有路由都应该是 constant', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      constantRoutes.forEach((route: any) => {
        expect(route.meta?.constant).toBe(true);
      });
    });

    it('createDynamicRoutes 中 constantRoutes 中的所有路由都应该是 constant', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      constantRoutes.forEach((route: any) => {
        expect(route.meta?.constant).toBe(true);
      });
    });

    it('createStaticRoutes 中 authRoutes 中的所有路由都不应该是 constant', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      authRoutes.forEach((route: any) => {
        expect(route.meta?.constant).toBeFalsy();
      });
    });
  });

  describe('getAuthVueRoutes 转换', () => {
    it('getAuthVueRoutes 应该正确导出', async () => {
      const mod = await import('@/router/routes/index');
      expect(typeof mod.getAuthVueRoutes).toBe('function');
    });

    it('getAuthVueRoutes 应该接受路由数组', async () => {
      const { getAuthVueRoutes } = await import('@/router/routes/index');
      const inputRoutes: any[] = [];
      const result = getAuthVueRoutes(inputRoutes);
      expect(result).toBeDefined();
    });

    it('getAuthVueRoutes 应该使用 layouts 和 views 进行转换', async () => {
      const { getAuthVueRoutes, transformElegantRoutesToVueRoutes } = await import('@/router/routes/index');
      getAuthVueRoutes([] as any);
      expect(transformElegantRoutesToVueRoutes).toHaveBeenCalledWith(
        expect.any(Array),
        mockLayouts,
        mockViews
      );
    });
  });

  describe('路由 meta 完整性', () => {
    it('createStaticRoutes 的 constantRoutes 中所有路由应该有 meta', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      constantRoutes.forEach((route: any) => {
        expect(route.meta).toBeDefined();
        expect(typeof route.meta).toBe('object');
      });
    });

    it('createStaticRoutes 的 constantRoutes 中所有路由应该有 title', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      constantRoutes.forEach((route: any) => {
        expect(route.meta.title).toBeDefined();
      });
    });

    it('createStaticRoutes 的 authRoutes 中所有路由应该有 meta', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      authRoutes.forEach((route: any) => {
        expect(route.meta).toBeDefined();
      });
    });
  });

  describe('嵌套路由结构', () => {
    it('有 children 的路由应该有 path', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const routesWithChildren = allRoutes.filter((r: any) => r.children?.length > 0);
      routesWithChildren.forEach((route: any) => {
        expect(route.path).toBeDefined();
      });
    });

    it('带 children 的路由应该有 component', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const routesWithChildren = allRoutes.filter((r: any) => r.children?.length > 0);
      routesWithChildren.forEach((route: any) => {
        expect(route.component).toBeDefined();
      });
    });
  });

  describe('动态路由与静态路由差异', () => {
    it('createStaticRoutes 和 createDynamicRoutes 应该返回不同长度的结果', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const staticResult = createStaticRoutes();
      const dynamicResult = createDynamicRoutes();
      const staticTotal = staticResult.constantRoutes.length + staticResult.authRoutes.length;
      const dynamicTotal = dynamicResult.constantRoutes.length + dynamicResult.authRoutes.length;
      expect(staticTotal).not.toBe(dynamicTotal);
    });
  });

  describe('order 属性验证', () => {
    it('有 order 属性的路由应该返回数字', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const routesWithOrder = allRoutes.filter((r: any) => r.meta?.order !== undefined);
      routesWithOrder.forEach((route: any) => {
        expect(typeof route.meta.order).toBe('number');
      });
    });
  });

  describe('hideInMenu 配置验证', () => {
    it('login 路由应该在菜单中隐藏', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const loginRoutes = allRoutes.filter((r: any) => r.name === 'login');
      loginRoutes.forEach((route: any) => {
        expect(route.meta.hideInMenu).toBe(true);
      });
    });

    it('iframe-page 路由应该在菜单中隐藏', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const iframeRoutes = allRoutes.filter((r: any) => r.name === 'iframe-page');
      iframeRoutes.forEach((route: any) => {
        expect(route.meta.hideInMenu).toBe(true);
      });
    });

    it('social-callback 路由应该在菜单中隐藏', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const scRoutes = allRoutes.filter((r: any) => r.name === 'social-callback');
      scRoutes.forEach((route: any) => {
        expect(route.meta.hideInMenu).toBe(true);
      });
    });
  });

  describe('keepAlive 配置验证', () => {
    it('iframe-page 应该有 keepAlive', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const iframeRoutes = allRoutes.filter((r: any) => r.name === 'iframe-page');
      iframeRoutes.forEach((route: any) => {
        expect(route.meta.keepAlive).toBe(true);
      });
    });
  });

  describe('ROOT_ROUTE 和 NOT_FOUND_ROUTE 间接验证', () => {
    it('root 路由应该在路由集合中', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const rootRoute = constantRoutes.find((r: any) => r.name === 'root');
      expect(rootRoute).toBeDefined();
    });

    it('root 路由应该是 constant', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const rootRoute = constantRoutes.find((r: any) => r.name === 'root');
      expect(rootRoute?.meta?.constant).toBe(true);
    });
  });
});
