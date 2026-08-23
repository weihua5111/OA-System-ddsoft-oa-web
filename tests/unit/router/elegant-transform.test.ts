/**
 * 路由转换工具测试
 * @description 测试 src/router/elegant/transform.ts 的路由转换逻辑
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockViews: Record<string, any> = {
  home: vi.fn(),
  '403': vi.fn(),
  '404': vi.fn(),
  login: vi.fn(),
  'user-center': vi.fn(),
  about: vi.fn(),
  'design-entry': vi.fn(),
  'design-entry_Editor': vi.fn(),
  'design-entry_Preview': vi.fn(),
  parent: vi.fn(),
  parent_child: vi.fn()
};

const mockLayouts: Record<string, any> = {
  base: vi.fn(),
  blank: vi.fn()
};

vi.mock('@/router/elegant/imports', () => ({
  layouts: mockLayouts,
  views: mockViews
}));

describe('elegant/transform', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('导出函数', () => {
    it('应该导出 transformElegantRoutesToVueRoutes', async () => {
      const mod = await import('@/router/elegant/transform');
      expect(typeof mod.transformElegantRoutesToVueRoutes).toBe('function');
    });

    it('应该导出 getRoutePath', async () => {
      const mod = await import('@/router/elegant/transform');
      expect(typeof mod.getRoutePath).toBe('function');
    });

    it('应该导出 getRouteName', async () => {
      const mod = await import('@/router/elegant/transform');
      expect(typeof mod.getRouteName).toBe('function');
    });
  });

  describe('getRoutePath', () => {
    it('应该返回正确路径 - home', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('home')).toBe('/home');
    });

    it('应该返回正确路径 - 404', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('404')).toBe('/404');
    });

    it('应该返回正确路径 - 500', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('500')).toBe('/500');
    });

    it('应该返回正确路径 - login', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('login')).toBe('/login/:module(pwd-login|code-login|register|reset-pwd|bind-wechat)?');
    });

    it('应该返回正确路径 - root', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('root')).toBe('/');
    });

    it('应该返回正确路径 - not-found', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('not-found')).toBe('/:pathMatch(.*)*');
    });

    it('应该返回正确路径 - iframe-page', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('iframe-page')).toBe('/iframe-page/:url');
    });

    it('应该返回正确路径 - system_user', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('system_user')).toBe('/system/user');
    });

    it('应该返回正确路径 - monitor_online', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('monitor_online')).toBe('/monitor/online');
    });

    it('应该返回正确路径 - system_oss-config', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('system_oss-config')).toBe('/system/oss-config');
    });
  });

  describe('getRouteName', () => {
    it('应该从路径返回路由名 - /home', async () => {
      const { getRouteName } = await import('@/router/elegant/transform');
      expect(getRouteName('/home')).toBe('home');
    });

    it('应该从路径返回路由名 - /login', async () => {
      const { getRouteName } = await import('@/router/elegant/transform');
      expect(getRouteName('/login')).toBe('login');
    });

    it('应该从路径返回路由名 - /404', async () => {
      const { getRouteName } = await import('@/router/elegant/transform');
      expect(getRouteName('/404')).toBe('404');
    });

    it('未知路径应该返回 null', async () => {
      const { getRouteName } = await import('@/router/elegant/transform');
      expect(getRouteName('/unknown/path')).toBeNull();
    });

    it('根路径应该返回 null', async () => {
      const { getRouteName } = await import('@/router/elegant/transform');
      expect(getRouteName('/')).toBeNull();
    });

    it('多级路径应该返回路由名', async () => {
      const { getRouteName } = await import('@/router/elegant/transform');
      expect(getRouteName('/monitor/online')).toBe('monitor_online');
    });
  });

  describe('transformElegantRoutesToVueRoutes - 单层路由 (layout$view)', () => {
    it('应该转换 layout$view 格式的路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const inputRoutes = [
        {
          name: 'about',
          path: '/about',
          component: 'layout.base$view.about',
          meta: { title: 'about' }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, mockLayouts, mockViews);
      expect(result.length).toBeGreaterThan(0);
    });

    it('单层路由应该保留 name 和 path', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const inputRoutes = [
        {
          name: 'about',
          path: '/about',
          component: 'layout.base$view.about',
          meta: { title: 'about' }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, mockLayouts, mockViews);
      const route = result.find((r: any) => r.name === 'about');
      expect(route).toBeDefined();
      expect(route.path).toBe('/about');
    });
  });

  describe('transformElegantRoutesToVueRoutes - 嵌套路由', () => {
    it('应该处理带 children 的路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const inputRoutes = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          meta: { title: 'parent' },
          children: [
            {
              name: 'parent_child',
              path: '/parent/child',
              component: 'view.parent_child',
              meta: { title: 'child' }
            }
          ]
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, mockLayouts, mockViews);
      expect(result.length).toBeGreaterThan(0);
    });

    it('带 children 但无 redirect 时应该自动添加 redirect', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const inputRoutes = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          children: [
            { name: 'parent_child', path: '/parent/child', component: 'view.parent_child' }
          ]
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, mockLayouts, mockViews);
      const parentRoute = result.find((r: any) => r.name === 'parent');
      expect(parentRoute.redirect).toBeDefined();
    });
  });

  describe('视图名规范化', () => {
    it('下划线格式的视图名应该能找到视图', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const inputRoutes = [
        {
          name: 'test_route',
          path: '/test',
          component: 'view.home',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, mockLayouts, mockViews);
      expect(result.length).toBeGreaterThan(0);
    });

    it('连字符格式的视图名应该能找到下划线版本', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const viewsWithKebab: Record<string, any> = {
        'design-entry': vi.fn(),
        'design-entry_Editor': vi.fn()
      };
      const layouts: Record<string, any> = { base: vi.fn() };
      const inputRoutes = [
        {
          name: 'design_editor',
          path: '/design/editor',
          component: 'view.design-entry_Editor',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, layouts, viewsWithKebab);
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('路由元信息', () => {
    it('应该保留路由的 meta 信息', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const inputRoutes = [
        {
          name: 'test',
          path: '/test',
          component: 'view.home',
          meta: { title: 'Test', icon: 'test-icon', keepAlive: true }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, mockLayouts, mockViews);
      const route = result.find((r: any) => r.name === 'test');
      expect(route).toBeDefined();
      expect(route.meta?.title).toBe('Test');
    });
  });

  describe('动态路由参数', () => {
    it('带路径参数的路由应该自动设置 props: true', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const inputRoutes = [
        {
          name: 'iframe_page',
          path: '/iframe-page/:url',
          component: 'view.home',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, mockLayouts, mockViews);
      const route = result.find((r: any) => r.name === 'iframe_page');
      expect(route).toBeDefined();
      expect(route.props).toBe(true);
    });
  });

  describe('错误处理', () => {
    it('不存在的 layout 应该不产生路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const badLayouts: Record<string, any> = {};
      const inputRoutes = [
        {
          name: 'bad_route',
          path: '/bad',
          component: 'layout.nonexistent',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(inputRoutes as any, badLayouts, mockViews);
      expect(result.length).toBe(0);
    });
  });

  describe('routeMap 完整性', () => {
    it('routeMap 应该包含根路径映射', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      const result = getRoutePath('root');
      expect(result).toBe('/');
    });

    it('routeMap 应该包含异常路径映射', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      expect(getRoutePath('exception')).toBe('/exception');
      expect(getRoutePath('exception_403')).toBe('/exception/403');
    });

    it('getRoutePath 和 getRouteName 应该互为逆操作（标准路由）', async () => {
      const { getRoutePath, getRouteName } = await import('@/router/elegant/transform');
      const names = ['home', 'login', '404', '500', 'user-center'] as const;
      names.forEach(name => {
        const path = getRoutePath(name);
        const resolvedName = getRouteName(path);
        expect(resolvedName).toBe(name);
      });
    });
  });
});
