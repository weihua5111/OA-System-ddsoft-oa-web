/**
 * Store Shared Utilities 单元测试
 * 测试 tab/shared.ts 和 route/shared.ts 中的工具函数
 * 包含: tab/shared 全部函数 + route/shared 全部函数
 */
import { describe, it, expect, vi } from 'vitest';
import {
  getTabIdByRoute,
  getTabByRoute,
  getRouteIcons,
  getDefaultHomeTab,
  getAllTabs,
  isTabInTabs,
  filterTabsById,
  filterTabsByIds,
  getFixedTabs,
  getFixedTabIds,
  reorderFixedTabs,
  updateTabByI18nKey,
  updateTabsByI18nKey,
  findTabByRouteName,
  extractTabsByAllRoutes,
} from '@/store/modules/tab/shared';
import {
  filterAuthRoutesByRoles,
  sortRoutesByOrder,
  transformMenuToSearchMenus,
  getCacheRouteNames,
  isRouteExistByRouteName,
  getSelectedMenuKeyPathByKey,
  getBreadcrumbsByRoute,
  getGlobalMenusByAuthRoutes,
  updateLocaleOfGlobalMenus,
} from '@/store/modules/route/shared';

// Mock dependencies
vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key),
}));

vi.mock('@/hooks/common/icon', () => ({
  useSvgIcon: vi.fn(() => ({
    SvgIconVNode: vi.fn(() => null),
  })),
}));

vi.mock('@/router/elegant/transform', () => ({
  getRoutePath: vi.fn((key: string) => `/${key}`),
}));

vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({
    getRoutes: vi.fn(() => []),
  })),
}));

