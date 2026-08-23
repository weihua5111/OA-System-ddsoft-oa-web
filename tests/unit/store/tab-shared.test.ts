/**
 * Tab Shared Utilities 单元测试
 * 测试 src/store/modules/tab/shared.ts 中未在 shared.test.ts 中直接覆盖的函数
 * 包括: getTabByRoute（含内部辅助函数 getRouteIcons/getGlobalMenuByBaseRoute）,
 *       getDefaultHomeTab, filterTabsById, filterTabsByIds
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getAllTabs,
  getTabIdByRoute,
  getTabByRoute,
  getRouteIcons,
  getDefaultHomeTab,
  getFixedTabs,
  getFixedTabIds,
  reorderFixedTabs,
  updateTabByI18nKey,
  updateTabsByI18nKey,
  findTabByRouteName,
  isTabInTabs,
  filterTabsById,
  filterTabsByIds,
  extractTabsByAllRoutes,
} from '@/store/modules/tab/shared';

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key),
}));

vi.mock('@/hooks/common/icon', () => ({
  useSvgIcon: vi.fn(() => ({
    SvgIconVNode: vi.fn(() => 'mock-icon-component'),
  })),
}));

vi.mock('@/router/elegant/transform', () => ({
  getRoutePath: vi.fn((key: string) => `/${key}`),
}));

const ORIGINAL_ENV = { ...import.meta.env };
beforeEach(() => {
  Object.assign(import.meta.env, { VITE_MENU_ICON: 'carbon:dot-mark' });
});
afterEach(() => {
  Object.assign(import.meta.env, ORIGINAL_ENV);
});

describe('Tab Shared Utilities', () => {

  // ===== getTabByRoute =====
  describe('getTabByRoute', () => {
    it('should build complete tab object', () => {
      const route = {
        name: 'test-route',
        path: '/test',
        fullPath: '/test',
        meta: {
          title: 'Test Page',
          icon: 'icon-test',
          localIcon: 'menu-test',
          fixedIndexInTab: 0,
        },
      } as any;

      const tab = getTabByRoute(route);

      expect(tab.id).toBe('/test');
      expect(tab.label).toBe('Test Page');
      expect(tab.routeKey).toBe('test-route');
      expect(tab.routePath).toBe('/test');
      expect(tab.fullPath).toBe('/test');
      expect(tab.fixedIndex).toBe(0);
    });

    it('should use i18n key as label', () => {
      const route = {
        name: 'i18n-route',
        path: '/i18n',
        meta: { title: 'route.i18n', i18nKey: 'route.i18n' },
      } as any;

      const tab = getTabByRoute(route);

      expect(tab.label).toBe('route.i18n');
      expect(tab.i18nKey).toBe('route.i18n');
    });

    it('should use default icon when meta.icon is empty', () => {
      const route = { name: 'no-icon', path: '/no-icon', meta: {} } as any;
      const tab = getTabByRoute(route);
      expect(tab.icon).toBeTruthy();
    });

    it('should handle matched routes (multi-level)', () => {
      const route = {
        name: 'matched-route',
        path: '/matched',
        meta: { title: 'Original', icon: 'parent-icon' },
        matched: [{
          name: 'matched-route',
          meta: { title: 'Matched', icon: 'matched-icon', localIcon: 'matched-local' },
        }],
      } as any;

      const tab = getTabByRoute(route);

      expect(tab.icon).toBe('matched-icon');
      expect(tab.localIcon).toBe('matched-local');
    });

    it('should preserve all optional properties', () => {
      const route = {
        name: 'full-route',
        path: '/full',
        fullPath: '/full?tab=1',
        meta: {
          title: 'Full Page',
          i18nKey: 'route.full',
          fixedIndexInTab: 2,
          icon: 'full-icon',
          localIcon: 'full-local',
        },
      } as any;

      const tab = getTabByRoute(route);

      expect(tab.routePath).toBe('/full');
      expect(tab.fullPath).toBe('/full?tab=1');
      expect(tab.fixedIndex).toBe(2);
    });
  });

  // ===== getRouteIcons =====
  describe('getRouteIcons', () => {
    it('should return default icon when meta does not exist', () => {
      const route = {} as any;
      const result = getRouteIcons(route);
      expect(result.icon).toBeTruthy();
    });

    it('should return icon and localIcon from meta', () => {
      const route = {
        meta: { icon: 'custom-icon', localIcon: 'custom-local' },
      } as any;

      const result = getRouteIcons(route);

      expect(result.icon).toBe('custom-icon');
      expect(result.localIcon).toBe('custom-local');
    });

    it('should extract from matched', () => {
      const route = {
        name: 'test',
        meta: { icon: 'default' },
        matched: [{ name: 'test', meta: { icon: 'from-matched', localIcon: 'local-from-matched' } }],
      } as any;

      const result = getRouteIcons(route);

      expect(result.icon).toBe('from-matched');
      expect(result.localIcon).toBe('local-from-matched');
    });

    it('should return undefined localIcon when matched has no meta', () => {
      const route = {
        name: 'test',
        meta: { icon: 'fallback-icon', localIcon: 'fallback-local' },
        matched: [{ name: 'test' }],
      } as any;

      const result = getRouteIcons(route);

      expect(result.icon).toBe('fallback-icon');
      // currentRoute.meta is undefined, so currentRoute?.meta?.localIcon === undefined
      expect(result.localIcon).toBeUndefined();
    });
  });

  // ===== getDefaultHomeTab =====
  describe('getDefaultHomeTab', () => {
    it('should return basic home tab object', () => {
      const mockRouter = { getRoutes: vi.fn(() => []) } as any;
      const homeTab = getDefaultHomeTab(mockRouter, 'home');

      expect(homeTab.id).toBe('/home');
      expect(homeTab.routeKey).toBe('home');
      expect(homeTab.routePath).toBe('/home');
      expect(homeTab.fullPath).toBe('/home');
    });

    it('should call getTabByRoute when route exists', () => {
      const mockRoute = {
        name: 'home',
        path: '/home',
        fullPath: '/home',
        meta: { title: 'Home Page', fixedIndexInTab: 0 },
      };
      const mockRouter = { getRoutes: vi.fn(() => [mockRoute]) } as any;

      const homeTab = getDefaultHomeTab(mockRouter, 'home');

      expect(homeTab.label).toBe('Home Page');
    });

    it('should resolve homeRouteName parameter', () => {
      const mockRouter = { getRoutes: vi.fn(() => []) } as any;
      const homeTab = getDefaultHomeTab(mockRouter, 'dashboard');

      expect(homeTab.id).toBe('/dashboard');
      expect(homeTab.routeKey).toBe('dashboard');
    });
  });

  // ===== getAllTabs =====
  describe('getAllTabs', () => {
    it('should return empty array when no homeTab', () => {
      expect(getAllTabs([])).toEqual([]);
      expect(getAllTabs([], undefined)).toEqual([]);
    });

    it('should place homeTab first', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' } as any;
      const tabs = [{ id: '/about' }, { id: '/contact' }] as any[];
      const result = getAllTabs(tabs, homeTab);
      expect(result[0].id).toBe('/home');
    });

    it('should sort fixed tabs by fixedIndex ascending', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' } as any;
      const tabs = [
        { id: '/b', fixedIndex: 1 },
        { id: '/a', fixedIndex: 0 },
      ] as any[];

      const result = getAllTabs(tabs, homeTab);

      expect(result[1].id).toBe('/a');
      expect(result[2].id).toBe('/b');
    });

    it('should place non-fixed tabs after fixed ones', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' } as any;
      const tabs = [
        { id: '/fixed', fixedIndex: 0 },
        { id: '/normal1' },
        { id: '/normal2' },
      ] as any[];

      const result = getAllTabs(tabs, homeTab);

      const fixedIdx = result.findIndex((t: any) => t.id === '/fixed');
      const n1Idx = result.findIndex((t: any) => t.id === '/normal1');
      const n2Idx = result.findIndex((t: any) => t.id === '/normal2');

      expect(fixedIdx).toBeLessThan(n1Idx);
      expect(n1Idx).toBeLessThan(n2Idx);
    });

    it('should exclude homeTab to avoid duplication', () => {
      const homeTab = { id: '/home', label: 'Home', routeKey: 'home' } as any;
      const tabs = [{ id: '/home', label: 'Home', routeKey: 'home' }] as any[];
      const result = getAllTabs(tabs, homeTab);
      const homeCount = result.filter((t: any) => t.id === '/home').length;
      expect(homeCount).toBe(1);
    });

    it('should use newLabel to update tab label', () => {
      const homeTab = {
        id: '/home',
        label: 'Home',
        routeKey: 'home',
        newLabel: 'New Home',
      } as any;

      const result = getAllTabs([], homeTab);

      expect(result[0].label).toBe('New Home');
    });

    it('should prefer newLabel over oldLabel', () => {
      const homeTab = {
        id: '/home',
        label: 'Home',
        routeKey: 'home',
        oldLabel: 'Old Home',
        newLabel: 'New Home',
      } as any;

      const result = getAllTabs([], homeTab);

      expect(result[0].label).toBe('New Home');
    });
  });

  // ===== isTabInTabs =====
  describe('isTabInTabs', () => {
    it('should return true when tab exists', () => {
      const tabs = [{ id: '/home' }, { id: '/about' }] as any[];
      expect(isTabInTabs('/home', tabs)).toBe(true);
    });

    it('should return false when tab does not exist', () => {
      const tabs = [{ id: '/home' }] as any[];
      expect(isTabInTabs('/contact', tabs)).toBe(false);
    });

    it('should return false for empty array', () => {
      expect(isTabInTabs('/home', [])).toBe(false);
    });
  });

  // ===== filterTabsById =====
  describe('filterTabsById', () => {
    it('should filter out tab with specified id', () => {
      const tabs = [{ id: '/a' }, { id: '/b' }, { id: '/c' }] as any[];
      const result = filterTabsById('/b', tabs);
      expect(result.length).toBe(2);
      expect(result.some((t: any) => t.id === '/b')).toBe(false);
    });

    it('should preserve order of remaining tabs', () => {
      const tabs = [{ id: '/a' }, { id: '/b' }, { id: '/c' }] as any[];
      const result = filterTabsById('/a', tabs);
      expect(result[0].id).toBe('/b');
      expect(result[1].id).toBe('/c');
    });

    it('should return original array when id does not exist', () => {
      const tabs = [{ id: '/a' }] as any[];
      expect(filterTabsById('/none', tabs).length).toBe(1);
    });
  });

  // ===== filterTabsByIds =====
  describe('filterTabsByIds', () => {
    it('should filter out multiple ids', () => {
      const tabs = [{ id: '/a' }, { id: '/b' }, { id: '/c' }] as any[];
      const result = filterTabsByIds(['/a', '/c'], tabs);
      expect(result.length).toBe(1);
      expect(result[0].id).toBe('/b');
    });

    it('should return original array when ids is empty', () => {
      const tabs = [{ id: '/a' }] as any[];
      expect(filterTabsByIds([], tabs).length).toBe(1);
    });

    it('should return empty array when all ids match', () => {
      const tabs = [{ id: '/a' }, { id: '/b' }] as any[];
      expect(filterTabsByIds(['/a', '/b'], tabs).length).toBe(0);
    });
  });

  // ===== extractTabsByAllRoutes =====
  describe('extractTabsByAllRoutes', () => {
    it('should filter tabs by existing routes', () => {
      const mockRouter = {
        getRoutes: vi.fn(() => [
          { name: 'home' },
          { name: 'about' },
          { name: 'contact' },
        ]),
      };
      const tabs = [
        { routeKey: 'home' },
        { routeKey: 'about' },
        { routeKey: 'nonexistent' },
      ] as any[];

      const result = extractTabsByAllRoutes(mockRouter as any, tabs);

      expect(result.length).toBe(2);
      expect(result.some((t: any) => t.routeKey === 'nonexistent')).toBe(false);
    });

    it('should return empty array when routes are empty', () => {
      const mockRouter = { getRoutes: vi.fn(() => []) } as any;
      const tabs = [{ routeKey: 'home' }] as any[];
      expect(extractTabsByAllRoutes(mockRouter, tabs)).toEqual([]);
    });

    it('should return empty array when tabs are empty', () => {
      const mockRouter = { getRoutes: vi.fn(() => [{ name: 'home' }]) } as any;
      expect(extractTabsByAllRoutes(mockRouter, [])).toEqual([]);
    });
  });

  // ===== getFixedTabs =====
  describe('getFixedTabs', () => {
    it('should return only tabs with fixedIndex', () => {
      const tabs = [
        { id: '/a', fixedIndex: 0 },
        { id: '/b' },
        { id: '/c', fixedIndex: 1 },
      ] as any[];

      const result = getFixedTabs(tabs);

      expect(result.length).toBe(2);
      expect(result.every((t: any) => t.fixedIndex !== undefined)).toBe(true);
    });

    it('should return tabs in original order (not sorted by getFixedTabs itself)', () => {
      // getFixedTabs only FILTERS - does NOT sort. Sorting happens in getAllTabs.
      const tabs = [
        { id: '/z', fixedIndex: 5 },
        { id: '/a', fixedIndex: 0 },
        { id: '/m', fixedIndex: 2 },
      ] as any[];

      const result = getFixedTabs(tabs);

      // Only two fixed tabs are returned (skips '/z' which has fixedIndex 5?)
      // Wait, all three have fixedIndex - let's check
      // Actually all have fixedIndex so result has 3 items, in original order
      expect(result.length).toBe(3);
      // Original order is preserved (no sorting)
      expect(result[0].id).toBe('/z');
      expect(result[1].id).toBe('/a');
      expect(result[2].id).toBe('/m');
    });

    it('should return empty array when no fixed tabs', () => {
      const tabs = [{ id: '/a' }, { id: '/b' }] as any[];
      expect(getFixedTabs(tabs)).toEqual([]);
    });
  });

  // ===== getFixedTabIds =====
  describe('getFixedTabIds', () => {
    it('should return ids of fixed tabs', () => {
      const tabs = [
        { id: '/a', fixedIndex: 0 },
        { id: '/b' },
        { id: '/c', fixedIndex: 1 },
      ] as any[];

      const result = getFixedTabIds(tabs);

      expect(result).toContain('/a');
      expect(result).toContain('/c');
      expect(result).not.toContain('/b');
    });

    it('should return empty array when no fixed tabs', () => {
      const tabs = [{ id: '/a' }] as any[];
      expect(getFixedTabIds(tabs)).toEqual([]);
    });
  });

  // ===== reorderFixedTabs =====
  describe('reorderFixedTabs', () => {
    it('should reassign consecutive fixedIndex to fixed tabs', () => {
      const tabs = [
        { id: '/z', fixedIndex: 10 },
        { id: '/a', fixedIndex: 0 },
        { id: '/m', fixedIndex: 5 },
      ] as any[];

      reorderFixedTabs(tabs);

      const fixedTabs = tabs.filter((t: any) => t.fixedIndex !== undefined);
      expect(fixedTabs[0].fixedIndex).toBe(0);
      expect(fixedTabs[1].fixedIndex).toBe(1);
      expect(fixedTabs[2].fixedIndex).toBe(2);
    });

    it('should not throw for empty array', () => {
      expect(() => reorderFixedTabs([])).not.toThrow();
    });

    it('should not modify array when no fixed tabs', () => {
      const tabs = [{ id: '/a' }, { id: '/b' }] as any[];
      reorderFixedTabs(tabs);
      expect(tabs).toEqual([{ id: '/a' }, { id: '/b' }]);
    });
  });

  // ===== updateTabByI18nKey =====
  describe('updateTabByI18nKey', () => {
    it('should return translated label when i18nKey exists', () => {
      const tab = {
        id: '/test',
        label: 'Original',
        i18nKey: 'route.test',
      } as any;

      const result = updateTabByI18nKey(tab);

      expect(result.label).toBe('route.test');
    });

    it('should keep original label when no i18nKey', () => {
      const tab = { id: '/test', label: 'Original' } as any;
      const result = updateTabByI18nKey(tab);
      expect(result.label).toBe('Original');
    });

    it('should return new object without mutating original', () => {
      const tab = { id: '/test', label: 'Test', i18nKey: 'route.test' } as any;
      const result = updateTabByI18nKey(tab);
      expect(result).not.toBe(tab);
    });

    it('should preserve other properties', () => {
      const tab = {
        id: '/test',
        label: 'Test',
        i18nKey: 'route.test',
        routeKey: 'test',
        icon: 'icon-test',
      } as any;

      const result = updateTabByI18nKey(tab);

      expect(result.id).toBe('/test');
      expect(result.routeKey).toBe('test');
      expect(result.icon).toBe('icon-test');
    });
  });

  // ===== updateTabsByI18nKey =====
  describe('updateTabsByI18nKey', () => {
    it('should batch update tabs', () => {
      const tabs = [
        { id: '/a', label: 'A', i18nKey: 'route.a' },
        { id: '/b', label: 'B' },
      ] as any[];

      const result = updateTabsByI18nKey(tabs);

      expect(result[0].label).toBe('route.a');
      expect(result[1].label).toBe('B');
    });

    it('should return new array without modifying original', () => {
      const tabs = [{ id: '/a', label: 'A', i18nKey: 'route.a' }] as any[];
      const result = updateTabsByI18nKey(tabs);
      expect(result).not.toBe(tabs);
    });

    it('should return empty array for empty input', () => {
      expect(updateTabsByI18nKey([])).toEqual([]);
    });
  });

  // ===== findTabByRouteName =====
  describe('findTabByRouteName', () => {
    it('should find tab by route name', () => {
      const tabs = [
        { id: '/home', routeKey: 'home' },
        { id: '/about', routeKey: 'about' },
      ] as any[];

      const result = findTabByRouteName('about', tabs);

      expect(result).toBeDefined();
      expect(result?.id).toBe('/about');
    });

    it('should support multi-tab mode (with query)', () => {
      const tabs = [
        { id: '/list', routeKey: 'list' },
        { id: '/list?a=1', routeKey: 'list' },
      ] as any[];

      const result = findTabByRouteName('list', tabs);

      expect(result).toBeDefined();
    });

    it('should return undefined when not found', () => {
      const tabs = [{ id: '/home', routeKey: 'home' }] as any[];
      expect(findTabByRouteName('notexist', tabs)).toBeUndefined();
    });

    it('should return undefined for empty array', () => {
      expect(findTabByRouteName('home', [])).toBeUndefined();
    });
  });

  // ===== getTabIdByRoute =====
  describe('getTabIdByRoute', () => {
    it('should return path as id', () => {
      const route = { path: '/dashboard', meta: {} } as any;
      expect(getTabIdByRoute(route)).toBe('/dashboard');
    });

    it('should include sorted query params for multi-tab routes', () => {
      const route = {
        path: '/list',
        query: { page: '1', size: '10' },
        meta: { multiTab: true },
      } as any;

      const result = getTabIdByRoute(route);

      expect(result).toBe('/list?page=1&size=10');
    });

    it('should sort query params by key', () => {
      const route = {
        path: '/list',
        query: { z: '3', a: '1', m: '2' },
        meta: { multiTab: true },
      } as any;

      const result = getTabIdByRoute(route);

      expect(result).toBe('/list?a=1&m=2&z=3');
    });

    it('should ignore query params for non-multi-tab routes', () => {
      const route = { path: '/simple', query: { id: '1' }, meta: {} } as any;
      expect(getTabIdByRoute(route)).toBe('/simple');
    });

    it('should return / for root path', () => {
      const route = { path: '/', meta: {} } as any;
      expect(getTabIdByRoute(route)).toBe('/');
    });
  });
});
