/**
 * Elegant Router 生成路由测试
 * @description 测试 src/router/elegant/routes.ts 的 generatedRoutes 导出
 * 该文件由 elegant-router 自动生成，测试其导出和结构完整性
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('elegant/routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('generatedRoutes 导出', () => {
    it('应该导出 generatedRoutes 数组', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      expect(Array.isArray(generatedRoutes)).toBe(true);
    });

    it('generatedRoutes 应该包含多个路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      expect(generatedRoutes.length).toBeGreaterThan(0);
    });
  });

  describe('路由结构验证', () => {
    it('每个路由应该有 name 属性', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      generatedRoutes.forEach((route: any) => {
        expect(typeof route.name).toBe('string');
        expect(route.name.length).toBeGreaterThan(0);
      });
    });

    it('每个路由应该有 path 属性', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      generatedRoutes.forEach((route: any) => {
        expect(typeof route.path).toBe('string');
        expect(route.path.startsWith('/')).toBe(true);
      });
    });

    it('每个路由应该有 meta 属性', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      generatedRoutes.forEach((route: any) => {
        expect(route.meta).toBeDefined();
        expect(typeof route.meta).toBe('object');
      });
    });

    it('每个路由应该有 title 在 meta 中', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      generatedRoutes.forEach((route: any) => {
        expect(typeof route.meta.title).toBe('string');
      });
    });
  });

  describe('内置路由验证', () => {
    it('应该包含 403 路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === '403');
      expect(route).toBeDefined();
      expect(route.path).toBe('/403');
      expect(route.component).toBe('layout.blank$view.403');
    });

    it('403 路由应该是 constant', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === '403');
      expect(route.meta.constant).toBe(true);
    });

    it('应该包含 404 路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === '404');
      expect(route).toBeDefined();
      expect(route.path).toBe('/404');
      expect(route.component).toBe('layout.blank$view.404');
    });

    it('404 路由应该是 constant', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === '404');
      expect(route.meta.constant).toBe(true);
    });

    it('应该包含 500 路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === '500');
      expect(route).toBeDefined();
      expect(route.path).toBe('/500');
    });

    it('应该包含 login 路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'login');
      expect(route).toBeDefined();
      expect(route.component).toBe('layout.blank$view.login');
    });

    it('login 路由应该是 constant', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'login');
      expect(route.meta.constant).toBe(true);
    });

    it('login 路由应该在菜单中隐藏', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'login');
      expect(route.meta.hideInMenu).toBe(true);
    });
  });

  describe('社交登录路由验证', () => {
    it('应该包含 social-callback 路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'social-callback');
      expect(route).toBeDefined();
      expect(route.component).toBe('layout.blank$view.social-callback');
    });

    it('social-callback 路由应该是 constant', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'social-callback');
      expect(route.meta.constant).toBe(true);
    });

    it('social-callback 路由应该在菜单中隐藏', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'social-callback');
      expect(route.meta.hideInMenu).toBe(true);
    });
  });

  describe('iframe 页面路由验证', () => {
    it('应该包含 iframe-page 路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route).toBeDefined();
    });

    it('iframe-page 路由应该支持动态 URL 参数', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route.path).toContain(':url');
    });

    it('iframe-page 路由应该启用 props', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route.props).toBe(true);
    });

    it('iframe-page 路由应该是 constant', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route.meta.constant).toBe(true);
    });

    it('iframe-page 路由应该启用 keepAlive', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route.meta.keepAlive).toBe(true);
    });
  });

  describe('嵌套路由验证', () => {
    it('嵌套路由应该包含 children 数组', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const routesWithChildren = generatedRoutes.filter((r: any) => r.children?.length > 0);
      expect(routesWithChildren.length).toBeGreaterThan(0);
    });

    it('嵌套路由的 path 应该正确父子关系', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const parentRoute = generatedRoutes.find((r: any) => r.name === 'system');
      if (parentRoute && parentRoute.children?.length) {
        const child = parentRoute.children[0];
        expect(child.path).toContain('/system');
      }
    });

    it('home 路由应该有 order 属性', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'home');
      expect(route).toBeDefined();
      expect(typeof route.meta.order).toBe('number');
    });

    it('home 路由应该有 icon', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'home');
      expect(route).toBeDefined();
      expect(typeof route.meta.icon).toBe('string');
    });
  });

  describe('user-center 路由验证', () => {
    it('应该包含 user-center 路由', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'user-center');
      expect(route).toBeDefined();
      expect(route.component).toBe('layout.base$view.user-center');
    });

    it('user-center 路由应该在菜单中隐藏', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'user-center');
      expect(route.meta.hideInMenu).toBe(true);
    });

    it('user-center 路由应该有 icon', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'user-center');
      expect(typeof route.meta.icon).toBe('string');
    });
  });

  describe('路由组件格式验证', () => {
    it('带 component 的路由应该使用正确的格式', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const routesWithComponent = generatedRoutes.filter((r: any) => r.component);
      routesWithComponent.forEach((route: any) => {
        expect(
          route.component.startsWith('layout.') || route.component.startsWith('view.')
        ).toBe(true);
      });
    });

    it('单层路由应该使用 layout$view 格式', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const singleLevelRoutes = generatedRoutes.filter((r: any) =>
        r.component?.includes('$')
      );
      singleLevelRoutes.forEach((route: any) => {
        const parts = route.component.split('$');
        expect(parts.length).toBe(2);
        expect(parts[0].startsWith('layout.')).toBe(true);
        expect(parts[1].startsWith('view.')).toBe(true);
      });
    });

    it('嵌套路由应该只有 layout 组件', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const parentRoutes = generatedRoutes.filter((r: any) => r.children?.length);
      parentRoutes.forEach((route: any) => {
        if (route.component) {
          expect(route.component.startsWith('layout.')).toBe(true);
        }
      });
    });
  });

  describe('路由唯一性验证', () => {
    it('所有路由 name 应该唯一', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const names = generatedRoutes.map((r: any) => r.name);
      const uniqueNames = new Set(names);
      expect(uniqueNames.size).toBe(names.length);
    });

    it('所有路由 path 应该唯一', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const paths = generatedRoutes.map((r: any) => r.path);
      const uniquePaths = new Set(paths);
      expect(uniquePaths.size).toBe(paths.length);
    });
  });

  describe('i18nKey 验证', () => {
    it('路由应该有 i18nKey', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      generatedRoutes.forEach((route: any) => {
        expect(typeof route.meta.i18nKey).toBe('string');
        expect(route.meta.i18nKey.length).toBeGreaterThan(0);
      });
    });

    it('i18nKey 应该以 route. 开头', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      generatedRoutes.forEach((route: any) => {
        expect(route.meta.i18nKey.startsWith('route.')).toBe(true);
      });
    });
  });

  describe('系统管理模块', () => {
    it('应该包含 system 模块', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'system');
      expect(route).toBeDefined();
      expect(route.component).toBe('layout.base');
    });

    it('system 模块应该有正确的 order', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'system');
      expect(route.meta.order).toBe(1);
    });
  });

  describe('路由覆盖范围', () => {
    it('应该覆盖首页模块', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'home');
      expect(route).toBeDefined();
    });

    it('应该覆盖 about 模块', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'about');
      expect(route).toBeDefined();
    });

    it('应该覆盖 workflow 模块', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'workflow');
      expect(route).toBeDefined();
    });

    it('应该覆盖 oa 模块', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'oa');
      expect(route).toBeDefined();
    });

    it('应该覆盖 project 模块', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'project');
      expect(route).toBeDefined();
    });

    it('应该覆盖 monitor 模块', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'monitor');
      expect(route).toBeDefined();
    });
  });

  describe('login 模块参数验证', () => {
    it('login 路由应该支持可选模块参数', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'login');
      expect(route.path).toContain(':module');
      expect(route.path).toContain('pwd-login');
      expect(route.path).toContain('code-login');
      expect(route.path).toContain('register');
      expect(route.path).toContain('reset-pwd');
    });

    it('login 路由应该启用 props', async () => {
      const { generatedRoutes } = await import('@/router/elegant/routes');
      const route = generatedRoutes.find((r: any) => r.name === 'login');
      expect(route.props).toBe(true);
    });
  });
});
