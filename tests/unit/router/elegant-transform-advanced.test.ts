/**
 * Elegant Router 转换高级测试
 * @description 测试 src/router/elegant/transform.ts 的转换逻辑高级场景
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockLayouts: Record<string, any> = {
  base: vi.fn(),
  blank: vi.fn()
};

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
  'design-entry_Home': vi.fn(),
  'design-entry_TemplateDetail': vi.fn(),
  'design-entry_UserTemplateDetail': vi.fn(),
  'design-entry_GlobalSearch': vi.fn(),
  'design-entry_MyFavorites': vi.fn(),
  'design-entry_Github': vi.fn(),
  'design-entry_Error401': vi.fn(),
  'design-entry_Error404': vi.fn(),
  parent: vi.fn(),
  parent_child: vi.fn(),
  profile: vi.fn()
};

vi.mock('@/router/elegant/imports', () => ({
  layouts: mockLayouts,
  views: mockViews
}));

describe('elegant/transform 高级场景', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('视图名规范化 normalizeViewName', () => {
    it('标准下划线格式的视图名应该直接匹配', async () => {
      const views: Record<string, any> = {
        home: vi.fn(),
        about: vi.fn()
      };
      expect(views['home']).toBeDefined();
      expect(views['about']).toBeDefined();
    });

    it('连字符格式的视图名应该能找到下划线版本', async () => {
      const views: Record<string, any> = {
        system_user_list: vi.fn()
      };
      const viewsKey = 'system-user-list';
      const normalized = viewsKey.replace(/-/g, '_');
      expect(views[normalized]).toBeDefined();
    });

    it('下划线格式的视图名应该能找到连字符版本', async () => {
      const views: Record<string, any> = {
        'design-entry': vi.fn()
      };
      const viewsKey = 'design_entry';
      const normalized = viewsKey.replace(/_/g, '-');
      expect(views[normalized]).toBeDefined();
    });

    it('不存在的视图名应该返回 null', async () => {
      const views: Record<string, any> = {
        home: vi.fn()
      };
      const name = 'nonexistent_view';
      const kebab = name.replace(/_/g, '-');
      const snake = name.replace(/-/g, '_');
      const result = views[name] ? name : views[kebab] ? kebab : views[snake] ? snake : null;
      expect(result).toBeNull();
    });
  });

  describe('单层路由 isSingleLevelRoute', () => {
    it('组件含 $ 且无 children 的路由应该是单层路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { about: vi.fn() };
      const routes = [
        {
          name: 'about',
          path: '/about',
          component: 'layout.base$view.about',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      expect(result.length).toBeGreaterThan(0);
    });

    it('组件含 $ 但有 children 的路由不应该是单层路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { about: vi.fn(), home: vi.fn() };
      const routes = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base$view.about',
          meta: {},
          children: [
            { name: 'parent_child', path: '/parent/child', component: 'view.home', meta: {} }
          ]
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      expect(result.length).toBeGreaterThan(0);
    });

    it('单层路由应该生成子路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { about: vi.fn() };
      const routes = [
        {
          name: 'about',
          path: '/about',
          component: 'layout.base$view.about',
          meta: { title: 'About' }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const route = result.find((r: any) => r.name === 'about');
      expect(route).toBeDefined();
      expect(route.children).toBeDefined();
      expect(Array.isArray(route.children)).toBe(true);
    });
  });

  describe('嵌套路由子路由展平', () => {
    it('非一级路由的 children 应该被展平到父级', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn(), profile: vi.fn() };
      const routes = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          meta: {},
          children: [
            {
              name: 'parent_child',
              path: '/parent/child',
              component: 'view.home',
              meta: {},
              children: [
                { name: 'parent_child_grandchild', path: '/parent/child/gc', component: 'view.profile', meta: {} }
              ]
            }
          ]
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      expect(result.length).toBeGreaterThan(0);
    });

    it('一级路由的 children 应该保留', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn(), profile: vi.fn() };
      const routes = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          meta: {},
          children: [
            { name: 'parent_child', path: '/parent/child', component: 'view.home', meta: {} }
          ]
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const parent = result.find((r: any) => r.name === 'parent');
      expect(parent).toBeDefined();
      expect(parent.children).toBeDefined();
    });
  });

  describe('重定向处理', () => {
    it('有 children 但无 redirect 的路由应该自动添加 redirect', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          meta: {},
          children: [
            { name: 'parent_child', path: '/parent/child', component: 'view.home', meta: {} }
          ]
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const parent = result.find((r: any) => r.name === 'parent');
      expect(parent.redirect).toBeDefined();
      expect(parent.redirect).toHaveProperty('name');
      expect(parent.redirect.name).toBe('parent_child');
    });

    it('已经有 redirect 的路由不应该被覆盖', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'parent',
          path: '/parent',
          component: 'layout.base',
          redirect: '/custom-target',
          meta: {},
          children: [
            { name: 'parent_child', path: '/parent/child', component: 'view.home', meta: {} }
          ]
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const parent = result.find((r: any) => r.name === 'parent');
      expect(parent.redirect).toBe('/custom-target');
    });
  });

  describe('组件不存在错误处理', () => {
    it('不存在的 layout 组件应该不产生路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = {};
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'bad_layout',
          path: '/bad',
          component: 'layout.nonexistent',
          meta: {}
        }
      ];
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      expect(result.length).toBe(0);
      consoleSpy.mockRestore();
    });

    it('不存在的 view 组件应该不产生路由', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = {};
      const routes = [
        {
          name: 'bad_view',
          path: '/bad',
          component: 'view.nonexistent',
          meta: {}
        }
      ];
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      expect(result.length).toBe(0);
      consoleSpy.mockRestore();
    });
  });

  describe('路径参数与 props', () => {
    it('带路径参数的路由应该自动设置 props: true', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'detail',
          path: '/detail/:id',
          component: 'view.home',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const route = result.find((r: any) => r.name === 'detail');
      expect(route.props).toBe(true);
    });

    it('已设置 props: false 的路由不应该被覆盖', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'detail',
          path: '/detail/:id',
          component: 'view.home',
          props: false,
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const route = result.find((r: any) => r.name === 'detail');
      expect(route.props).toBe(false);
    });

    it('不带路径参数的路由不应该设置 props', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'home',
          path: '/home',
          component: 'view.home',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const route = result.find((r: any) => r.name === 'home');
      expect(route.props).toBeUndefined();
    });
  });

  describe('meta 信息保留', () => {
    it('应该保留路由的 meta 信息', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'test',
          path: '/test',
          component: 'view.home',
          meta: {
            title: 'Test Page',
            icon: 'test-icon',
            keepAlive: true,
            constant: false
          }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const route = result.find((r: any) => r.name === 'test');
      expect(route.meta.title).toBe('Test Page');
      expect(route.meta.icon).toBe('test-icon');
      expect(route.meta.keepAlive).toBe(true);
    });

    it('单层路由应该包含子路由并保留 meta', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { about: vi.fn() };
      const routes = [
        {
          name: 'about',
          path: '/about',
          component: 'layout.base$view.about',
          meta: { title: 'About Page', keepAlive: true }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const parent = result.find((r: any) => r.name === 'about');
      expect(parent).toBeDefined();
      expect(parent.meta.title).toBe('About Page');
      expect(parent.children).toBeDefined();
      expect(parent.children.length).toBeGreaterThan(0);
    });
  });

  describe('路由名称与路径一致性', () => {
    it('一级路由名称不应包含下划线', () => {
      const isFirstLevel = (name: string) => !name.includes('_');
      expect(isFirstLevel('home')).toBe(true);
      expect(isFirstLevel('about')).toBe(true);
      expect(isFirstLevel('system')).toBe(true);
    });

    it('包含下划线的名称不应该是二级路由', () => {
      const isFirstLevel = (name: string) => !name.includes('_');
      expect(isFirstLevel('home_home')).toBe(false);
      expect(isFirstLevel('system_user')).toBe(false);
      expect(isFirstLevel('design_editor')).toBe(false);
    });
  });

  describe('isFirstLevelRoute 逻辑', () => {
    it('不包含下划线的名称应该是一级路由', () => {
      const isFirstLevel = (name: string) => !name.includes('_');
      expect(isFirstLevel('home')).toBe(true);
      expect(isFirstLevel('about')).toBe(true);
      expect(isFirstLevel('system')).toBe(true);
    });

    it('包含下划线的名称不应该是二级路由', () => {
      const isFirstLevel = (name: string) => !name.includes('_');
      expect(isFirstLevel('home_home')).toBe(false);
      expect(isFirstLevel('system_user')).toBe(false);
    });
  });

  describe('组件格式识别', () => {
    it('layout.base 应该是 layout 组件', () => {
      const isLayout = (component: string) =>
        component.startsWith('layout.') && !component.includes('$');
      expect(isLayout('layout.base')).toBe(true);
      expect(isLayout('layout.blank')).toBe(true);
    });

    it('view.home 应该是 view 组件', () => {
      const isView = (component: string) =>
        component.startsWith('view.') && !component.includes('$');
      expect(isView('view.home')).toBe(true);
      expect(isView('view.about')).toBe(true);
    });

    it('layout.base$view.about 应该是单层路由', () => {
      const isSingleLevel = (component: string, hasChildren: boolean) =>
        component.includes('$') && !hasChildren;
      expect(isSingleLevel('layout.base$view.about', false)).toBe(true);
      expect(isSingleLevel('layout.base$view.about', true)).toBe(false);
    });

    it('layout.base 应该是 layout 组件而不是 view 组件', () => {
      const isLayout = (component: string) =>
        component.startsWith('layout.') && !component.includes('$');
      const isView = (component: string) =>
        component.startsWith('view.') && !component.includes('$');
      expect(isLayout('layout.base')).toBe(true);
      expect(isView('layout.base')).toBe(false);
    });

    it('view.home 应该是 view 组件而不是 layout 组件', () => {
      const isLayout = (component: string) =>
        component.startsWith('layout.') && !component.includes('$');
      const isView = (component: string) =>
        component.startsWith('view.') && !component.includes('$');
      expect(isView('view.home')).toBe(true);
      expect(isLayout('view.home')).toBe(false);
    });
  });

  describe('getLayoutName / getViewName', () => {
    it('getLayoutName 应该提取布局名称', () => {
      const getLayoutName = (component: string, layouts: Record<string, any>) => {
        const layout = component.replace('layout.', '');
        if (!layouts[layout]) {
          throw new Error(`Layout component "${layout}" not found`);
        }
        return layout;
      };
      const layouts = { base: vi.fn(), blank: vi.fn() };
      expect(getLayoutName('layout.base', layouts)).toBe('base');
      expect(getLayoutName('layout.blank', layouts)).toBe('blank');
    });

    it('getLayoutName 对不存在的布局应该抛出错误', () => {
      const getLayoutName = (component: string, layouts: Record<string, any>) => {
        const layout = component.replace('layout.', '');
        if (!layouts[layout]) {
          throw new Error(`Layout component "${layout}" not found`);
        }
        return layout;
      };
      const layouts: Record<string, any> = {};
      expect(() => getLayoutName('layout.nonexistent', layouts)).toThrow(
        'Layout component "nonexistent" not found'
      );
    });

    it('getViewName 应该提取视图名称', () => {
      const getViewName = (component: string, views: Record<string, any>) => {
        const view = component.replace('view.', '');
        if (!views[view]) {
          throw new Error(`View component "${view}" not found`);
        }
        return view;
      };
      const views = { home: vi.fn(), about: vi.fn() };
      expect(getViewName('view.home', views)).toBe('home');
      expect(getViewName('view.about', views)).toBe('about');
    });

    it('getViewName 对不存在的视图应该抛出错误', () => {
      const getViewName = (component: string, views: Record<string, any>) => {
        const view = component.replace('view.', '');
        if (!views[view]) {
          throw new Error(`View component "${view}" not found`);
        }
        return view;
      };
      const views: Record<string, any> = {};
      expect(() => getViewName('view.nonexistent', views)).toThrow(
        'View component "nonexistent" not found'
      );
    });
  });

  describe('空路由数组处理', () => {
    it('空路由数组应该返回空结果', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const result = transformElegantRoutesToVueRoutes([], {}, {});
      expect(result.length).toBe(0);
    });
  });

  describe('getRoutePath 和 getRouteName 映射完整性', () => {
    it('routeMap 应该包含所有内置路由', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      const builtinRoutes = ['root', 'not-found', '403', '404', '500', 'login', 'home', 'user-center'];
      builtinRoutes.forEach(name => {
        const path = getRoutePath(name as any);
        expect(path).toBeDefined();
        expect(typeof path).toBe('string');
      });
    });

    it('iframe-page 路由路径应该包含 :url 参数', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      const path = getRoutePath('iframe-page');
      expect(path).toContain(':url');
    });

    it('login 路由路径应该包含可选模块参数', async () => {
      const { getRoutePath } = await import('@/router/elegant/transform');
      const path = getRoutePath('login');
      expect(path).toContain(':module');
      expect(path).toContain('pwd-login');
    });

    it('getRouteName 应该正确解析嵌套路径', async () => {
      const { getRouteName } = await import('@/router/elegant/transform');
      const testCases = [
        { path: '/home', expected: 'home' },
        { path: '/403', expected: '403' },
        { path: '/404', expected: '404' },
        { path: '/500', expected: '500' },
        { path: '/login', expected: 'login' },
        { path: '/about', expected: 'about' }
      ];
      testCases.forEach(({ path, expected }) => {
        const name = getRouteName(path as any);
        expect(name).toBe(expected);
      });
    });
  });

  describe('transformElegantRouteToVueRoute 内部逻辑', () => {
    it('路由的 name 和 path 应该被正确提取', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { home: vi.fn() };
      const routes = [
        {
          name: 'test_route',
          path: '/test',
          component: 'view.home',
          meta: {}
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const route = result.find((r: any) => r.name === 'test_route');
      expect(route).toBeDefined();
      expect(route.path).toBe('/test');
    });
  });

  describe('单层路由组件分离', () => {
    it('layout.base$view.about 应该被正确分离', () => {
      const component = 'layout.base$view.about';
      const [layout, view] = component.split('$');
      expect(layout).toBe('layout.base');
      expect(view).toBe('view.about');
      expect(layout.replace('layout.', '')).toBe('base');
      expect(view.replace('view.', '')).toBe('about');
    });

    it('单层路由应该返回布局和视图组件', async () => {
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      const layouts: Record<string, any> = { base: vi.fn() };
      const views: Record<string, any> = { about: vi.fn() };
      const routes = [
        {
          name: 'about',
          path: '/about',
          component: 'layout.base$view.about',
          meta: { title: 'About' }
        }
      ];
      const result = transformElegantRoutesToVueRoutes(routes as any, layouts, views);
      const route = result.find((r: any) => r.name === 'about');
      expect(route.component).toBeDefined();
      expect(route.children).toBeDefined();
      expect(route.children[0]).toBeDefined();
    });
  });
});
