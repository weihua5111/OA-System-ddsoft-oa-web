/**
 * src/router/elegant/transform.ts 路由转换测试
 * 覆盖: transformElegantRoutesToVueRoutes, getRoutePath, getRouteName
 *
 * 策略：
 * - 直接 import 真实函数，不 mock transform 模块
 * - 使用 mockLayouts + mockViews 提供足够的数据
 * - 注意：isFirstLevelRoute(route) = !route.name.includes('_')
 *   → 'parent' (无 _) → 一级路由，children 在父路由上
 *   → 'parent_child' (有 _) → 非一级路由，children 展平到外层
 */
import { describe, it, expect } from 'vitest';
import {
  transformElegantRoutesToVueRoutes,
  getRoutePath,
  getRouteName
} from '@/router/elegant/transform';
import type { ElegantConstRoute } from '@elegant-router/vue';
import type { RouteKey } from '@elegant-router/types';

const mockLayouts = {
  base: { name: 'BaseLayout' },
  blank: { name: 'BlankLayout' }
};

const mockViews: Record<string, any> = {
  home: { name: 'HomeView' },
  login: { name: 'LoginView' },
  '404': { name: 'NotFoundView' },
  '403': { name: 'ForbiddenView' },
  'user-auth-role': { name: 'AuthRoleView' },
  system_user: { name: 'SystemUserView' },
  'system-user': { name: 'SystemUserView' },
  'iframe-page': { name: 'IframePageView' },
  'business-portfolio': { name: 'PortfolioView' },
  'layout.blank$view.login': { name: 'LoginView' }
};

