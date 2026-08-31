import { computed, effectScope, onScopeDispose, ref, toRefs, watch } from 'vue';
import type { Ref } from 'vue';
import { useDateFormat, useEventListener, useNow, usePreferredColorScheme } from '@vueuse/core';
import { defineStore } from 'pinia';
import { getPaletteColorByNumber } from '@sa/color';
import { localStg } from '@/utils/storage';
import { SetupStoreId } from '@/enum';
import { useAuthStore } from '../auth';
import {
  addThemeVarsToGlobal,
  createThemeToken,
  getNaiveTheme,
  initThemeSettings,
  toggleAuxiliaryColorModes,
  toggleCssDarkMode
} from './shared';

/** Theme store */
export const useThemeStore = defineStore(SetupStoreId.Theme, () => {
  const scope = effectScope();
  const osTheme = usePreferredColorScheme();
  const authStore = useAuthStore();

  /** Theme settings */
  const settings: Ref<App.Theme.ThemeSetting> = ref(initThemeSettings());

  /** Optional NaiveUI theme overrides from preset */
  const naiveThemeOverrides: Ref<App.Theme.NaiveUIThemeOverride | undefined> = ref(undefined);

  /** Watermark time instance with controls */
  const { now: watermarkTime, pause: pauseWatermarkTime, resume: resumeWatermarkTime } = useNow({ controls: true });

  /** Dark mode */
  const darkMode = computed(() => {
    if (settings.value.themeScheme === 'auto') {
      return osTheme.value === 'dark';
    }
    return settings.value.themeScheme === 'dark';
  });

  /** grayscale mode */
  const grayscaleMode = computed(() => settings.value.grayscale);

  /** colourWeakness mode */
  const colourWeaknessMode = computed(() => settings.value.colourWeakness);

  /** Theme colors */
  const themeColors = computed(() => {
    const { themeColor, otherColor, isInfoFollowPrimary } = settings.value;
    const colors: App.Theme.ThemeColor = {
      primary: themeColor,
      ...otherColor,
      info: isInfoFollowPrimary ? themeColor : otherColor.info
    };
    return colors;
  });

  /** Naive theme */
  const naiveTheme = computed(() => getNaiveTheme(themeColors.value, settings.value, naiveThemeOverrides.value));

  /** Background style CSS */
  const backgroundStyle = computed(() => {
    const { background } = settings.value;
    switch (background.type) {
      case 'color':
        return { background: background.color };
      case 'gradient':
        return { background: background.gradient };
      case 'image':
        return {
          backgroundImage: background.image ? `url(${background.image})` : 'none',
          backgroundRepeat: background.repeat,
          backgroundSize: background.size,
          backgroundPosition: background.position
        };
      default:
        return {};
    }
  });

  /** Menu background style CSS */
  const menuBackgroundStyle = computed(() => {
    const { menuBackground } = settings.value;
    switch (menuBackground.type) {
      case 'color':
        return { background: menuBackground.color };
      case 'gradient':
        return { background: menuBackground.gradient };
      case 'image':
        return {
          backgroundImage: menuBackground.image ? `url(${menuBackground.image})` : 'none',
          backgroundRepeat: menuBackground.repeat,
          backgroundSize: menuBackground.size,
          backgroundPosition: menuBackground.position
        };
      default:
        return {};
    }
  });

  /**
   * Settings json
   *
   * It is for copy settings
   */
  const settingsJson = computed(() => JSON.stringify(settings.value));

  /** Watermark time date formatter */
  const formattedWatermarkTime = computed(() => {
    const { watermark } = settings.value;
    const date = useDateFormat(watermarkTime, watermark.timeFormat);
    return date.value;
  });

  /** Watermark content */
  const watermarkContent = computed(() => {
    const { watermark } = settings.value;
    let content = watermark.text;

    if (watermark.enableUserName && authStore.userInfo.user?.userName) {
      content = `${authStore.userInfo.user.userName}@${content}`;
    }

    if (watermark.enableTime) {
      content = `${content} ${formattedWatermarkTime.value}`;
    }

    return content;
  });

  /** Reset store */
  function resetStore() {
    const themeStore = useThemeStore();

    themeStore.$reset();
  }

  /**
   * Set theme scheme
   *
   * @param themeScheme
   */
  function setThemeScheme(themeScheme: UnionKey.ThemeScheme) {
    settings.value.themeScheme = themeScheme;
  }

  /**
   * Set grayscale value
   *
   * @param isGrayscale
   */
  function setGrayscale(isGrayscale: boolean) {
    settings.value.grayscale = isGrayscale;
  }

  /**
   * Set colourWeakness value
   *
   * @param isColourWeakness
   */
  function setColourWeakness(isColourWeakness: boolean) {
    settings.value.colourWeakness = isColourWeakness;
  }

  /** Toggle theme scheme */
  function toggleThemeScheme() {
    const themeSchemes: UnionKey.ThemeScheme[] = ['light', 'dark', 'auto'];

    const index = themeSchemes.findIndex(item => item === settings.value.themeScheme);

    const nextIndex = index === themeSchemes.length - 1 ? 0 : index + 1;

    const nextThemeScheme = themeSchemes[nextIndex];

    setThemeScheme(nextThemeScheme);
  }

  /**
   * Update theme colors
   *
   * @param key Theme color key
   * @param color Theme color
   */
  function updateThemeColors(key: App.Theme.ThemeColorKey, color: string) {
    let colorValue = color;

    if (settings.value.recommendColor) {
      // get a color palette by provided color and color name, and use the suitable color

      colorValue = getPaletteColorByNumber(color, 500, true);
    }

    if (key === 'primary') {
      settings.value.themeColor = colorValue;
    } else {
      settings.value.otherColor[key] = colorValue;
    }
  }

  /**
   * Set theme layout
   *
   * @param mode Theme layout mode
   */
  function setThemeLayout(mode: UnionKey.ThemeLayoutMode) {
    settings.value.layout.mode = mode;
  }

  /** Setup theme vars to global */
  function setupThemeVarsToGlobal() {
    const { themeTokens, darkThemeTokens } = createThemeToken(
      themeColors.value,
      settings.value.tokens,
      settings.value.recommendColor
    );
    addThemeVarsToGlobal(themeTokens, darkThemeTokens);
  }

  /**
   * Set watermark enable user name
   *
   * @param enable Whether to enable user name watermark
   */
  function setWatermarkEnableUserName(enable: boolean) {
    settings.value.watermark.enableUserName = enable;

    if (enable) {
      // settings.value.watermark.enableTime = false;
    }
  }

  /**
   * Set watermark enable time
   *
   * @param enable Whether to enable time watermark
   */
  function setWatermarkEnableTime(enable: boolean) {
    settings.value.watermark.enableTime = enable;

    if (enable) {
      // settings.value.watermark.enableUserName = false;
    }
  }

  /**
   * Set NaiveUI theme overrides
   *
   * @param overrides NaiveUI theme overrides or undefined to clear
   */
  function setNaiveThemeOverrides(overrides?: App.Theme.NaiveUIThemeOverride) {
    naiveThemeOverrides.value = overrides;
  }

  /** Only run timer when watermark is visible and time display is enabled */
  function updateWatermarkTimer() {
    const { watermark } = settings.value;
    const shouldRunTimer = watermark.visible && watermark.enableTime;

    if (shouldRunTimer) {
      resumeWatermarkTime();
    } else {
      pauseWatermarkTime();
    }
  }

  /** Cache theme settings */
  function cacheThemeSettings() {
    const isProd = import.meta.env.PROD;

    if (!isProd) return;

    localStg.set('themeSettings', settings.value);

    // 20260608-保存主题设置到后端
    const themeSettingsJson = JSON.stringify(settings.value);
    authStore.saveUserSettings(undefined, themeSettingsJson);
  }

  // cache theme settings when page is closed or refreshed
  useEventListener(window, 'beforeunload', () => {
    cacheThemeSettings();
  });

  // 20260808-【跨标签页主题同步】在 A 标签改主题色后，B 标签(wecom/IM 等)实时跟随
  // 机制：themeColors 的 watcher 会在本标签改色时把 primary 写入 localStorage('themeColor')，
  //       其它标签监听 storage 事件拿到新值，更新自身 settings，进而触发本标签的 :root 变量重写。
  //       wecom/IM 的主题色全部是 rgb(var(--primary-color)) 驱动，:root 一变即全局联动，无需额外改动。
  const storagePrefix = import.meta.env.VITE_STORAGE_PREFIX || '';
  const themeColorStorageKey = `${storagePrefix}themeColor`;
  const themeSchemeStorageKey = `${storagePrefix}themeScheme`;
  const themeSettingsStorageKey = `${storagePrefix}themeSettings`;

  function applyCrossTabThemeColor(primary?: string) {
    if (!primary) return;
    // 防止跨标签回写造成的循环：值一致则直接跳过
    if (settings.value.themeColor === primary) return;
    settings.value.themeColor = primary;
  }

  // 20260808-【跨标签页深/浅色同步】同步的是 themeScheme(light|dark|auto) 而非 darkMode 布尔，
  // 这样 'auto'(跟随系统) 的语义能完整保留，不会被跨标签同步降级成固定的 light/dark。
  const validThemeSchemes: UnionKey.ThemeScheme[] = ['light', 'dark', 'auto'];

  function applyCrossTabThemeScheme(scheme?: string) {
    if (!scheme) return;
    if (!validThemeSchemes.includes(scheme as UnionKey.ThemeScheme)) return;
    // 防止跨标签回写造成的循环：值一致则直接跳过
    if (settings.value.themeScheme === scheme) return;
    settings.value.themeScheme = scheme as UnionKey.ThemeScheme;
  }

  /** 安全解析 storage 事件里的值(localStg 存的是 JSON.stringify 后的字符串) */
  function parseStorageValue(raw: string): string | undefined {
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'string' ? parsed : undefined;
    } catch {
      return raw;
    }
  }

  useEventListener(window, 'storage', (e: StorageEvent) => {
    if (!e.newValue) return;

    if (e.key === themeColorStorageKey) {
      applyCrossTabThemeColor(parseStorageValue(e.newValue));
    } else if (e.key === themeSchemeStorageKey) {
      applyCrossTabThemeScheme(parseStorageValue(e.newValue));
    } else if (e.key === themeSettingsStorageKey) {
      // 整份设置被其它标签持久化时(离开页面前的 cacheThemeSettings)，同步主色 + 深浅色
      try {
        const parsed = JSON.parse(e.newValue) as App.Theme.ThemeSetting;
        applyCrossTabThemeColor(parsed?.themeColor);
        applyCrossTabThemeScheme(parsed?.themeScheme);
      } catch {}
    }
  });

  // watch store
  scope.run(() => {
    // watch dark mode
    watch(
      darkMode,
      val => {
        toggleCssDarkMode(val);
        localStg.set('darkMode', val);
      },
      { immediate: true }
    );

    watch(
      [grayscaleMode, colourWeaknessMode],
      val => {
        toggleAuxiliaryColorModes(val[0], val[1]);
      },
      { immediate: true }
    );

    // 20260808-跨标签同步：深/浅色(themeScheme)变更时落盘，供其它标签的 storage 监听消费
    // 首次(immediate)触发只应用到本标签，不写 localStorage —— 否则新开的标签会用自己的
    // 初始值覆盖 localStorage，反向把已打开标签的主题拉回默认值。
    let isFirstThemeSchemeSync = true;
    watch(
      () => settings.value.themeScheme,
      val => {
        if (isFirstThemeSchemeSync) {
          isFirstThemeSchemeSync = false;
          // 仅当本地尚无缓存时才补写，避免新标签用初始值覆盖其它标签已设置的值
          if (!localStg.get('themeScheme')) {
            localStg.set('themeScheme', val);
          }
          return;
        }
        localStg.set('themeScheme', val);
      },
      { immediate: true }
    );

    // themeColors change, update css vars and storage theme color
    let isFirstThemeColorSync = true;
    watch(
      themeColors,
      val => {
        setupThemeVarsToGlobal();
        if (isFirstThemeColorSync) {
          isFirstThemeColorSync = false;
          // 首次仅在本地无缓存时补写(供 loading 动画/social-callback 读取)，
          // 不覆盖其它标签已写入的值，防止反向污染
          if (!localStg.get('themeColor')) {
            localStg.set('themeColor', val.primary);
          }
          return;
        }
        localStg.set('themeColor', val.primary);
      },
      { immediate: true }
    );

    // watch watermark settings to control timer
    watch(
      () => [settings.value.watermark.visible, settings.value.watermark.enableTime],
      () => {
        updateWatermarkTimer();
      },
      { immediate: true }
    );
  });

    // 20260831-陈伟华-修复：字号/背景/菜单背景等深层属性变更不触发主题刷新
    // 原因：toRefs 只追踪顶层属性 identity，对嵌套对象属性变更不敏感
    // 方案：deep watcher 监听整个 settings，任何变更都重新生成 CSS 变量和 NaiveTheme
    watch(
      () => settings.value,
      () => {
        setupThemeVarsToGlobal();
      },
      { deep: true }
    );

    /** On scope dispose */
  onScopeDispose(() => {
    scope.stop();
  });

  return {
    ...toRefs(settings.value),
    darkMode,
    themeColors,
    naiveTheme,
    settingsJson,
    watermarkContent,
    // 20260831-陈伟华-导出背景样式和菜单背景样式的计算属性
    backgroundStyle,
    menuBackgroundStyle,
    setGrayscale,
    setColourWeakness,
    resetStore,
    setThemeScheme,
    toggleThemeScheme,
    updateThemeColors,
    setThemeLayout,
    setWatermarkEnableUserName,
    setWatermarkEnableTime,
    setNaiveThemeOverrides
  };
});
