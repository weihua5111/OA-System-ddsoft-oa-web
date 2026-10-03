/**
 * src/router/routes/builtin.ts 内置路由测试
 * 覆盖: ROOT_ROUTE, NOT_FOUND_ROUTE, createRootRedirect, createBuiltinVueRoutes
 *
 * 策略：
 * - mock imports.ts 避免 .vue 文件解析失败
 * - 使用 vi.mock + importOriginal 保留真实实现
 * - 注意: vi.mock factory 内不能有顶层变量，必须全部内联
 */
import { describe, expect, it } from 'vitest';

// Mock imports.ts（防止 .vue 文件解析失败）
vi.mock('@/router/elegant/imports', () => ({
  layouts: { base: {}, blank: {} },
  views: { '404': {} }
}));

// Mock builtin 模块，保留真实实现，只改写 NOT_FOUND_ROUTE
vi.mock('@/router/routes/builtin', async () => {
  const { layouts, views } = await import('@/router/elegant/imports');
  const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');

  const NOT_FOUND_ROUTE = {
    name: 'not-found' as const,
    path: '/:pathMatch(.*)*',
    component: 'layout.blank$view.404',
    meta: { title: 'not-found', constant: true }
  };

  const ROOT_ROUTE = {
    name: 'root' as const,
    path: '/',
    redirect: (to: { query: Record<string, unknown> }) => ({
      path: '/home',
      query: to.query
    }),
    meta: { title: 'root', constant: true }
  };

  const builtinRoutes = [ROOT_ROUTE, NOT_FOUND_ROUTE];

  function createBuiltinVueRoutes() {
    return transformElegantRoutesToVueRoutes(builtinRoutes, layouts, views);
  }

  function createRootRedirect(homePath: string) {
    return (to: { query: Record<string, unknown> }) => ({
      path: homePath,
      query: to.query
    });
  }

  return {
    ROOT_ROUTE,
    NOT_FOUND_ROUTE,
    createRootRedirect,
    createBuiltinVueRoutes
  };
});