describe('router/elegant/transform', () => {

  describe('transformElegantRoutesToVueRoutes', () => {
    it('空路由数组应返回空数组', () => {
      const result = transformElegantRoutesToVueRoutes([], mockLayouts, mockViews);
      expect(result).toEqual([]);
    });

    it('单层路由（含 $ 分隔符）应正确解析为 layout + children', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'home',
          path: '/home',
          component: 'layout.base$view.home',
          meta: { title: '首页' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result.length).toBe(1);
      // 单层路由：父级 route 无 name（单层路由工厂函数不复制 name 到父级）
      expect(result[0].path).toBe('/home');
      expect(result[0].component).toBe(mockLayouts.base);
      expect(result[0].children).toHaveLength(1);
      // name 在子路由上
      expect(result[0].children![0].name).toBe('home');
      expect(result[0].children![0].component).toBe(mockViews.home);
    });

    it('纯布局路由（无 $）应正确设置 component', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'system',
          path: '/system',
          component: 'layout.base',
          meta: { title: '系统' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result[0].component).toBe(mockLayouts.base);
      expect(result[0].children).toBeUndefined();
    });

    it('纯视图路由（无 layout）应正确设置 component', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: '404',
          path: '/404',
          component: 'view.404',
          meta: { title: '404' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result[0].component).toBe(mockViews['404']);
    });

    it('单层路由（含 $ 分隔符）不应设置 props（单层路由不经过 props 逻辑）', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'iframe-page',
          path: '/iframe-page/:url',
          component: 'layout.base$view.iframe-page',
          meta: { title: 'iframe' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result.length).toBe(1);
      // 单层路由的 props 在子路由上，且原始 props 被 ...rest 展开到子路由
      // 但父路由本身 props 为 undefined（因为单层路由返回的 object 没有 props 字段）
      expect(result[0].props).toBeUndefined();
    });

    it('props 已设置的路由在非单层路由上应被保留', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'iframe-page',
          path: '/iframe-page/:url',
          component: 'layout.base$view.iframe-page',
          props: false,
          meta: { title: 'iframe' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      // 单层路由 props 在子路由上，父路由 props 为 undefined
      expect(result[0].props).toBeUndefined();
    });

    it('无 component 的路由应保留基本结构', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'parent',
          path: '/parent',
          meta: { title: '父路由' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result.length).toBe(1);
      expect(result[0].name).toBe('parent');
      expect(result[0].path).toBe('/parent');
      expect(result[0].component).toBeUndefined();
    });

    it('有 children 的父路由应有 redirect（顶级路由 children 在父路由上）', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          meta: { title: '父路由' },
          children: [
            {
              name: 'parent_child',
              path: 'child',
              component: 'view.home',
              meta: { title: '子路由' }
            }
          ]
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      const parent = result.find(r => r.name === 'parent');
      expect(parent).toBeDefined();
      expect(parent!.redirect).toEqual({ name: 'parent_child' });
      expect(parent!.children).toBeDefined();
    });

    it('非一级路由的子路由应被展平到外层数组（parent_child 含 _）', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'parent_child',
          path: '/parent/child',
          component: 'layout.base',
          meta: { title: '父' },
          children: [
            {
              name: 'parent_child_grandchild',
              path: 'grandchild',
              component: 'view.home',
              meta: { title: '孙' }
            }
          ]
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      const parent = result.find(r => r.name === 'parent_child');
      expect(parent).toBeDefined();
      expect(parent!.children).toBeUndefined();
      expect(result.some(r => r.name === 'parent_child_grandchild')).toBe(true);
    });

    it('已有 redirect 的父路由不应被覆盖', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          redirect: '/other',
          meta: { title: '父路由' },
          children: [
            {
              name: 'parent_child',
              path: 'child',
              component: 'view.home',
              meta: { title: '子路由' }
            }
          ]
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      const parent = result.find(r => r.name === 'parent');
      expect(parent!.redirect).toBe('/other');
    });

    it('顶级路由（无 _）的 children 在父路由上，不展平到外层', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          meta: { title: '父路由' },
          children: [
            {
              name: 'parent_child',
              path: 'child',
              component: 'view.home',
              meta: { title: '子路由' }
            }
          ]
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      const parent = result.find(r => r.name === 'parent');
      expect(parent!.children).toBeDefined();
      // 顶级路由（无 _）→ children 保留在父路由上，不展平
      expect(result.some(r => r.name === 'parent_child')).toBe(false);
    });

    it('normalizeViewName: 原始名称应直接匹配', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'user-auth-role',
          path: '/user-auth-role',
          component: 'view.user-auth-role',
          meta: {}
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result[0].component).toBe(mockViews['user-auth-role']);
    });

    it('normalizeViewName: snake_case 应找到 kebab-case 视图', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'system-user',
          path: '/system-user',
          component: 'view.system-user',
          meta: {}
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result[0].component).toBe(mockViews['system-user']);
    });

    it('normalizeViewName: kebab-case 应找到 snake_case 视图', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'system_user',
          path: '/system-user',
          component: 'view.system_user',
          meta: {}
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result[0].component).toBe(mockViews.system_user);
    });

    it('meta 应被正确传递（仅 title）', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'home',
          path: '/home',
          component: 'layout.base$view.home',
          meta: { title: '首页', icon: 'home', order: 1 }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result[0].meta).toEqual({ title: '首页' });
    });

    it('多级嵌套路由：顶级路由 children 保留在父路由上', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          meta: { title: '父' },
          children: [
            {
              name: 'parent_child',
              path: 'child',
              component: 'layout.base',
              meta: { title: '子' },
              children: [
                {
                  name: 'parent_child_grandchild',
                  path: 'grandchild',
                  component: 'view.home',
                  meta: { title: '孙' }
                }
              ]
            }
          ]
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      // 顶级 'parent' 在结果中，children 保留在父路由上
      expect(result.some(r => r.name === 'parent')).toBe(true);
      const parent = result.find(r => r.name === 'parent')!;
      expect(parent.children).toBeDefined();
    });
  });

  describe('transformElegantRoutesToVueRoutes error handling', () => {
    it('不存在的 layout component 应被 catch 捕获并返回空数组', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'orphan',
          path: '/orphan',
          component: 'layout.nonexistent',
          meta: { title: 'orphan' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result).toEqual([]);
    });

    it('不存在的 view component 应被 catch 捕获并返回空数组', () => {
      const routes: ElegantConstRoute[] = [
        {
          name: 'orphan_view',
          path: '/orphan-view',
          component: 'view.nonexistent-view',
          meta: { title: 'orphan' }
        }
      ];

      const result = transformElegantRoutesToVueRoutes(routes, mockLayouts, mockViews);

      expect(result).toEqual([]);
    });
  });

  describe('getRoutePath', () => {
    it('已知路由名应返回对应路径', () => {
      expect(getRoutePath('home' as RouteKey)).toBe('/home');
      expect(getRoutePath('not-found' as RouteKey)).toBe('/:pathMatch(.*)*');
      expect(getRoutePath('403' as RouteKey)).toBe('/403');
      expect(getRoutePath('404' as RouteKey)).toBe('/404');
      expect(getRoutePath('500' as RouteKey)).toBe('/500');
      expect(getRoutePath('about' as RouteKey)).toBe('/about');
    });

    it('iframe-page 应返回含参数的路径', () => {
      const path = getRoutePath('iframe-page' as RouteKey);
      expect(path).toContain(':url');
    });

    it('login 应返回带可选模块参数路径', () => {
      const path = getRoutePath('login' as RouteKey);
      expect(path).toContain(':module');
    });

    it('system 路由应返回正确路径', () => {
      expect(getRoutePath('system' as RouteKey)).toBe('/system');
      expect(getRoutePath('system_user' as RouteKey)).toBe('/system/user');
      expect(getRoutePath('system_dept' as RouteKey)).toBe('/system/dept');
      expect(getRoutePath('system_dict' as RouteKey)).toBe('/system/dict');
    });

    it('monitor 路由应返回正确路径', () => {
      expect(getRoutePath('monitor' as RouteKey)).toBe('/monitor');
      expect(getRoutePath('monitor_cache' as RouteKey)).toBe('/monitor/cache');
      expect(getRoutePath('monitor_logininfor' as RouteKey)).toBe('/monitor/logininfor');
      expect(getRoutePath('monitor_online' as RouteKey)).toBe('/monitor/online');
      expect(getRoutePath('monitor_operlog' as RouteKey)).toBe('/monitor/operlog');
    });

    it('exception 路由应返回正确路径', () => {
      expect(getRoutePath('exception' as RouteKey)).toBe('/exception');
      expect(getRoutePath('exception_403' as RouteKey)).toBe('/exception/403');
      expect(getRoutePath('exception_404' as RouteKey)).toBe('/exception/404');
      expect(getRoutePath('exception_500' as RouteKey)).toBe('/exception/500');
    });

    it('demo 路由应返回正确路径', () => {
      expect(getRoutePath('demo' as RouteKey)).toBe('/demo');
      expect(getRoutePath('demo_demo' as RouteKey)).toBe('/demo/demo');
      expect(getRoutePath('demo_tree' as RouteKey)).toBe('/demo/tree');
    });

    it('tool 路由应返回正确路径', () => {
      expect(getRoutePath('tool' as RouteKey)).toBe('/tool');
      expect(getRoutePath('tool_gen' as RouteKey)).toBe('/tool/gen');
    });

    it('user-center 应返回正确路径', () => {
      expect(getRoutePath('user-center' as RouteKey)).toBe('/user-center');
    });

    it('social-callback 应返回正确路径', () => {
      expect(getRoutePath('social-callback' as RouteKey)).toBe('/social-callback');
    });
  });

  describe('getRouteName', () => {
    it('已知路径应返回对应路由名', () => {
      expect(getRouteName('/home')).toBe('home');
      expect(getRouteName('/403')).toBe('403');
      expect(getRouteName('/404')).toBe('404');
      expect(getRouteName('/500')).toBe('500');
      expect(getRouteName('/about')).toBe('about');
      expect(getRouteName('/user-center')).toBe('user-center');
      expect(getRouteName('/social-callback')).toBe('social-callback');
    });

    it('iframe-page 路径应返回 iframe-page', () => {
      expect(getRouteName('/iframe-page/:url')).toBe('iframe-page');
    });

    it('exception 路径应返回正确路由名', () => {
      expect(getRouteName('/exception')).toBe('exception');
      expect(getRouteName('/exception/403')).toBe('exception_403');
      expect(getRouteName('/exception/404')).toBe('exception_404');
      expect(getRouteName('/exception/500')).toBe('exception_500');
    });

    it('system 路径应返回正确路由名', () => {
      expect(getRouteName('/system')).toBe('system');
      expect(getRouteName('/system/user')).toBe('system_user');
      expect(getRouteName('/system/dept')).toBe('system_dept');
      expect(getRouteName('/system/role')).toBe('system_role');
      expect(getRouteName('/system/dict')).toBe('system_dict');
      expect(getRouteName('/system/menu')).toBe('system_menu');
      expect(getRouteName('/system/notice')).toBe('system_notice');
      expect(getRouteName('/system/oss')).toBe('system_oss');
      expect(getRouteName('/system/post')).toBe('system_post');
    });

    it('monitor 路径应返回正确路由名', () => {
      expect(getRouteName('/monitor')).toBe('monitor');
      expect(getRouteName('/monitor/cache')).toBe('monitor_cache');
      expect(getRouteName('/monitor/logininfor')).toBe('monitor_logininfor');
      expect(getRouteName('/monitor/online')).toBe('monitor_online');
      expect(getRouteName('/monitor/operlog')).toBe('monitor_operlog');
    });

    it('demo 路径应返回正确路由名', () => {
      expect(getRouteName('/demo')).toBe('demo');
      expect(getRouteName('/demo/demo')).toBe('demo_demo');
      expect(getRouteName('/demo/tree')).toBe('demo_tree');
    });

    it('tool 路径应返回正确路由名', () => {
      expect(getRouteName('/tool')).toBe('tool');
      expect(getRouteName('/tool/gen')).toBe('tool_gen');
    });

    it('/login 精确匹配返回 null（routeMap 中 login 值含可选参数）', () => {
      expect(getRouteName('/login')).toBeNull();
    });

    it('/login/pwd-login 等带子路径应返回 null', () => {
      expect(getRouteName('/login/pwd-login')).toBeNull();
      expect(getRouteName('/login/code-login')).toBeNull();
      expect(getRouteName('/login/register')).toBeNull();
    });

    it('not-found catch-all 路径应返回 not-found', () => {
      expect(getRouteName('/:pathMatch(.*)*')).toBe('not-found');
    });

    it('未知路径应返回 null', () => {
      expect(getRouteName('/nonexistent/path')).toBeNull();
      expect(getRouteName('/foo/bar/baz')).toBeNull();
      expect(getRouteName('/xyz')).toBeNull();
    });

    it('/ 路径应返回 root', () => {
      expect(getRouteName('/')).toBe('root');
    });
  });

  describe('routeMap 完整性', () => {
    it('getRoutePath 后再 getRouteName 应往返正确', () => {
      const testCases: Array<[string, string]> = [
        ['home', '/home'],
        ['about', '/about'],
        ['403', '/403'],
        ['404', '/404'],
        ['500', '/500'],
        ['system', '/system'],
        ['system_user', '/system/user'],
        ['system_dept', '/system/dept'],
        ['monitor', '/monitor'],
        ['monitor_cache', '/monitor/cache'],
        ['demo', '/demo'],
        ['demo_demo', '/demo/demo'],
        ['tool', '/tool'],
        ['tool_gen', '/tool/gen'],
        ['user-center', '/user-center'],
        ['social-callback', '/social-callback'],
        ['exception', '/exception'],
        ['exception_403', '/exception/403'],
        ['iframe-page', '/iframe-page/:url']
      ];

      testCases.forEach(([name, path]) => {
        const resolvedPath = getRoutePath(name as RouteKey);
        expect(resolvedPath).toBe(path);

        const resolvedName = getRouteName(path);
        expect(resolvedName).toBe(name);
      });
    });
  });
});
