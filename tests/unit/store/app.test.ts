/**
 * useAppStore 单元测试
 * 测试应用配置状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '@/store/modules/app';

// Mock @vueuse/core
vi.mock('@vueuse/core', () => ({
  useBreakpoints: vi.fn(() => ({
    smaller: vi.fn(() => false),
    greater: vi.fn(() => false),
  })),
  useEventListener: vi.fn(() => vi.fn()),
  useTitle: vi.fn(),
}));

// Mock @sa/hooks
vi.mock('@sa/hooks', () => ({
  useBoolean: vi.fn(() => ({
    bool: { value: false },
    setBool: vi.fn(),
    setTrue: vi.fn(),
    setFalse: vi.fn(),
    toggle: vi.fn(),
  })),
}));

// Mock @/utils/storage
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn((key: string) => {
      const mockData: Record<string, unknown> = {
        lang: 'zh-CN',
        mixSiderFixed: 'N',
      };
      return mockData[key];
    }),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

// Mock @/locales
vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key),
  setLocale: vi.fn(),
}));

// Mock router
vi.mock('vue-router', () => ({
  useRouter: () => ({
    currentRoute: {
      value: {
        name: 'home',
        path: '/',
        meta: { title: 'Home' },
      },
    },
  }),
  useRoute: () => ({
    path: '/',
    name: 'home',
    meta: {},
  }),
}));

// Mock theme store
vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    page: { animate: true },
    setThemeLayout: vi.fn(),
  })),
}));

// Mock route store
vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    updateGlobalMenusByLocale: vi.fn(),
    resetRouteCache: vi.fn(),
  })),
}));

describe('useAppStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe('State - Initial Values', () => {
    it('should have isMobile as breakpoint-based value', () => {
      const store = useAppStore();
      expect(typeof store.isMobile.value).toBe('boolean');
    });

    it('should have reloadFlag as true initially', () => {
      const store = useAppStore();
      expect(store.reloadFlag.value).toBe(true);
    });

    it('should have fullContent as false initially', () => {
      const store = useAppStore();
      expect(store.fullContent.value).toBe(false);
    });

    it('should have siderCollapse based on localStorage', () => {
      const store = useAppStore();
      expect(typeof store.siderCollapse.value).toBe('boolean');
    });

    it('should have localeOptions with default languages', () => {
      const store = useAppStore();
      expect(store.localeOptions).toContainEqual(
        expect.objectContaining({ key: 'zh-CN' })
      );
      expect(store.localeOptions).toContainEqual(
        expect.objectContaining({ key: 'en-US' })
      );
    });
  });

  describe('Actions - reloadPage', () => {
    it('should toggle reloadFlag', async () => {
      const store = useAppStore();
      const initialFlag = store.reloadFlag.value;

      await store.reloadPage(50);

      expect(store.reloadFlag.value).toBe(!initialFlag || !store.reloadFlag.value);
    });
  });

  describe('Actions - changeLocale', () => {
    it('should change locale to en-US', () => {
      const store = useAppStore();
      store.changeLocale('en-US');

      expect(store.locale.value).toBe('en-US');
    });

    it('should change locale to zh-CN', () => {
      const store = useAppStore();
      store.changeLocale('zh-CN');

      expect(store.locale.value).toBe('zh-CN');
    });
  });

  describe('Actions - Theme Drawer', () => {
    it('should open theme drawer', () => {
      const store = useAppStore();
      store.openThemeDrawer();

      expect(store.themeDrawerVisible.value).toBe(true);
    });

    it('should close theme drawer', () => {
      const store = useAppStore();
      store.openThemeDrawer();
      store.closeThemeDrawer();

      expect(store.themeDrawerVisible.value).toBe(false);
    });
  });

  describe('Actions - fullContent', () => {
    it('should toggle fullContent', () => {
      const store = useAppStore();
      const initial = store.fullContent.value;

      store.toggleFullContent();

      expect(store.fullContent.value).toBe(!initial);
    });
  });

  describe('Actions - contentXScrollable', () => {
    it('should set contentXScrollable to true', () => {
      const store = useAppStore();
      store.setContentXScrollable(true);

      expect(store.contentXScrollable.value).toBe(true);
    });

    it('should set contentXScrollable to false', () => {
      const store = useAppStore();
      store.setContentXScrollable(false);

      expect(store.contentXScrollable.value).toBe(false);
    });
  });

  describe('Actions - Sider Collapse', () => {
    it('should set siderCollapse to true', () => {
      const store = useAppStore();
      store.setSiderCollapse(true);

      expect(store.siderCollapse.value).toBe(true);
    });

    it('should toggle siderCollapse', () => {
      const store = useAppStore();
      const initial = store.siderCollapse.value;

      store.toggleSiderCollapse();

      expect(store.siderCollapse.value).toBe(!initial);
    });
  });

  describe('Actions - mixSiderFixed', () => {
    it('should set mixSiderFixed to true', () => {
      const store = useAppStore();
      store.setMixSiderFixed(true);

      expect(store.mixSiderFixed.value).toBe(true);
    });

    it('should toggle mixSiderFixed', () => {
      const store = useAppStore();
      const initial = store.mixSiderFixed.value;

      store.toggleMixSiderFixed();

      expect(store.mixSiderFixed.value).toBe(!initial);
    });
  });

  describe('Actions - init', () => {
    it('should call init function', () => {
      const store = useAppStore();
      expect(() => store.init()).not.toThrow();
    });
  });
});
