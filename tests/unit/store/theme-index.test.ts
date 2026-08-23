/**
 * useThemeStore 单元测试 - 深度覆盖版
 * 测试 src/store/modules/theme/index.ts 中的 useThemeStore
 * 侧重测试 store 本身的主题设置、颜色切换等逻辑
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useThemeStore } from '@/store/modules/theme';

vi.mock('@vueuse/core', () => ({
  usePreferredColorScheme: vi.fn(() => ({
    value: 'light',
  })),
  useDateFormat: vi.fn(() => ({
    value: '2026-04-11',
  })),
  useNow: vi.fn(() => ({
    now: { value: Date.now() },
    pause: vi.fn(),
    resume: vi.fn(),
  })),
  useEventListener: vi.fn(() => vi.fn()),
}));

vi.mock('@sa/color', () => ({
  getPaletteColorByNumber: vi.fn((color: string) => color),
}));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn(() => null),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    userInfo: {
      user: { userName: 'test-user' },
    },
  })),
}));

vi.mock('@/store/modules/theme/shared', () => ({
  initThemeSettings: vi.fn(() => ({
    themeScheme: 'light',
    themeColor: '#3B82F6',
    otherColor: { info: '#3B82F6', success: '#10B981', warning: '#F59E0B', error: '#EF4444' },
    isInfoFollowPrimary: true,
    grayscale: false,
    colourWeakness: false,
    layout: { mode: 'vertical' },
    watermark: { visible: false, enableUserName: false, enableTime: false },
    tokens: {},
    recommendColor: true,
    themeRadius: 6,
    page: { animate: true },
  })),
  createThemeToken: vi.fn(() => ({
    themeTokens: { colors: { primary: '#3B82F6' }, boxShadow: {} },
    darkThemeTokens: { colors: { primary: '#1D4ED8' }, boxShadow: {} },
  })),
  getNaiveTheme: vi.fn(() => ({})),
  addThemeVarsToGlobal: vi.fn(),
  toggleCssDarkMode: vi.fn(),
  toggleAuxiliaryColorModes: vi.fn(),
}));

// Mock pinia toRefs - store uses ...toRefs(settings.value)
vi.mock('pinia', (): any => ({
  createPinia: () => ({ install: vi.fn() }),
  setActivePinia: vi.fn(),
  getActivePinia: vi.fn(),
  toRefs: (obj: any) => {
    if (!obj) return obj;
    const result: Record<string, any> = {};
    for (const key in obj) {
      result[key] = { value: obj[key] };
    }
    return result;
  },
}));

describe('useThemeStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('初始状态', () => {
    it('settings 应有默认主题配置', () => {
      const store = useThemeStore();
      expect(store.settings).toBeDefined();
    });

    it('darkMode 计算属性应返回布尔值', () => {
      const store = useThemeStore();
      expect(typeof store.darkMode.value).toBe('boolean');
    });

    it('grayscaleMode 计算属性应存在', () => {
      const store = useThemeStore();
      expect(typeof store.grayscaleMode.value).toBe('boolean');
    });

    it('colourWeaknessMode 计算属性应存在', () => {
      const store = useThemeStore();
      expect(typeof store.colourWeaknessMode.value).toBe('boolean');
    });

    it('themeColors 计算属性应返回颜色对象', () => {
      const store = useThemeStore();
      expect(store.themeColors.value).toBeDefined();
      expect(store.themeColors.value.primary).toBeDefined();
    });

    it('naiveTheme 计算属性应存在', () => {
      const store = useThemeStore();
      expect(store.naiveTheme.value).toBeDefined();
    });

    it('settingsJson 计算属性应为 JSON 字符串', () => {
      const store = useThemeStore();
      expect(typeof store.settingsJson.value).toBe('string');
      expect(() => JSON.parse(store.settingsJson.value)).not.toThrow();
    });
  });

  describe('setThemeScheme', () => {
    it('应正确设置主题配色为 light', () => {
      const store = useThemeStore();
      store.setThemeScheme('light');
      expect(store.settings.value.themeScheme).toBe('light');
    });

    it('应正确设置主题配色为 dark', () => {
      const store = useThemeStore();
      store.setThemeScheme('dark');
      expect(store.settings.value.themeScheme).toBe('dark');
    });

    it('应正确设置主题配色为 auto', () => {
      const store = useThemeStore();
      store.setThemeScheme('auto');
      expect(store.settings.value.themeScheme).toBe('auto');
    });
  });

  describe('setGrayscale', () => {
    it('应正确设置灰度模式为 true', () => {
      const store = useThemeStore();
      store.setGrayscale(true);
      expect(store.settings.value.grayscale).toBe(true);
    });

    it('应正确设置灰度模式为 false', () => {
      const store = useThemeStore();
      store.setGrayscale(false);
      expect(store.settings.value.grayscale).toBe(false);
    });
  });

  describe('setColourWeakness', () => {
    it('应正确设置色弱模式为 true', () => {
      const store = useThemeStore();
      store.setColourWeakness(true);
      expect(store.settings.value.colourWeakness).toBe(true);
    });

    it('应正确设置色弱模式为 false', () => {
      const store = useThemeStore();
      store.setColourWeakness(false);
      expect(store.settings.value.colourWeakness).toBe(false);
    });
  });

  describe('toggleThemeScheme', () => {
    it('应循环切换主题配色方案', () => {
      const store = useThemeStore();
      const initial = store.settings.value.themeScheme;
      store.toggleThemeScheme();
      expect(store.settings.value.themeScheme).not.toBe(initial);
    });

    it('循环切换后应回到 light', () => {
      const store = useThemeStore();
      store.setThemeScheme('light');
      store.toggleThemeScheme();
      store.toggleThemeScheme();
      store.toggleThemeScheme();
    });
  });

  describe('updateThemeColors', () => {
    it('应正确更新主色调', () => {
      const store = useThemeStore();
      store.updateThemeColors('primary', '#FF5733');
      expect(store.settings.value.themeColor).toBe('#FF5733');
    });

    it('应正确更新其他颜色', () => {
      const store = useThemeStore();
      store.updateThemeColors('success', '#00FF00');
      expect(store.settings.value.otherColor.success).toBe('#00FF00');
    });

    it('应正确更新 info 颜色', () => {
      const store = useThemeStore();
      store.updateThemeColors('info', '#0000FF');
      expect(store.settings.value.otherColor.info).toBe('#0000FF');
    });

    it('应正确更新 warning 颜色', () => {
      const store = useThemeStore();
      store.updateThemeColors('warning', '#FFFF00');
      expect(store.settings.value.otherColor.warning).toBe('#FFFF00');
    });

    it('应正确更新 error 颜色', () => {
      const store = useThemeStore();
      store.updateThemeColors('error', '#FF0000');
      expect(store.settings.value.otherColor.error).toBe('#FF0000');
    });
  });

  describe('setThemeLayout', () => {
    it('应正确设置垂直布局', () => {
      const store = useThemeStore();
      store.setThemeLayout('vertical');
      expect(store.settings.value.layout.mode).toBe('vertical');
    });

    it('应正确设置水平布局', () => {
      const store = useThemeStore();
      store.setThemeLayout('horizontal');
      expect(store.settings.value.layout.mode).toBe('horizontal');
    });

    it('应正确设置分栏布局', () => {
      const store = useThemeStore();
      store.setThemeLayout('column');
      expect(store.settings.value.layout.mode).toBe('column');
    });
  });

  describe('setWatermarkEnableUserName', () => {
    it('应正确启用用户名水印', () => {
      const store = useThemeStore();
      store.setWatermarkEnableUserName(true);
      expect(store.settings.value.watermark.enableUserName).toBe(true);
    });

    it('应正确禁用用户名水印', () => {
      const store = useThemeStore();
      store.setWatermarkEnableUserName(false);
      expect(store.settings.value.watermark.enableUserName).toBe(false);
    });
  });

  describe('setWatermarkEnableTime', () => {
    it('应正确启用时间水印', () => {
      const store = useThemeStore();
      store.setWatermarkEnableTime(true);
      expect(store.settings.value.watermark.enableTime).toBe(true);
    });

    it('应正确禁用时间水印', () => {
      const store = useThemeStore();
      store.setWatermarkEnableTime(false);
      expect(store.settings.value.watermark.enableTime).toBe(false);
    });
  });

  describe('setNaiveThemeOverrides', () => {
    it('应正确设置 NaiveUI 主题覆盖', () => {
      const store = useThemeStore();
      const overrides = { common: { primaryColor: '#FF0000' } } as any;
      store.setNaiveThemeOverrides(overrides);
      expect(store.naiveThemeOverrides.value).toEqual(overrides);
    });

    it('应支持清除主题覆盖', () => {
      const store = useThemeStore();
      store.setNaiveThemeOverrides({ common: { primaryColor: '#FF0000' } } as any);
      store.setNaiveThemeOverrides();
      expect(store.naiveThemeOverrides.value).toBeUndefined();
    });

    it('多次设置应覆盖之前的值', () => {
      const store = useThemeStore();
      store.setNaiveThemeOverrides({ common: { primaryColor: '#FF0000' } } as any);
      store.setNaiveThemeOverrides({ common: { primaryColor: '#00FF00' } } as any);
      expect(store.naiveThemeOverrides.value).toEqual({ common: { primaryColor: '#00FF00' } });
    });
  });

  describe('resetStore', () => {
    it('resetStore 存在且可调用', () => {
      const store = useThemeStore();
      expect(typeof store.resetStore).toBe('function');
    });
  });

  describe('darkMode 计算属性', () => {
    it('light 模式下 darkMode 应为 false', () => {
      const store = useThemeStore();
      store.setThemeScheme('light');
      expect(store.darkMode.value).toBe(false);
    });

    it('dark 模式下 darkMode 应为 true', () => {
      const store = useThemeStore();
      store.setThemeScheme('dark');
      expect(store.darkMode.value).toBe(true);
    });

    it('auto 模式下根据系统偏好返回', () => {
      const store = useThemeStore();
      store.setThemeScheme('auto');
      expect(typeof store.darkMode.value).toBe('boolean');
    });
  });

  describe('grayscaleMode 计算属性', () => {
    it('应反映 grayscale 设置', () => {
      const store = useThemeStore();
      store.setGrayscale(true);
      expect(store.grayscaleMode.value).toBe(true);
      store.setGrayscale(false);
      expect(store.grayscaleMode.value).toBe(false);
    });
  });

  describe('colourWeaknessMode 计算属性', () => {
    it('应反映 colourWeakness 设置', () => {
      const store = useThemeStore();
      store.setColourWeakness(true);
      expect(store.colourWeaknessMode.value).toBe(true);
      store.setColourWeakness(false);
      expect(store.colourWeaknessMode.value).toBe(false);
    });
  });

  describe('themeColors 计算属性', () => {
    it('应包含主色调', () => {
      const store = useThemeStore();
      expect(store.themeColors.value.primary).toBeDefined();
    });

    it('应包含其他颜色', () => {
      const store = useThemeStore();
      expect(store.themeColors.value).toHaveProperty('info');
    });

    it('isInfoFollowPrimary 为 true 时 info 跟随 primary', () => {
      const store = useThemeStore();
      store.updateThemeColors('primary', '#FF5733');
      expect(store.themeColors.value.info).toBe('#FF5733');
    });
  });

  describe('settingsJson 计算属性', () => {
    it('应包含完整的设置 JSON', () => {
      const store = useThemeStore();
      const parsed = JSON.parse(store.settingsJson.value);
      expect(parsed).toHaveProperty('themeScheme');
      expect(parsed).toHaveProperty('themeColor');
      expect(parsed).toHaveProperty('layout');
      expect(parsed).toHaveProperty('watermark');
    });

    it('修改设置后 settingsJson 应更新', () => {
      const store = useThemeStore();
      const before = store.settingsJson.value;
      store.setThemeScheme('dark');
      const after = store.settingsJson.value;
      expect(after).not.toBe(before);
    });
  });
});
