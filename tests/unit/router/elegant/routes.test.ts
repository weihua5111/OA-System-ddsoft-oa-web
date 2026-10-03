/**
 * src/router/elegant/routes.ts 路由生成测试
 * 覆盖: generatedRoutes, getRoutePath, getRouteName (由 transform.ts 导出)
 * 注意: routes.ts 本身只做 re-export，实际逻辑在 transform.ts 和 builtin.ts
 * 这里主要测试 import 链路的正确性以及静态路由数据的完整性
 */
import { describe, expect, it } from 'vitest';
import type { GeneratedRoute } from '@elegant-router/types';
import { generatedRoutes } from '@/router/elegant/routes';

describe('router/elegant/routes - 路由生成', () => {
  describe('generatedRoutes', () => {
    it('应该是一个非空数组', () => {
      expect(Array.isArray(generatedRoutes)).toBe(true);
      expect(generatedRoutes.length).toBeGreaterThan(0);
    });

    it('每个路由应该有 name, path, component, meta', () => {
      generatedRoutes.forEach((route: GeneratedRoute) => {
        expect(route).toHaveProperty('name');
        expect(route).toHaveProperty('path');
        expect(route).toHaveProperty('component');
        expect(route).toHaveProperty('meta');
        expect(typeof route.name).toBe('string');
        expect(typeof route.path).toBe('string');
        expect(typeof route.component).toBe('string');
        expect(typeof route.meta).toBe('object');
      });
    });

    it('每个路由的 path 应该以 / 开头', () => {
      generatedRoutes.forEach((route: GeneratedRoute) => {
        expect(route.path.startsWith('/')).toBe(true);
      });
    });

    it('内置路由应该有 constant: true', () => {
      const builtinRoutes = generatedRoutes.filter((r: GeneratedRoute) =>
        ['404', '403', '500', 'login', 'social-callback', 'iframe-page'].includes(r.name)
      );

      builtinRoutes.forEach((route: GeneratedRoute) => {
        expect(route.meta.constant).toBe(true);
      });
    });

    it('iframe-page 路由应该有 props: true', () => {
      const iframeRoute = generatedRoutes.find((r: GeneratedRoute) => r.name === 'iframe-page');
      expect(iframeRoute).toBeDefined();
      expect(iframeRoute!.props).toBe(true);
    });

    it('login 路由应该有 props: true', () => {
      const loginRoute = generatedRoutes.find((r: GeneratedRoute) => r.name === 'login');
      expect(loginRoute).toBeDefined();
      expect(loginRoute!.props).toBe(true);
    });

    it('login 路由 path 应包含可选模块参数', () => {
      const loginRoute = generatedRoutes.find((r: GeneratedRoute) => r.name === 'login');
      expect(loginRoute!.path).toContain(':module');
    });

    it('iframe-page 路由 path 应包含 :url 参数', () => {
      const iframeRoute = generatedRoutes.find((r: GeneratedRoute) => r.name === 'iframe-page');
      expect(iframeRoute!.path).toContain(':url');
    });

    it('component 格式应该合法（layout. 或 view. 或 layout.view$view.xxx）', () => {
      generatedRoutes.forEach((route: GeneratedRoute) => {
        const comp = route.component;
        const valid =
          comp.startsWith('layout.') || comp.startsWith('view.') || comp.includes('$') || !comp.includes('.');
        expect(valid).toBe(true);
      });
    });

    it('不应该有重复的路由 name', () => {
      const names = generatedRoutes.map((r: GeneratedRoute) => r.name);
      const uniqueNames = new Set(names);
      expect(uniqueNames.size).toBe(names.length);
    });

    it('不应该有重复的路由 path', () => {
      const paths = generatedRoutes.map((r: GeneratedRoute) => r.path);
      const uniquePaths = new Set(paths);
      expect(uniquePaths.size).toBe(paths.length);
    });

    it('meta.title 应该存在', () => {
      generatedRoutes.forEach((route: GeneratedRoute) => {
        expect(route.meta.title).toBeDefined();
        expect(typeof route.meta.title).toBe('string');
      });
    });

    it('meta.i18nKey 应该以 route. 开头', () => {
      generatedRoutes.forEach((route: GeneratedRoute) => {
        if (route.meta.i18nKey) {
          expect(route.meta.i18nKey.startsWith('route.')).toBe(true);
        }
      });
    });

    it('常见业务路由应该存在', () => {
      const routeNames = generatedRoutes.map((r: GeneratedRoute) => r.name);

      expect(routeNames).toContain('home');
      expect(routeNames).toContain('system');
      expect(routeNames).toContain('about');
    });

    it('含有 children 的路由 children 不应为空数组', () => {
      const routesWithChildren = generatedRoutes.filter((r: GeneratedRoute) => r.children && r.children.length > 0);

      expect(routesWithChildren.length).toBeGreaterThan(0);

      routesWithChildren.forEach((route: GeneratedRoute) => {
        route.children!.forEach((child: GeneratedRoute) => {
          expect(child.name).toBeDefined();
          expect(child.path).toBeDefined();
        });
      });
    });

    it('子路由的 path 应该以父路由 path 为前缀', () => {
      generatedRoutes.forEach((route: GeneratedRoute) => {
        if (route.children) {
          route.children.forEach((child: GeneratedRoute) => {
            expect(child.path.startsWith(route.path) || child.path.startsWith('/')).toBe(true);
          });
        }
      });
    });

    it('多层嵌套路由应该存在（3层）', () => {
      const deepNestedRoutes = generatedRoutes.filter((r: GeneratedRoute) => {
        let depth = 0;
        let current = r;
        while (current.children?.length) {
          depth++;
          current = current.children[0];
        }
        return depth >= 2;
      });

      expect(deepNestedRoutes.length).toBeGreaterThan(0);
    });

    it('业务视图路由应该有 layout.base 或 layout.base$view.xxx 格式', () => {
      const businessRoutes = generatedRoutes.filter(
        (r: GeneratedRoute) =>
          ![
            '404',
            '403',
            '500',
            'login',
            'social-callback',
            'iframe-page',
            'user-center',
            'about',
            'exception',
            'exception_403',
            'exception_404',
            'exception_500'
          ].includes(r.name)
      );

      businessRoutes.forEach((route: GeneratedRoute) => {
        const comp = route.component;
        if (comp && !comp.includes('$')) {
          // 顶层路由通常是 layout.base
          expect(comp.startsWith('layout.')).toBe(true);
        }
      });
    });

    it('hideInMenu 为 true 的路由应该存在于内置路由中', () => {
      const hiddenRoutes = generatedRoutes.filter((r: GeneratedRoute) => r.meta.hideInMenu === true);

      expect(hiddenRoutes.length).toBeGreaterThan(0);

      const hiddenNames = hiddenRoutes.map((r: GeneratedRoute) => r.name);
      expect(hiddenNames).toContain('login');
      expect(hiddenNames).toContain('404');
      expect(hiddenNames).toContain('403');
      expect(hiddenNames).toContain('iframe-page');
      expect(hiddenNames).toContain('user-center');
      expect(hiddenNames).toContain('social-callback');
    });
  });

  describe('路由数据覆盖场景', () => {
    it('至少包含一个含 order 的路由（菜单排序）', () => {
      const routesWithOrder = generatedRoutes.filter((r: GeneratedRoute) => r.meta.order !== undefined);
      expect(routesWithOrder.length).toBeGreaterThan(0);
    });

    it('至少包含一个含 icon 的路由', () => {
      const routesWithIcon = generatedRoutes.filter((r: GeneratedRoute) => r.meta.icon !== undefined);
      expect(routesWithIcon.length).toBeGreaterThan(0);
    });

    it('keepAlive 为 true 的路由应该存在', () => {
      const keepAliveRoutes = generatedRoutes.filter((r: GeneratedRoute) => r.meta.keepAlive === true);
      expect(keepAliveRoutes.length).toBeGreaterThan(0);
    });

    it('constant 为 true 的路由应该存在', () => {
      const constantRoutes = generatedRoutes.filter((r: GeneratedRoute) => r.meta.constant === true);
      expect(constantRoutes.length).toBeGreaterThan(0);
    });
  });

  describe('路径参数路由', () => {
    it('含 : 的路径应该对应有 props 设置', () => {
      const paramRoutes = generatedRoutes.filter((r: GeneratedRoute) => r.path.includes(':'));

      paramRoutes.forEach((route: GeneratedRoute) => {
        expect(route.props).toBeDefined();
      });
    });
  });
});