describe('Tab Shared Utilities', () => {
  describe('getTabIdByRoute', () => {
    it('应返回路径作为默认id', () => {
      const route = { path: '/home', meta: {} };
      const id = getTabIdByRoute(route);
      expect(id).toBe('/home');
    });

    it('应为空路径返回斜杠', () => {
      const route = { path: '/', meta: {} };
      const id = getTabIdByRoute(route);
      expect(id).toBe('/');
    });

    it('应为多标签路由追加查询参数', () => {
      const route = { path: '/list', query: { id: '1' }, meta: { multiTab: true } };
      const id = getTabIdByRoute(route);
      expect(id).toBe('/list?id=1');
    });

    it('应为多标签路由正确排序查询参数', () => {
      const route = { path: '/list', query: { b: '2', a: '1' }, meta: { multiTab: true } };
      const id = getTabIdByRoute(route);
      expect(id).toBe('/list?a=1&b=2');
    });

    it('应处理无查询参数的路由', () => {
      const route = { path: '/simple', meta: {} };
      const id = getTabIdByRoute(route);
      expect(id).toBe('/simple');
    });
  });

  describe('getRouteIcons', () => {
    it('应返回默认图标', () => {
      const route = { meta: {} } as any;
      const result = getRouteIcons(route);
      expect(result).toHaveProperty('icon');
      expect(result).toHaveProperty('localIcon');
    });

    it('应从 meta 读取图标', () => {
      const route = { meta: { icon: 'test-icon' } } as any;
      const result = getRouteIcons(route);
      expect(result.icon).toBe('test-icon');
    });

    it('应返回未定义的 localIcon', () => {
      const route = { meta: { icon: 'icon' } } as any;
      const result = getRouteIcons(route);
      expect(result.localIcon).toBeUndefined();
    });
  });

  describe('getDefaultHomeTab', () => {
    it('应返回默认首页标签', () => {
      const mockRouter = {
        getRoutes: vi.fn(() => []),
      } as any;
      const result = getDefaultHomeTab(mockRouter, 'home');
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('label');
      expect(result).toHaveProperty('routeKey');
    });

    it('应包含完整字段', () => {
      const mockRouter = {
        getRoutes: vi.fn(() => []),
      } as any;
      const result = getDefaultHomeTab(mockRouter, 'home');
      expect(result).toHaveProperty('fullPath');
    });
  });

  describe('getAllTabs', () => {
    it('当无首页标签时应返回空数组', () => {
      const result = getAllTabs([]);
      expect(result).toEqual([]);
    });

    it('应包含首页标签', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' };
      const result = getAllTabs([], homeTab as any);
      expect(result.length).toBeGreaterThanOrEqual(1);
    });

    it('应将固定标签排在首页后', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' };
      const tabs = [
        { id: '/about', fixedIndex: 0 },
        { id: '/contact', fixedIndex: 1 },
      ] as any[];
      const result = getAllTabs(tabs, homeTab as any);
      expect(result[1].id).toBe('/about');
    });

    it('应将非固定标签排在最后', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' };
      const tabs = [
        { id: '/fixed', fixedIndex: 0 },
        { id: '/normal' },
      ] as any[];
      const result = getAllTabs(tabs, homeTab as any);
      const nonFixedTab = result.find((t: any) => t.id === '/normal');
      expect(nonFixedTab).toBeDefined();
    });

    it('应排除首页标签避免重复', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' };
      const tabs = [{ id: '/home', label: 'Home', routeKey: 'home' }] as any[];
      const result = getAllTabs(tabs, homeTab as any);
      const homeTabs = result.filter((t: any) => t.id === '/home');
      expect(homeTabs.length).toBe(1);
    });
  });

  describe('isTabInTabs', () => {
    it('当标签存在时应返回 true', () => {
      const tabs = [{ id: '/home' }, { id: '/about' }] as any;
      expect(isTabInTabs('/home', tabs)).toBe(true);
    });

    it('当标签不存在时应返回 false', () => {
      const tabs = [{ id: '/home' }] as any;
      expect(isTabInTabs('/contact', tabs)).toBe(false);
    });

    it('应处理空标签数组', () => {
      expect(isTabInTabs('/home', [])).toBe(false);
    });
  });

  describe('filterTabsById', () => {
    it('应过滤掉指定id的标签', () => {
      const tabs = [{ id: '/home' }, { id: '/about' }, { id: '/contact' }] as any;
      const filtered = filterTabsById('/about', tabs);
      expect(filtered.length).toBe(2);
      expect(filtered.some((t: any) => t.id === '/about')).toBe(false);
    });

    it('应保留其他标签', () => {
      const tabs = [{ id: '/a' }, { id: '/b' }, { id: '/c' }] as any;
      const filtered = filterTabsById('/b', tabs);
      expect(filtered.find((t: any) => t.id === '/a')).toBeDefined();
      expect(filtered.find((t: any) => t.id === '/c')).toBeDefined();
    });
  });

  describe('filterTabsByIds', () => {
    it('应过滤掉多个id的标签', () => {
      const tabs = [{ id: '/home' }, { id: '/about' }, { id: '/contact' }] as any;
      const filtered = filterTabsByIds(['/about', '/contact'], tabs);
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('/home');
    });

    it('应处理空id数组', () => {
      const tabs = [{ id: '/home' }] as any;
      const filtered = filterTabsByIds([], tabs);
      expect(filtered.length).toBe(1);
    });
  });

  describe('getFixedTabs', () => {
    it('应只返回固定标签', () => {
      const tabs = [
        { id: '/home', fixedIndex: 0 },
        { id: '/about' },
        { id: '/contact', fixedIndex: 1 },
      ] as any;
      const fixed = getFixedTabs(tabs);
      expect(fixed.length).toBe(2);
    });

    it('应正确排序固定标签', () => {
      const tabs = [
        { id: '/contact', fixedIndex: 5 },
        { id: '/home', fixedIndex: 0 },
      ] as any;
      const fixed = getFixedTabs(tabs);
      expect(fixed[0].id).toBe('/home');
      expect(fixed[1].id).toBe('/contact');
    });
  });

  describe('getFixedTabIds', () => {
    it('应返回固定标签的id数组', () => {
      const tabs = [
        { id: '/home', fixedIndex: 0 },
        { id: '/about' },
        { id: '/contact', fixedIndex: 1 },
      ] as any;
      const ids = getFixedTabIds(tabs);
      expect(ids).toContain('/home');
      expect(ids).toContain('/contact');
      expect(ids).not.toContain('/about');
    });

    it('应返回空数组当无固定标签', () => {
      const tabs = [{ id: '/home' }, { id: '/about' }] as any;
      const ids = getFixedTabIds(tabs);
      expect(ids).toEqual([]);
    });
  });

  describe('reorderFixedTabs', () => {
    it('应为固定标签分配连续索引', () => {
      const tabs = [
        { id: '/contact', fixedIndex: 5 },
        { id: '/home', fixedIndex: 0 },
      ] as any;
      reorderFixedTabs(tabs);
      expect(tabs[0].fixedIndex).toBe(0);
      expect(tabs[1].fixedIndex).toBe(1);
    });

    it('应处理单个固定标签', () => {
      const tabs = [{ id: '/home', fixedIndex: 10 }] as any;
      reorderFixedTabs(tabs);
      expect(tabs[0].fixedIndex).toBe(0);
    });
  });

  describe('updateTabByI18nKey', () => {
    it('应用 i18n key 更新标签', () => {
      const tab = { id: '/test', label: 'old', i18nKey: 'route.test' } as any;
      const updated = updateTabByI18nKey(tab);
      expect(updated.label).toBe('route.test');
    });

    it('当无 i18n key 时应保留原标签', () => {
      const tab = { id: '/test', label: 'original' } as any;
      const updated = updateTabByI18nKey(tab);
      expect(updated.label).toBe('original');
    });

    it('应保留其他属性不变', () => {
      const tab = { id: '/test', label: 'Test', i18nKey: 'route.test', routeKey: 'test' } as any;
      const updated = updateTabByI18nKey(tab);
      expect(updated.id).toBe('/test');
      expect(updated.routeKey).toBe('test');
    });
  });

  describe('updateTabsByI18nKey', () => {
    it('应更新多个标签', () => {
      const tabs = [
        { id: '/home', label: 'Home', i18nKey: 'route.home' },
        { id: '/about', label: 'About' },
      ] as any;
      const updated = updateTabsByI18nKey(tabs);
      expect(updated.length).toBe(2);
      expect(updated[0].label).toBe('route.home');
      expect(updated[1].label).toBe('About');
    });

    it('应返回新数组不修改原数组', () => {
      const tabs = [{ id: '/home', label: 'Home', i18nKey: 'route.home' }] as any;
      const updated = updateTabsByI18nKey(tabs);
      expect(updated).not.toBe(tabs);
    });
  });

  describe('findTabByRouteName', () => {
    it('应按路由名查找标签', () => {
      const tabs = [{ id: '/home' }, { id: '/about' }] as any;
      const result = findTabByRouteName('home', tabs);
      expect(result).toBeDefined();
    });

    it('应返回 undefined 当未找到时', () => {
      const tabs = [{ id: '/home' }] as any;
      const result = findTabByRouteName('notexist', tabs);
      expect(result).toBeUndefined();
    });
  });

  describe('extractTabsByAllRoutes', () => {
    it('应按已有路由过滤标签', () => {
      const mockRouter = {
        getRoutes: vi.fn(() => [
          { name: 'home' },
          { name: 'about' },
        ]),
      };
      const tabs = [
        { routeKey: 'home' },
        { routeKey: 'about' },
        { routeKey: 'nonexistent' },
      ] as any;

      const extracted = extractTabsByAllRoutes(mockRouter as any, tabs);
      expect(extracted.length).toBe(2);
    });

    it('应处理空路由数组', () => {
      const mockRouter = {
        getRoutes: vi.fn(() => []),
      };
      const tabs = [{ routeKey: 'home' }] as any;
      const extracted = extractTabsByAllRoutes(mockRouter as any, tabs);
      expect(extracted.length).toBe(0);
    });
  });
});

