/**
 * 内置路由测试
 * @description 测试 src/router/routes/builtin.ts 的 createBuiltinVueRoutes、ROOT_ROUTE、NOT_FOUND_ROUTE
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockViews: Record<string, any> = {
  '404': vi.fn()
};
const mockLayouts: Record<string, any> = {
  blank: vi.fn()
};

vi.mock('@/router/elegant/imports', () => ({
  layouts: mockLayouts,
  views: mockViews
}));

describe('routes/builtin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('导出成员', () => {
    it('应该导出 ROOT_ROUTE', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.ROOT_ROUTE).toBeDefined();
      expect(mod.ROOT_ROUTE.name).toBe('root');
      expect(mod.ROOT_ROUTE.path).toBe('/');
      expect(mod.ROOT_ROUTE.meta.constant).toBe(true);
    });

    it('应该导出 NOT_FOUND_ROUTE', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE).toBeDefined();
      expect(mod.NOT_FOUND_ROUTE.name).toBe('not-found');
      expect(mod.NOT_FOUND_ROUTE.path).toBe('/:pathMatch(.*)*');
      expect(mod.NOT_FOUND_ROUTE.meta.constant).toBe(true);
    });

    it('应该导出 createRootRedirect 函数', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(typeof mod.createRootRedirect).toBe('function');
    });

    it('应该导出 createBuiltinVueRoutes 函数', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(typeof mod.createBuiltinVueRoutes).toBe('function');
    });
  });

  describe('ROOT_ROUTE', () => {
    it('ROOT_ROUTE 应该有 redirect 配置', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.ROOT_ROUTE.redirect).toBeDefined();
    });

    it('ROOT_ROUTE 的 redirect 函数应该返回首页路径', async () => {
      const mod = await import('@/router/routes/builtin');
      const to = { query: {} };
      const result = mod.ROOT_ROUTE.redirect!(to as any);
      expect(result.path).toBe('/home');
    });

    it('ROOT_ROUTE redirect 应该保留 query 参数', async () => {
      const mod = await import('@/router/routes/builtin');
      const to = { query: { token: 'abc' } };
      const result = mod.ROOT_ROUTE.redirect!(to as any);
      expect(result.query).toEqual({ token: 'abc' });
    });
  });

  describe('NOT_FOUND_ROUTE', () => {
    it('NOT_FOUND_ROUTE 应该使用 blank 布局', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.component).toContain('layout.blank');
    });

    it('NOT_FOUND_ROUTE 应该匹配 404 视图', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.component).toContain('view.404');
    });
  });

  describe('createRootRedirect', () => {
    it('应该接受自定义首页路径', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const fn = createRootRedirect('/dashboard');
      const to = { query: {} };
      const result = fn(to as any);
      expect(result.path).toBe('/dashboard');
    });

    it('应该保留 query 参数', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const fn = createRootRedirect('/home');
      const to = { query: { redirect: '/profile' } };
      const result = fn(to as any);
      expect(result.query).toEqual({ redirect: '/profile' });
    });

    it('空 query 时返回空对象', async () => {
      const { createRootRedirect } = await import('@/router/routes/builtin');
      const fn = createRootRedirect('/home');
      const to = { query: {} };
      const result = fn(to as any);
      expect(result.query).toEqual({});
    });
  });

  describe('createBuiltinVueRoutes', () => {
    it('应该返回包含 root 和 not-found 的路由数组', async () => {
      const { createBuiltinVueRoutes } = await import('@/router/routes/builtin');
      const routes = createBuiltinVueRoutes();
      expect(Array.isArray(routes)).toBe(true);
      expect(routes.length).toBeGreaterThanOrEqual(2);
    });
  });
});
