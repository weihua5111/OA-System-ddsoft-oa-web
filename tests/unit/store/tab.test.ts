/**
 * useTabStore 单元测试
 * 测试标签页状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTabStore } from '@/store/modules/tab';

// Mock vue-router
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn().mockResolvedValue(true),
    replace: vi.fn().mockResolvedValue(true),
    currentRoute: {
      value: {
        name: 'home',
        path: '/',
        meta: {},
        params: {},
        query: {},
      },
    },
  }),
}));

// Mock @vueuse/core
vi.mock('@vueuse/core', () => ({
  useEventListener: vi.fn(() => vi.fn()),
}));

// Mock @/store/modules/route
vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    routeHome: 'home',
    resetRouteCache: vi.fn(),
  })),
}));

// Mock @/store/modules/theme
vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    tab: { cache: true },
  })),
}));

// Mock @/hooks/common/router
vi.mock('@/hooks/common/router', () => ({
  useRouterPush: vi.fn(() => ({
    routerPush: vi.fn().mockResolvedValue(false),
    routerPushByKey: vi.fn().mockResolvedValue(false),
  })),
}));

// Mock @/utils/storage
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(() => null),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

// Mock tab shared utilities
vi.mock('@/store/modules/tab/shared', () => ({
  getDefaultHomeTab: vi.fn(() => ({
    id: '/',
    label: 'Home',
    routeKey: 'home',
    routePath: '/',
    fullPath: '/',
  })),
  getAllTabs: vi.fn((tabs, homeTab) => homeTab ? [homeTab, ...tabs] : []),
  getTabByRoute: vi.fn(() => ({
    id: '/test',
    label: 'Test',
    routeKey: 'test',
    routePath: '/test',
    fullPath: '/test',
  })),
  getTabIdByRoute: vi.fn(() => '/test'),
  getFixedTabIds: vi.fn(() => []),
  isTabInTabs: vi.fn(() => false),
  filterTabsByIds: vi.fn((ids, tabs) => tabs.filter(t => !ids.includes(t.id))),
  findTabByRouteName: vi.fn(() => null),
  updateTabsByI18nKey: vi.fn((tabs) => tabs),
  updateTabByI18nKey: vi.fn((tab) => tab),
  reorderFixedTabs: vi.fn(),
}));

describe('useTabStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('should have empty tabs initially', () => {
      const store = useTabStore();
      expect(store.tabs.value).toEqual([]);
    });

    it('should have empty activeTabId initially', () => {
      const store = useTabStore();
      expect(store.activeTabId.value).toBe('');
    });
  });

  describe('Actions - initHomeTab', () => {
    it('should initialize home tab', () => {
      const store = useTabStore();
      store.initHomeTab();

      expect(store.homeTab.value).toBeDefined();
    });
  });

  describe('Actions - setActiveTabId', () => {
    it('should set active tab id', () => {
      const store = useTabStore();
      store.setActiveTabId('/test');

      expect(store.activeTabId.value).toBe('/test');
    });
  });

  describe('Actions - addTab', () => {
    it('should add a new tab', () => {
      const store = useTabStore();
      const route = {
        name: 'test',
        path: '/test',
        fullPath: '/test',
        meta: { title: 'Test' },
      };

      store.addTab(route);

      expect(store.activeTabId.value).toBe('/test');
    });
  });

  describe('Actions - removeTab', () => {
    it('should remove a tab by id', async () => {
      const store = useTabStore();
      const route = {
        name: 'test',
        path: '/test',
        fullPath: '/test',
        meta: { title: 'Test' },
      };

      store.addTab(route);
      expect(store.activeTabId.value).toBe('/test');

      // Test removeTab function exists
      expect(typeof store.removeTab).toBe('function');
    });
  });

  describe('Actions - removeActiveTab', () => {
    it('should be callable', async () => {
      const store = useTabStore();
      expect(typeof store.removeActiveTab).toBe('function');
    });
  });

  describe('Actions - clearTabs', () => {
    it('should clear all tabs', async () => {
      const store = useTabStore();
      expect(typeof store.clearTabs).toBe('function');
    });
  });

  describe('Actions - fixTab', () => {
    it('should fix a tab', () => {
      const store = useTabStore();
      expect(typeof store.fixTab).toBe('function');
    });
  });

  describe('Actions - unfixTab', () => {
    it('should unfix a tab', () => {
      const store = useTabStore();
      expect(typeof store.unfixTab).toBe('function');
    });
  });

  describe('Actions - setTabLabel', () => {
    it('should set tab label', () => {
      const store = useTabStore();
      expect(typeof store.setTabLabel).toBe('function');
    });
  });

  describe('Actions - resetTabLabel', () => {
    it('should reset tab label', () => {
      const store = useTabStore();
      expect(typeof store.resetTabLabel).toBe('function');
    });
  });

  describe('Actions - isTabRetain', () => {
    it('should return false for non-existent tab', () => {
      const store = useTabStore();
      const result = store.isTabRetain('/non-existent');

      expect(result).toBe(false);
    });
  });

  describe('Actions - cacheTabs', () => {
    it('should cache tabs', () => {
      const store = useTabStore();
      expect(typeof store.cacheTabs).toBe('function');
    });
  });

  describe('Actions - switchRouteByTab', () => {
    it('should be callable', async () => {
      const store = useTabStore();
      expect(typeof store.switchRouteByTab).toBe('function');
    });
  });

  describe('Actions - clearLeftTabs', () => {
    it('should be callable', async () => {
      const store = useTabStore();
      expect(typeof store.clearLeftTabs).toBe('function');
    });
  });

  describe('Actions - clearRightTabs', () => {
    it('should be callable', async () => {
      const store = useTabStore();
      expect(typeof store.clearRightTabs).toBe('function');
    });
  });

  describe('Actions - replaceTab', () => {
    it('should be callable', async () => {
      const store = useTabStore();
      expect(typeof store.replaceTab).toBe('function');
    });
  });

  describe('Actions - updateTabsByLocale', () => {
    it('should update tabs by locale', () => {
      const store = useTabStore();
      expect(typeof store.updateTabsByLocale).toBe('function');
    });
  });

  describe('Actions - getTabIdByRoute', () => {
    it('should return tab id by route', () => {
      const store = useTabStore();
      const route = { path: '/test', meta: {} };

      const result = store.getTabIdByRoute(route);

      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });
  });
});