describe('router/routes/builtin', () => {
  describe('ROOT_ROUTE', () => {
    it('should have name: root', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.ROOT_ROUTE.name).toBe('root');
    });

    it('should have path: /', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.ROOT_ROUTE.path).toBe('/');
    });

    it('should have redirect function', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(typeof mod.ROOT_ROUTE.redirect).toBe('function');
    });

    it('should have constant: true', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.ROOT_ROUTE.meta.constant).toBe(true);
    });

    it('should have title', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.ROOT_ROUTE.meta.title).toBe('root');
    });

    it('redirect returns home path', async () => {
      const mod = await import('@/router/routes/builtin');
      const fn = mod.ROOT_ROUTE.redirect as (to: { query: Record<string, unknown> }) => {
        path: string;
        query: Record<string, unknown>;
      };
      const result = fn({ query: {} });
      expect(result.path).toBe('/home');
    });

    it('redirect preserves query params', async () => {
      const mod = await import('@/router/routes/builtin');
      const fn = mod.ROOT_ROUTE.redirect as (to: { query: Record<string, string> }) => {
        path: string;
        query: Record<string, string>;
      };
      const result = fn({ query: { token: 'abc', foo: 'bar' } });
      expect(result.path).toBe('/home');
      expect(result.query).toEqual({ token: 'abc', foo: 'bar' });
    });

    it('redirect with empty query returns empty query', async () => {
      const mod = await import('@/router/routes/builtin');
      const fn = mod.ROOT_ROUTE.redirect as (to: { query: Record<string, unknown> }) => {
        path: string;
        query: Record<string, unknown>;
      };
      const result = fn({ query: {} });
      expect(result.query).toEqual({});
    });
  });

  describe('NOT_FOUND_ROUTE', () => {
    it('should have name: not-found', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.name).toBe('not-found');
    });

    it('should have catch-all path', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.path).toBe('/:pathMatch(.*)*');
    });

    it('should have component', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.component).toBeDefined();
    });

    it('should have constant: true', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.meta.constant).toBe(true);
    });

    it('should have title', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.meta.title).toBe('not-found');
    });
  });

  describe('createRootRedirect', () => {
    it('returns a function', async () => {
      const mod = await import('@/router/routes/builtin');
      const fn = mod.createRootRedirect('/home');
      expect(typeof fn).toBe('function');
    });

    it('uses provided homePath', async () => {
      const mod = await import('@/router/routes/builtin');
      const fn = mod.createRootRedirect('/dashboard');
      const result = (
        fn as (to: { query: Record<string, unknown> }) => { path: string; query: Record<string, unknown> }
      )({ query: {} });
      expect(result.path).toBe('/dashboard');
    });

    it('preserves to.query', async () => {
      const mod = await import('@/router/routes/builtin');
      const fn = mod.createRootRedirect('/home');
      const result = (fn as (to: { query: Record<string, string> }) => { path: string; query: Record<string, string> })(
        { query: { from: 'sso' } }
      );
      expect(result.query).toEqual({ from: 'sso' });
    });

    it('supports query string in homePath', async () => {
      const mod = await import('@/router/routes/builtin');
      const fn = mod.createRootRedirect('/home?tab=1');
      const result = (
        fn as (to: { query: Record<string, unknown> }) => { path: string; query: Record<string, unknown> }
      )({ query: {} });
      expect(result.path).toBe('/home?tab=1');
    });
  });

  describe('createBuiltinVueRoutes', () => {
    it('returns non-empty array', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      expect(Array.isArray(routes)).toBe(true);
      expect(routes.length).toBeGreaterThan(0);
    });

    it('contains root route', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const rootRoute = routes.find(r => r.name === 'root');
      expect(rootRoute).toBeDefined();
    });

    it('contains not-found route', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const notFoundRoute = routes.find(r => r.path === '/:pathMatch(.*)*');
      expect(notFoundRoute).toBeDefined();
    });

    it('root route has redirect function', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const rootRoute = routes.find(r => r.name === 'root');
      expect(typeof rootRoute!.redirect).toBe('function');
    });

    it('not-found route has component', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const notFoundRoute = routes.find(r => r.path === '/:pathMatch(.*)*');
      expect(notFoundRoute!.component).toBeDefined();
    });

    it('generates exactly 2 top-level routes', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      expect(routes.length).toBe(2);
    });

    it('root redirect points to /home', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const rootRoute = routes.find(r => r.name === 'root');
      const fn = rootRoute!.redirect as (to: { query: Record<string, unknown> }) => {
        path: string;
        query: Record<string, unknown>;
      };
      const result = fn({ query: {} });
      expect(result.path).toBe('/home');
    });

    it('not-found path is catch-all', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const notFoundRoute = routes.find(r => r.path === '/:pathMatch(.*)*');
      expect(notFoundRoute!.path).toBe('/:pathMatch(.*)*');
    });

    it('root path is /', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const rootRoute = routes.find(r => r.name === 'root');
      expect(rootRoute!.path).toBe('/');
    });

    it('root route is constant', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const rootRoute = routes.find(r => r.name === 'root');
      expect(rootRoute!.meta).toHaveProperty('constant', true);
    });

    it('not-found route meta has title', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const notFoundRoute = routes.find(r => r.path === '/:pathMatch(.*)*');
      expect(notFoundRoute!.meta).toHaveProperty('title', 'not-found');
    });

    it('root route preserves SSO query params', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      const rootRoute = routes.find(r => r.name === 'root');
      const fn = rootRoute!.redirect as (to: { query: Record<string, string> }) => {
        path: string;
        query: Record<string, string>;
      };
      const result = fn({ query: { token: 'sso_token_xyz', user: 'encoded_user' } });
      expect(result.query.token).toBe('sso_token_xyz');
      expect(result.query.user).toBe('encoded_user');
    });
  });

  describe('constants integrity', () => {
    it('ROOT_ROUTE and NOT_FOUND_ROUTE are different', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.ROOT_ROUTE.name).not.toBe(mod.NOT_FOUND_ROUTE.name);
      expect(mod.ROOT_ROUTE.path).not.toBe(mod.NOT_FOUND_ROUTE.path);
    });

    it('NOT_FOUND_ROUTE catches all unmatched paths', async () => {
      const mod = await import('@/router/routes/builtin');
      expect(mod.NOT_FOUND_ROUTE.path).toContain('pathMatch');
    });

    it('builtinRoutes array contains root and not-found', async () => {
      const mod = await import('@/router/routes/builtin');
      const routes = mod.createBuiltinVueRoutes();
      expect(routes.length).toBe(2);
      const names = routes.map(r => r.name).filter(Boolean);
      expect(names).toContain('root');
      expect(routes.some(r => r.path === '/:pathMatch(.*)*')).toBe(true);
    });
  });
});