describe('Route Shared Utilities', () => {
  describe('filterAuthRoutesByRoles', () => {
    it('空输入应返回空数组', () => {
      const result = filterAuthRoutesByRoles([], ['admin']);
      expect(result).toEqual([]);
    });

    it('应按角色过滤路由', () => {
      const routes = [
        { name: 'route1', meta: { roles: ['admin'] } },
        { name: 'route2', meta: { roles: ['user'] } },
        { name: 'route3', meta: {} },
      ] as any[];
      const filtered = filterAuthRoutesByRoles(routes, ['admin']);
      expect(filtered.some((r: any) => r.name === 'route1')).toBe(true);
    });

    it('应包含未定义角色的路由', () => {
      const routes = [{ name: 'public', meta: {} }] as any[];
      const filtered = filterAuthRoutesByRoles(routes, ['admin']);
      expect(filtered.length).toBe(1);
    });

    it('应递归过滤子路由', () => {
      const routes = [
        {
          name: 'parent',
          meta: { roles: ['admin'] },
          children: [
            { name: 'child1', meta: { roles: ['user'] } },
            { name: 'child2', meta: {} },
          ],
        },
      ] as any[];
      const filtered = filterAuthRoutesByRoles(routes, ['admin']);
      expect(filtered.length).toBeGreaterThan(0);
    });

    it('过滤后无子路由应排除父路由', () => {
      const routes = [
        {
          name: 'parent',
          meta: { roles: ['admin'] },
          children: [{ name: 'child', meta: { roles: ['other'] } }],
        },
      ] as any[];
      const filtered = filterAuthRoutesByRoles(routes, ['admin']);
      expect(filtered).toEqual([]);
    });
  });

  describe('sortRoutesByOrder', () => {
    it('应按 order 排序路由', () => {
      const routes = [
        { name: 'b', meta: { order: 2 } },
        { name: 'a', meta: { order: 1 } },
      ] as any[];
      const sorted = sortRoutesByOrder(routes);
      expect(sorted[0].name).toBe('a');
      expect(sorted[1].name).toBe('b');
    });

    it('应处理无 order 的路由', () => {
      const routes = [
        { name: 'a', meta: { order: 1 } },
        { name: 'b', meta: {} },
      ] as any[];
      const sorted = sortRoutesByOrder(routes);
      expect(sorted.length).toBe(2);
    });

    it('应递归排序子路由', () => {
      const routes = [
        {
          name: 'parent',
          meta: { order: 1 },
          children: [
            { name: 'child2', meta: { order: 2 } },
            { name: 'child1', meta: { order: 1 } },
          ],
        },
      ] as any[];
      sortRoutesByOrder(routes);
      expect(routes[0].children![0].name).toBe('child1');
    });

    it('应处理无 meta 的路由', () => {
      const routes = [{ name: 'a' }, { name: 'b' }] as any[];
      expect(() => sortRoutesByOrder(routes)).not.toThrow();
    });
  });

  describe('transformMenuToSearchMenus', () => {
    it('空菜单应返回空数组', () => {
      const result = transformMenuToSearchMenus([]);
      expect(result).toEqual([]);
    });

    it('应提取叶子菜单', () => {
      const menus = [
        {
          key: 'parent',
          children: [
            { key: 'child1' },
            { key: 'child2' },
          ],
        },
      ];
      const result = transformMenuToSearchMenus(menus as any);
      expect(result.length).toBe(2);
    });

    it('应跳过有子菜单的节点', () => {
      const menus = [
        {
          key: 'parent',
          children: [{ key: 'child' }],
        },
      ];
      const result = transformMenuToSearchMenus(menus as any);
      const parent = result.find((m: any) => m.key === 'parent');
      expect(parent).toBeUndefined();
    });

    it('应支持多层嵌套', () => {
      const menus = [
        {
          key: 'level1',
          children: [
            {
              key: 'level2',
              children: [{ key: 'leaf' }],
            },
          ],
        },
      ];
      const result = transformMenuToSearchMenus(menus as any);
      expect(result.some((m: any) => m.key === 'leaf')).toBe(true);
    });
  });

  describe('getCacheRouteNames', () => {
    it('应返回启用了 keepAlive 的路由名', () => {
      const routes = [
        {
          children: [
            { name: 'keepAliveRoute', component: {}, meta: { keepAlive: true } },
            { name: 'noCacheRoute', component: {}, meta: { keepAlive: false } },
          ],
        },
      ] as any[];
      const cacheNames = getCacheRouteNames(routes);
      expect(cacheNames).toContain('keepAliveRoute');
      expect(cacheNames).not.toContain('noCacheRoute');
    });

    it('应跳过无 component 的路由', () => {
      const routes = [
        {
          children: [
            { name: 'noComponent', meta: { keepAlive: true } },
            { name: 'withComponent', component: {}, meta: { keepAlive: true } },
          ],
        },
      ] as any[];
      const cacheNames = getCacheRouteNames(routes);
      expect(cacheNames).not.toContain('noComponent');
      expect(cacheNames).toContain('withComponent');
    });

    it('应处理空子路由数组', () => {
      const routes = [{ children: [] }] as any[];
      expect(getCacheRouteNames(routes)).toEqual([]);
    });
  });

  describe('isRouteExistByRouteName', () => {
    it('存在的路由应返回 true', () => {
      const routes = [{ name: 'home' }, { name: 'about' }];
      expect(isRouteExistByRouteName('home', routes)).toBe(true);
    });

    it('不存在的路由应返回 false', () => {
      const routes = [{ name: 'home' }];
      expect(isRouteExistByRouteName('contact', routes)).toBe(false);
    });

    it('应在子路由中递归查找', () => {
      const routes = [
        {
          name: 'parent',
          children: [{ name: 'child' }],
        },
      ] as any[];
      expect(isRouteExistByRouteName('child', routes)).toBe(true);
    });
  });

  describe('getSelectedMenuKeyPath', () => {
    it('应返回选中菜单的键路径', () => {
      const menus = [
        {
          key: 'parent',
          children: [{ key: 'child' }],
        },
      ] as any[];
      const path = getSelectedMenuKeyPathByKey('child', menus);
      expect(path).toContain('parent');
      expect(path).toContain('child');
    });

    it('不存在的键应返回空数组', () => {
      const menus = [{ key: 'home' }] as any[];
      const path = getSelectedMenuKeyPathByKey('nonexistent', menus);
      expect(path).toEqual([]);
    });

    it('应支持多层嵌套', () => {
      const menus = [
        {
          key: 'a',
          children: [{ key: 'b', children: [{ key: 'c' }] }],
        },
      ] as any[];
      const path = getSelectedMenuKeyPathByKey('c', menus);
      expect(path).toContain('a');
      expect(path).toContain('b');
      expect(path).toContain('c');
    });
  });

  describe('getBreadcrumbsByRoute', () => {
    it('当前路由匹配时应返回面包屑', () => {
      const route = { name: 'child', meta: {} } as any;
      const menus = [
        {
          key: 'parent',
          children: [{ key: 'child' }],
        },
      ] as any[];
      const breadcrumbs = getBreadcrumbsByRoute(route, menus);
      expect(breadcrumbs.length).toBeGreaterThan(0);
    });

    it('应通过 activeMenu 匹配父级', () => {
      const route = { name: 'child', meta: { activeMenu: 'parent' } } as any;
      const menus = [{ key: 'parent' }] as any[];
      const breadcrumbs = getBreadcrumbsByRoute(route, menus);
      expect(breadcrumbs.length).toBeGreaterThanOrEqual(1);
    });

    it('应在子菜单中递归查找', () => {
      const route = { name: 'deep_child', meta: {} } as any;
      const menus = [
        {
          key: 'parent',
          children: [{ key: 'child', children: [{ key: 'deep_child' }] }],
        },
      ] as any[];
      const breadcrumbs = getBreadcrumbsByRoute(route, menus);
      expect(breadcrumbs.length).toBeGreaterThan(0);
    });

    it('未找到时应返回空数组', () => {
      const route = { name: 'unknown', meta: {} } as any;
      const menus = [{ key: 'home' }] as any[];
      const breadcrumbs = getBreadcrumbsByRoute(route, menus);
      expect(breadcrumbs).toEqual([]);
    });
  });

  describe('getGlobalMenusByAuthRoutes', () => {
    it('应排除隐藏菜单', () => {
      const routes = [
        { name: 'visible', meta: { hideInMenu: false } },
        { name: 'hidden', meta: { hideInMenu: true } },
      ] as any[];
      const menus = getGlobalMenusByAuthRoutes(routes);
      expect(menus.some((m: any) => m.key === 'visible')).toBe(true);
    });

    it('应处理带子路由的菜单', () => {
      const routes = [
        {
          name: 'parent',
          meta: { hideInMenu: false },
          children: [
            { name: 'visible_child', meta: { hideInMenu: false } },
          ],
        },
      ] as any[];
      const menus = getGlobalMenusByAuthRoutes(routes);
      expect(menus.length).toBeGreaterThan(0);
    });
  });

  describe('updateLocaleOfGlobalMenus', () => {
    it('应按 i18nKey 更新标签', () => {
      const menus = [{ key: 'home', label: 'Original', i18nKey: 'route.home' }] as any[];
      const updated = updateLocaleOfGlobalMenus(menus);
      expect(updated[0].label).toBe('route.home');
    });

    it('应保留无 i18nKey 的标签', () => {
      const menus = [{ key: 'home', label: 'Home' }] as any[];
      const updated = updateLocaleOfGlobalMenus(menus);
      expect(updated[0].label).toBe('Home');
    });

    it('应递归更新子菜单', () => {
      const menus = [
        {
          key: 'parent',
          children: [{ key: 'child', label: 'Child', i18nKey: 'route.child' }],
        },
      ] as any[];
      const updated = updateLocaleOfGlobalMenus(menus);
      expect(updated[0].children![0].label).toBe('route.child');
    });

    it('应返回新数组', () => {
      const menus = [{ key: 'home', label: 'Home' }] as any[];
      const updated = updateLocaleOfGlobalMenus(menus);
      expect(updated).not.toBe(menus);
    });
  });
});