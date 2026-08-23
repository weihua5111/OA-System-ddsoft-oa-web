/**
 * useThemeStore 单元测试
 * 测试主题状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useThemeStore } from '@/store/modules/theme';

// Mock @vueuse/core
vi.mock('@vueuse/core', () => ({
  usePreferredColorScheme: vi.fn(() => ({
    value: 'light'
  })),
  useDateFormat: vi.fn(() => ({
    value: '2026-04-11'
  })),
  useNow: vi.fn(() => ({
    now: { value: Date.now() },
    pause: vi.fn(),
    resume: vi.fn()
  })),
  useEventListener: vi.fn(() => vi.fn()),
}));

// Mock @sa/color
vi.mock('@sa/color', () => ({
  getPaletteColorByNumber: vi.fn((color: string) => color),
}));

// Mock @/utils/storage
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(() => null),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

// Mock @/store/modules/auth
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    userInfo: {
      user: { userName: 'test-user' }
    }
  })),
}));

// Mock theme shared utilities
vi.mock('@/store/modules/theme/shared', () => ({
  initThemeSettings: vi.fn(() => ({
    themeScheme: 'light',
    themeColor: '#3B82F6',
    otherColor: { info: '#3B82F6' },
    isInfoFollowPrimary: true,
    grayscale: false,
    colourWeakness: false,
    layout: { mode: 'vertical' },
    watermark: { visible: false, enableUserName: false, enableTime: false },
    tokens: {},
    recommendColor: true,
    themeRadius: 6,
    page: { animate: true }
  })),
  createThemeToken: vi.fn(() => ({
    themeTokens: {},
    darkThemeTokens: {}
  })),
  getNaiveTheme: vi.fn(() => ({})),
  addThemeVarsToGlobal: vi.fn(),
  toggleCssDarkMode: vi.fn(),
  toggleAuxiliaryColorModes: vi.fn(),
}));

// Mock pinia toRefs - convert plain object to {key: {value}} so store setup works
vi.mock('pinia', async () => {
  const actual = await importActual<typeof import('pinia')>();
  return {
    ...actual,
    createPinia: actual.createPinia,
    setActivePinia: actual.setActivePinia,
    getActivePinia: actual.getActivePinia,
    toRefs: (obj: any) => {
      if (!obj) return obj;
      const result: Record<string, any> = {};
      for (const key in obj) {
        result[key] = { value: obj[key] };
      }
      return result;
    },
  };
});

describe('useThemeStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('应该有初始主题设置', () => {
      const store = useThemeStore();
      expect(store.settings).toBeDefined();
    });

    it('应该有正确的初始主题配色方案', () => {
      const store = useThemeStore();
      expect(store.settings.value.themeScheme).toBeDefined();
    });
  });

  describe('Getters - Computed Values', () => {
    it('应该正确计算 darkMode', () => {
      const store = useThemeStore();
      const darkMode = store.darkMode;
      expect(typeof darkMode.value).toBe('boolean');
    });

    it('应该正确计算 themeColors', () => {
      const store = useThemeStore();
      const colors = store.themeColors;
      expect(colors.value).toBeDefined();
      expect(colors.value.primary).toBeDefined();
    });

    it('应该正确计算 settingsJson', () => {
      const store = useThemeStore();
      const json = store.settingsJson;
      expect(typeof json.value).toBe('string');
      expect(() => JSON.parse(json.value)).not.toThrow();
    });
  });

  describe('Actions - setThemeScheme', () => {
    it('应该正确设置主题配色方案为 light', () => {
      const store = useThemeStore();
      store.setThemeScheme('light');
      expect(store.settings.value.themeScheme).toBe('light');
    });

    it('应该正确设置主题配色方案为 dark', () => {
      const store = useThemeStore();
      store.setThemeScheme('dark');
      expect(store.settings.value.themeScheme).toBe('dark');
    });

    it('应该正确设置主题配色方案为 auto', () => {
      const store = useThemeStore();
      store.setThemeScheme('auto');
      expect(store.settings.value.themeScheme).toBe('auto');
    });
  });

  describe('Actions - setGrayscale', () => {
    it('应该正确设置灰度模式', () => {
      const store = useThemeStore();
      store.setGrayscale(true);
      expect(store.settings.value.grayscale).toBe(true);
    });
  });

  describe('Actions - setColourWeakness', () => {
    it('应该正确设置色弱模式', () => {
      const store = useThemeStore();
      store.setColourWeakness(true);
      expect(store.settings.value.colourWeakness).toBe(true);
    });
  });

  describe('Actions - toggleThemeScheme', () => {
    it('应该正确切换主题配色方案', () => {
      const store = useThemeStore();
      const initial = store.settings.value.themeScheme;
      store.toggleThemeScheme();
      expect(store.settings.value.themeScheme).not.toBe(initial);
    });
  });

  describe('Actions - updateThemeColors', () => {
    it('应该正确更新主题颜色', () => {
      const store = useThemeStore();
      store.updateThemeColors('primary', '#FF0000');
      expect(store.settings.value.themeColor).toBe('#FF0000');
    });

    it('应该正确更新其他颜色', () => {
      const store = useThemeStore();
      store.updateThemeColors('info', '#00FF00');
      expect(store.settings.value.otherColor.info).toBe('#00FF00');
    });
  });

  describe('Actions - setThemeLayout', () => {
    it('应该正确设置主题布局模式', () => {
      const store = useThemeStore();
      store.setThemeLayout('horizontal');
      expect(store.settings.value.layout.mode).toBe('horizontal');
    });
  });

  describe('Actions - setWatermarkEnableUserName', () => {
    it('应该正确设置用户名水印', () => {
      const store = useThemeStore();
      store.setWatermarkEnableUserName(true);
      expect(store.settings.value.watermark.enableUserName).toBe(true);
    });
  });

  describe('Actions - setWatermarkEnableTime', () => {
    it('应该正确设置时间水印', () => {
      const store = useThemeStore();
      store.setWatermarkEnableTime(true);
      expect(store.settings.value.watermark.enableTime).toBe(true);
    });
  });

  describe('Actions - setNaiveThemeOverrides', () => {
    it('应该正确设置 NaiveUI 主题覆盖', () => {
      const store = useThemeStore();
      const overrides = { common: { primaryColor: '#3B82F6' } };
      store.setNaiveThemeOverrides(overrides as any);
      expect(store.naiveThemeOverrides.value).toEqual(overrides);
    });

    it('应该支持清除主题覆盖', () => {
      const store = useThemeStore();
      store.setNaiveThemeOverrides({ common: { primaryColor: '#3B82F6' } } as any);
      store.setNaiveThemeOverrides();
      expect(store.naiveThemeOverrides.value).toBeUndefined();
    });
  });
});
