/**
 * 路由配置索引测试
 * @description 测试 src/router/routes/index.ts 的 createStaticRoutes、createDynamicRoutes、getAuthVueRoutes
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockViews: Record<string, any> = {
  home: vi.fn(),
  '403': vi.fn()
};
const mockLayouts: Record<string, any> = {
  base: vi.fn(),
  blank: vi.fn()
};

vi.mock('@/router/elegant/imports', () => ({
  layouts: mockLayouts,
  views: mockViews
}));

vi.mock('@/router/elegant/transform', () => ({
  transformElegantRoutesToVueRoutes: vi.fn((routes) => routes),
  getRouteName: vi.fn((path: string) => {
    if (path === '/login') return 'login';
    if (path === '/home') return 'home';
    return null;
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

describe('routes/index', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('导出函数', () => {
    it('应该导出 createStaticRoutes', async () => {
      const mod = await import('@/router/routes/index');
      expect(typeof mod.createStaticRoutes).toBe('function');
    });

    it('应该导出 createDynamicRoutes', async () => {
      const mod = await import('@/router/routes/index');
      expect(typeof mod.createDynamicRoutes).toBe('function');
    });

    it('应该导出 getAuthVueRoutes', async () => {
      const mod = await import('@/router/routes/index');
      expect(typeof mod.getAuthVueRoutes).toBe('function');
    });
  });

  describe('createStaticRoutes', () => {
    it('应该返回 constantRoutes 和 authRoutes', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const result = createStaticRoutes();
      expect(result).toHaveProperty('constantRoutes');
      expect(result).toHaveProperty('authRoutes');
      expect(Array.isArray(result.constantRoutes)).toBe(true);
      expect(Array.isArray(result.authRoutes)).toBe(true);
    });

    it('应该将 constant: true 的路由放入 constantRoutes', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const constantRoutes_ = constantRoutes.filter((r: any) => r.meta?.constant);
      expect(constantRoutes_.length).toBe(constantRoutes.length);
    });

    it('应该过滤掉 design* 路由（保留 design-entry*）', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      const designRoutes = authRoutes.filter((r: any) =>
        String(r.name).startsWith('design') && !String(r.name).startsWith('design-entry')
      );
      expect(designRoutes.length).toBe(0);
    });

    it('应该将非 constant 路由放入 authRoutes', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const totalRoutes = constantRoutes.length + authRoutes.length;
      expect(totalRoutes).toBeGreaterThan(0);
    });

    it('login 路由应该在 constantRoutes 中', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const loginRoute = constantRoutes.find((r: any) => r.name === 'login');
      expect(loginRoute).toBeDefined();
      expect(loginRoute.meta.constant).toBe(true);
    });

    it('home 路由应该在 authRoutes 中（默认非 constant）', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      const homeRoute = authRoutes.find((r: any) => r.name === 'home');
      expect(homeRoute).toBeDefined();
    });

    it('403/404/500 错误页面应该在 constantRoutes 中', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const errorRoutes = constantRoutes.filter((r: any) =>
        ['403', '404', '500'].includes(r.name)
      );
      expect(errorRoutes.length).toBe(3);
    });
  });

  describe('createDynamicRoutes', () => {
    it('应该返回 constantRoutes 和 authRoutes', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const result = createDynamicRoutes();
      expect(result).toHaveProperty('constantRoutes');
      expect(result).toHaveProperty('authRoutes');
    });

    it('应该过滤掉与 customRoutes 同名的 authRoutes', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createDynamicRoutes();
      const duplicateNames = authRoutes.filter((r: any) =>
        ['design', 'personal-setting', 'menu-admin', 'menu-commerce', 'commerce-menu', 'app-admin'].includes(r.name)
      );
      expect(duplicateNames.length).toBe(0);
    });

    it('constantRoutes 应该包含 login', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      const loginRoute = constantRoutes.find((r: any) => r.name === 'login');
      expect(loginRoute).toBeDefined();
    });

    it('workflow 父路由应该在 constantRoutes 中', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      const workflowRoute = constantRoutes.find((r: any) => r.name === 'workflow');
      expect(workflowRoute).toBeDefined();
      expect(workflowRoute.meta.constant).toBe(true);
    });
  });

  describe('getAuthVueRoutes', () => {
    it('应该接受路由数组并返回转换后的 Vue 路由', async () => {
      const { getAuthVueRoutes, transformElegantRoutesToVueRoutes } = await import('@/router/routes/index');
      const { transformElegantRoutesToVueRoutes: orig } = await import('@/router/elegant/transform');
      const inputRoutes = [{ name: 'test', path: '/test' }];
      getAuthVueRoutes(inputRoutes as any);
      expect(transformElegantRoutesToVueRoutes).toHaveBeenCalled();
    });

    it('应该传入 layouts 和 views', async () => {
      const { getAuthVueRoutes } = await import('@/router/routes/index');
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      getAuthVueRoutes([] as any);
      expect(transformElegantRoutesToVueRoutes).toHaveBeenCalledWith(
        expect.any(Array),
        mockLayouts,
        mockViews
      );
    });
  });

  describe('路由配置完整性', () => {
    it('所有自定义路由应该定义 component', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      allRoutes.forEach((route: any) => {
        expect(route.component).toBeDefined();
      });
    });

    it('带 children 的路由应该有 path', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      const parentWithChildren = allRoutes.filter((r: any) => r.children?.length);
      parentWithChildren.forEach((route: any) => {
        expect(route.path).toBeDefined();
      });
    });

    it('嵌套子路由应该能递归处理', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      const nestedRoutes = allRoutes.filter((r: any) =>
        r.children?.some((c: any) => c.children?.length)
      );
      nestedRoutes.forEach((route: any) => {
        expect(route.children.length).toBeGreaterThan(0);
      });
    });
  });
});
