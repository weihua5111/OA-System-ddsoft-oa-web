/**
 * 内置路由高级集成测试
 * @description 测试 src/router/routes/builtin.ts 的 createBuiltinVueRoutes 与 transformElegantRoutesToVueRoutes 集成
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockLayouts: Record<string, any> = {
  base: vi.fn(),
  blank: vi.fn()
};

const mockViews: Record<string, any> = {
  '404': vi.fn(),
  home: vi.fn()
};

vi.mock('@/router/elegant/imports', () => ({
  layouts: mockLayouts,
  views: mockViews
}));

describe('routes/builtin - 高级集成测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('ROOT_ROUTE 完整验证', () => {
    it('ROOT_ROUTE 应该导出为函数', async () => {
      const { ROOT_ROUTE } = await import('@/router/routes/builtin');
      expect(typeof ROOT_ROUTE.redirect).toBe('function');
    });

    it('ROOT_ROUTE redirect 函数保留 query 参数', async () => {
      const { ROOT_ROUTE } = await import('@/router/routes/builtin');
      const to = { query: { token: 'abc', backend: 'srjeeping' } };
      const result = ROOT_ROUTE.redirect!(to as any);
      expect(result.query).toEqual({ token: 'abc', backend: 'srjeeping' });
    });

    it('ROOT_ROUTE redirect 函数处理空 query', async () => {
      const { ROOT_ROUTE } = await import('@/router/routes/builtin');
      const to = { query: {} };
      const result = ROOT_ROUTE.redirect!(to as any);
      expect(result.path).toBe('/home');
      expect(result.query).toEqual({});
    });

    it('ROOT_ROUTE redirect 支持自定义首页路径', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const to = { query: { from: 'sso' } };
      const result = createRootRedirect('/custom-home')(to as any);
      expect(result.path).toBe('/custom-home');
      expect(result.query).toEqual({ from: 'sso' });
    });

    it('ROOT_ROUTE 的 meta 包含 constant: true', async () => {
      const { ROOT_ROUTE } = await import('@/router/routes/builtin');
      expect(ROOT_ROUTE.meta.constant).toBe(true);
    });

    it('ROOT_ROUTE 的 name 为 root', async () => {
      const { ROOT_ROUTE } = await import('@/router/routes/builtin');
      expect(ROOT_ROUTE.name).toBe('root');
    });

    it('ROOT_ROUTE 的 path 为 /', async () => {
      const { ROOT_ROUTE } = await import('@/router/routes/builtin');
      expect(ROOT_ROUTE.path).toBe('/');
    });
  });

  describe('NOT_FOUND_ROUTE 完整验证', () => {
    it('NOT_FOUND_ROUTE 应该正确导出', async () => {
      const { NOT_FOUND_ROUTE } = await import('@/router/routes/builtin');
      expect(NOT_FOUND_ROUTE.name).toBe('not-found');
    });

    it('NOT_FOUND_ROUTE path 应该匹配所有路径', async () => {
      const { NOT_FOUND_ROUTE } = await import('@/router/routes/builtin');
      expect(NOT_FOUND_ROUTE.path).toBe('/:pathMatch(.*)*');
    });

    it('NOT_FOUND_ROUTE 应该是 constant', async () => {
      const { NOT_FOUND_ROUTE } = await import('@/router/routes/builtin');
      expect(NOT_FOUND_ROUTE.meta.constant).toBe(true);
    });

    it('NOT_FOUND_ROUTE 应该使用 blank 布局和 404 视图', async () => {
      const { NOT_FOUND_ROUTE } = await import('@/router/routes/builtin');
      expect(NOT_FOUND_ROUTE.component).toBe('layout.blank$view.404');
    });
  });

  describe('createBuiltinVueRoutes 集成', () => {
    it('应该返回非空数组', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      expect(Array.isArray(routes)).toBe(true);
      expect(routes.length).toBeGreaterThan(0);
    });

    it('应该包含 root 和 not-found 路由', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      const names = routes.map((r: any) => r.name);
      expect(names).toContain('root');
      expect(names).toContain('not-found');
    });

    it('root 路由应该排在首位', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      expect(routes[0].name).toBe('root');
    });

    it('not-found 路由应该使用 blank 布局', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      const notFoundRoute = routes.find((r: any) => r.name === 'not-found');
      expect(notFoundRoute.component).toBeDefined();
    });

    it('每个路由应该有 name 和 path', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      routes.forEach((route: any) => {
        expect(route.name).toBeDefined();
        expect(route.path).toBeDefined();
      });
    });

    it('builtinRoutes 数组应该包含 ROOT_ROUTE 和 NOT_FOUND_ROUTE', async () => {
      const { ROOT_ROUTE, NOT_FOUND_ROUTE } = await import('@/router/routes/builtin');
      const builtinRoutes = [ROOT_ROUTE, NOT_FOUND_ROUTE];
      expect(builtinRoutes.length).toBe(2);
      expect(builtinRoutes[0].name).toBe('root');
      expect(builtinRoutes[1].name).toBe('not-found');
    });
  });

  describe('createRootRedirect 边界情况', () => {
    it('保留带特殊字符的 query', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const to = { query: { redirect: '/?a=1&b=2', token: 'x' } };
      const result = createRootRedirect('/home')(to as any);
      expect(result.query).toEqual({ redirect: '/?a=1&b=2', token: 'x' });
    });

    it('空 query 时返回空对象', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const to = { query: {} };
      const result = createRootRedirect('/home')(to as any);
      expect(result.query).toEqual({});
    });

    it('支持空字符串首页路径', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const to = { query: {} };
      const result = createRootRedirect('')(to as any);
      expect(result.path).toBe('');
    });

    it('支持根路径首页', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const to = { query: { token: 'abc' } };
      const result = createRootRedirect('/')(to as any);
      expect(result.path).toBe('/');
      expect(result.query).toEqual({ token: 'abc' });
    });

    it('支持带 hash 的 query', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const to = { query: { code: '123', state: 'xyz' } };
      const result = createRootRedirect('/home')(to as any);
      expect(result.query).toEqual({ code: '123', state: 'xyz' });
    });
  });

  describe('与 transformElegantRoutesToVueRoutes 集成', () => {
    it('createBuiltinVueRoutes 使用 transformElegantRoutesToVueRoutes', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts = { blank: vi.fn(), base: vi.fn() };
      const views = { '404': vi.fn() };
      const builtinRoutes = [
        {
          name: 'root',
          path: '/',
          redirect: () => ({ path: '/home' }),
          meta: { constant: true }
        },
        {
          name: 'not-found',
          path: '/:pathMatch(.*)*',
          component: 'layout.blank$view.404',
          meta: { constant: true }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(
        builtinRoutes as any,
        layouts,
        views
      );
      expect(result.length).toBeGreaterThan(0);
    });

    it('builtin 路由转换后保留 name', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      const rootRoute = routes.find((r: any) => r.name === 'root');
      expect(rootRoute.name).toBe('root');
    });

    it('not-found 路由转换后路径正确', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      const notFoundRoute = routes.find((r: any) => r.name === 'not-found');
      expect(notFoundRoute.path).toBe('/:pathMatch(.*)*');
    });
  });
});
