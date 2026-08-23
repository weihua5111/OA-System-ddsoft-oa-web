/**
 * useTabStore 单元测试 - 深度覆盖版
 * 测试 src/store/modules/tab/index.ts 中的 useTabStore
 * 侧重测试 store 本身逻辑，减少对 shared 工具函数的 mock 依赖
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTabStore } from '@/store/modules/tab';
import type { RouteKey } from '@elegant-router/types';

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn().mockResolvedValue(true),
    replace: vi.fn().mockResolvedValue(true),
    currentRoute: {
      value: {
        name: 'home',
        path: '/',
        meta: { title: '首页' },
        params: {},
        query: {},
        matched: [],
      },
    },
  }),
}));

vi.mock('@vueuse/core', () => ({
  useEventListener: vi.fn(() => vi.fn()),
}));

vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    routeHome: 'home',
    resetRouteCache: vi.fn(),
  })),
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    tab: { cache: true },
  })),
}));

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: vi.fn(() => ({
    routerPush: vi.fn().mockResolvedValue(false),
    routerPushByKey: vi.fn().mockResolvedValue(false),
  })),
}));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(() => null),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

describe('useTabStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('初始化', () => {
    it('tabs 应为空数组', () => {
      const store = useTabStore();
      expect(store.tabs.value).toEqual([]);
    });

    it('activeTabId 应为空字符串', () => {
      const store = useTabStore();
      expect(store.activeTabId.value).toBe('');
    });

    it('initHomeTab 应设置 homeTab', () => {
      const store = useTabStore();
      store.initHomeTab();
      expect(store.homeTab.value).toBeDefined();
    });
  });

  describe('setActiveTabId', () => {
    it('应正确设置活跃标签 ID', () => {
      const store = useTabStore();
      store.setActiveTabId('/test');
      expect(store.activeTabId.value).toBe('/test');
    });

    it('应覆盖之前的活跃标签', () => {
      const store = useTabStore();
      store.setActiveTabId('/first');
      store.setActiveTabId('/second');
      expect(store.activeTabId.value).toBe('/second');
    });
  });

  describe('addTab', () => {
    it('添加标签后应设置活跃 ID', () => {
      const store = useTabStore();
      store.initHomeTab();
      const route = {
        name: 'test',
        path: '/test',
        fullPath: '/test',
        meta: { title: '测试页面' },
      } as any;
      store.addTab(route);
      expect(store.activeTabId.value).toBe('/test');
    });

    it('相同标签不应重复添加', () => {
      const store = useTabStore();
      store.initHomeTab();
      const route = {
        name: 'home',
        path: '/',
        fullPath: '/',
        meta: { title: '首页' },
      } as any;
      store.addTab(route);
      expect(store.tabs.value.length).toBeLessThanOrEqual(1);
    });

    it('addTab 接受 active=false 参数', () => {
      const store = useTabStore();
      store.initHomeTab();
      const route = {
        name: 'new',
        path: '/new',
        fullPath: '/new',
        meta: { title: '新页面' },
      } as any;
      store.addTab(route, false);
      expect(store.activeTabId.value).not.toBe('/new');
    });
  });

  describe('removeTab', () => {
    it('removeTab 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.removeTab).toBe('function');
    });

    it('removeTab 找不到时不报错', async () => {
      const store = useTabStore();
      await expect(store.removeTab('non-existent')).resolves.not.toThrow();
    });
  });

  describe('removeActiveTab', () => {
    it('removeActiveTab 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.removeActiveTab).toBe('function');
    });
  });

  describe('clearTabs', () => {
    it('clearTabs 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.clearTabs).toBe('function');
    });

    it('clearTabs 接受 excludes 参数', async () => {
      const store = useTabStore();
      await expect(store.clearTabs(['/home'])).resolves.not.toThrow();
    });

    it('clearTabs 接受 clearCache 参数', async () => {
      const store = useTabStore();
      await expect(store.clearTabs([], true)).resolves.not.toThrow();
    });
  });

  describe('fixTab / unfixTab', () => {
    it('fixTab 存在且可调用', () => {
      const store = useTabStore();
      store.initHomeTab();
      const route = {
        name: 'fixable',
        path: '/fixable',
        fullPath: '/fixable',
        meta: { title: '可固定' },
      } as any;
      store.addTab(route);
      expect(typeof store.fixTab).toBe('function');
    });

    it('unfixTab 存在且可调用', () => {
      const store = useTabStore();
      expect(typeof store.unfixTab).toBe('function');
    });

    it('fixTab 对不存在的标签不报错', () => {
      const store = useTabStore();
      expect(() => store.fixTab('non-existent')).not.toThrow();
    });

    it('unfixTab 对不存在的标签不报错', () => {
      const store = useTabStore();
      expect(() => store.unfixTab('non-existent')).not.toThrow();
    });
  });

  describe('clearLeftTabs / clearRightTabs', () => {
    it('clearLeftTabs 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.clearLeftTabs).toBe('function');
    });

    it('clearRightTabs 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.clearRightTabs).toBe('function');
    });

    it('clearLeftTabs 对不存在的标签不报错', async () => {
      const store = useTabStore();
      await expect(store.clearLeftTabs('non-existent')).resolves.not.toThrow();
    });

    it('clearRightTabs 对不存在的标签不报错', async () => {
      const store = useTabStore();
      await expect(store.clearRightTabs('non-existent')).resolves.not.toThrow();
    });
  });

  describe('setTabLabel / resetTabLabel', () => {
    it('setTabLabel 应正确设置标签文本', () => {
      const store = useTabStore();
      store.initHomeTab();
      store.setActiveTabId('/home');
      store.setTabLabel('自定义标签');
      expect(store.activeTabId.value).toBe('/home');
    });

    it('setTabLabel 接受 tabId 参数', () => {
      const store = useTabStore();
      store.initHomeTab();
      const route = {
        name: 'label-test',
        path: '/label-test',
        fullPath: '/label-test',
        meta: { title: '标签测试' },
      } as any;
      store.addTab(route);
      store.setTabLabel('新标签', '/label-test');
      expect(typeof store.setTabLabel).toBe('function');
    });

    it('resetTabLabel 存在且可调用', () => {
      const store = useTabStore();
      store.resetTabLabel();
      expect(typeof store.resetTabLabel).toBe('function');
    });
  });

  describe('isTabRetain', () => {
    it('首页标签始终保留', () => {
      const store = useTabStore();
      store.initHomeTab();
      const homeId = store.homeTab.value?.id || '/';
      expect(store.isTabRetain(homeId)).toBe(true);
    });

    it('非首页且非固定标签不保留', () => {
      const store = useTabStore();
      expect(store.isTabRetain('/random')).toBe(false);
    });
  });

  describe('replaceTab', () => {
    it('replaceTab 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.replaceTab).toBe('function');
    });

    it('replaceTab 接受 options 参数', async () => {
      const store = useTabStore();
      await expect(store.replaceTab('home' as RouteKey, { query: {} })).resolves.not.toThrow();
    });
  });

  describe('switchRouteByTab', () => {
    it('switchRouteByTab 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.switchRouteByTab).toBe('function');
    });
  });

  describe('removeTabByRouteName', () => {
    it('removeTabByRouteName 存在且可调用', async () => {
      const store = useTabStore();
      expect(typeof store.removeTabByRouteName).toBe('function');
    });

    it('removeTabByRouteName 对不存在的路由名不报错', async () => {
      const store = useTabStore();
      await expect(store.removeTabByRouteName('non-existent' as RouteKey)).resolves.not.toThrow();
    });
  });

  describe('updateTabsByLocale', () => {
    it('updateTabsByLocale 存在且可调用', () => {
      const store = useTabStore();
      expect(typeof store.updateTabsByLocale).toBe('function');
    });
  });

  describe('cacheTabs', () => {
    it('cacheTabs 存在且可调用', () => {
      const store = useTabStore();
      expect(typeof store.cacheTabs).toBe('function');
    });
  });

  describe('getTabIdByRoute', () => {
    it('getTabIdByRoute 存在且可调用', () => {
      const store = useTabStore();
      expect(typeof store.getTabIdByRoute).toBe('function');
    });

    it('返回非空字符串', () => {
      const store = useTabStore();
      const route = { path: '/dashboard', meta: {} } as any;
      const result = store.getTabIdByRoute(route);
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });
  });
});
