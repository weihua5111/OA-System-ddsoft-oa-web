import { computed, effectScope, nextTick, onScopeDispose, ref, toRefs, watch } from 'vue';
import type { Ref } from 'vue';
import { useDateFormat, useEventListener, useNow, usePreferredColorScheme } from '@vueuse/core';
import { defineStore } from 'pinia';
import { getPaletteColorByNumber } from '@sa/color';
import { localStg } from '@/utils/storage';
import { SetupStoreId } from '@/enum';
import { useAuthStore } from '../auth';
import { getToken } from '../auth/shared';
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

  /**
   * 20261022-chenweihua：登录界面强制浅色。
   *
   * 需求：系统的多套登录页样式（/login 与 /login/<module>）单独使用浅色主题，
   * 不跟随用户的主题模式，也不改用户设置——因此它是界面级开关，不进 settings，
   * 也就不会被 1.5s 防抖的保存链路写进后端。
   * 放在 darkMode 的计算链里而不是直接 toggle <html> 的 class，是为了复用既有的
   * 「darkMode 变化 → toggleCssDarkMode」watcher：进登录页锁定浅色、离开自动恢复，
   * 不需要两处各自维护 class。
   */
  const loginScene = ref(false);

  /** Dark mode */
  const darkMode = computed(() => {
    if (loginScene.value) {
      return false;
    }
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

  /**
   * 用户是否设置了有效的主题背景（color / gradient / image）。
   * image 类型但图片地址为空时等价于未设置，按未设置处理。
   * 用途：页面级容器（NLayout 等）会刷一层实色底，把系统背景完全盖住，
   *       只有确认"用户设置了背景"时才让这些容器透明，避免未设背景时改变原有观感。
   */
  const hasCustomBackground = computed(() => {
    const style = backgroundStyle.value;
    if (Object.keys(style).length === 0) return false;
    // image 类型但 URL 为空 → backgroundImage: 'none'，按未设处理
    if (style.backgroundImage === 'none') return false;
    return true;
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
   * 20260903-陈伟华-系统菜单统一下发 CSS 变量
   * 背景：通用菜单设置此前通过 NConfigProvider 的 Menu 主题覆盖下发，会影响页面内
   *   所有 NMenu（例如 /filemanager/filemanager 的内嵌左侧菜单），不符合"通用设置
   *   只作用于框架/系统菜单"的边界要求。
   * 方案：把通用设置下沉为 --sys-menu-* 系列 CSS 变量，仅由系统菜单容器
   *   （#__GLOBAL_SIDER_MENU__ / #__GLOBAL_HEADER_MENU__）承载，再由全局样式
   *   把 --sys-menu-* 映射回 Naive 的 --n-*。业务页面的 NMenu 不在上述容器内，
   *   自动不受影响。
   */
  const systemMenuVars = computed(() => {
    const vars: Record<string, string> = {};
    const { menuTextColor, activeTextColor, activeBgColor, menuItemHeight, menuIconSize, fontSize } = settings.value;

    // 默认态文字色（菜单文字颜色）：仅在用户显式设置时下发，避免覆盖系统默认
    if (menuTextColor) vars['--sys-menu-text-color'] = menuTextColor;

    // 选中态文字色：优先 activeTextColor，为空时回退到 menuTextColor（与原逻辑保持一致）
    const activeText = activeTextColor || menuTextColor;
    if (activeText) vars['--sys-menu-active-text'] = activeText;

    // 选中态背景色：仅在用户显式设置时下发
    if (activeBgColor) vars['--sys-menu-active-bg'] = activeBgColor;

    // 菜单项高度 / 区域字号 / 图标大小：始终下发默认值，保证设置变更能立即生效。
    // 注：菜单背景不走变量，直接由 menuBackgroundStyle 挂在菜单容器（global-sider /
    // global-header 菜单位 / 混合布局抽屉）上，避免与容器背景职责重叠。
    vars['--sys-menu-item-height'] = `${menuItemHeight || 40}px`;
    vars['--sys-menu-font-size'] = `${fontSize?.sider || 14}px`;
    vars['--sys-menu-icon-size'] = `${menuIconSize || 18}px`;

    return vars;
  });

  /**
   * 20260903-陈伟华-守卫类：依据通用设置是否被显式赋值动态生成，
   * 由 #__GLOBAL_SIDER_MENU__ / #__GLOBAL_HEADER_MENU__ 两个系统菜单容器挂载。
   * 全局 CSS 只在守卫类存在时才应用对应的 --sys-menu-* 覆盖，
   * 未设置的项目不会干扰 Naive 的默认观感。
   */
  const systemMenuClass = computed(() => ({
    'sys-menu-has-text': Boolean(settings.value.menuTextColor),
    'sys-menu-has-active-text': Boolean(settings.value.activeTextColor || settings.value.menuTextColor),
    'sys-menu-has-active-bg': Boolean(settings.value.activeBgColor)
  }));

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
    // 【临时排查-主题闪烁】定位后移除
    console.warn('[theme-debug] setThemeScheme →', themeScheme);
    console.trace('[theme-debug] setThemeScheme 调用栈');
    settings.value.themeScheme = themeScheme;
  }

  /**
   * 20261022-chenweihua：切换「登录界面强制浅色」。
   *
   * 与桌面端 oa-electron 的 forceLight 同一套语义：只影响当前界面，不改用户设置、
   * 不写后端。true 时 darkMode 恒为 false（于是 <html> 的 dark class 被摘掉），
   * 退出登录界面传 false 即按主题模式恢复。
   */
  function setLoginScene(inLogin: boolean) {
    loginScene.value = inLogin;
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
    // 20260902-把当前主题圆角一并注入到 :root 上的 --app-radius 全局变量，
    // 让普通 div 也能拿到主题圆角（NCard 用 --n-border-radius，普通 div 用 --app-radius）
    addThemeVarsToGlobal(themeTokens, darkThemeTokens, settings.value.themeRadius);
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
   * 20260831-陈伟华-从外部加载主题设置（后端同步入口）
   * 用 Object.assign 合并到当前 settings，保留 reactive 引用并触发 deep watcher
   */
  function loadThemeSettings(newSettings: Partial<App.Theme.ThemeSetting>) {
    // 【临时排查-主题闪烁】定位后移除
    console.warn(
      '[theme-debug] loadThemeSettings 收到 scheme=',
      newSettings.themeScheme,
      '当前 scheme=',
      settings.value.themeScheme
    );
    console.trace('[theme-debug] loadThemeSettings 调用栈');
    Object.assign(settings.value, newSettings);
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
    // 20260831-陈伟华-dev 模式也写入 localStorage（initThemeSettings 已支持 dev 读取）
    localStg.set('themeSettings', settings.value);

    // 20260608-保存主题设置到后端（beforeunload 兜底，防抖未触发时补存）
    // 未登录时跳过后端保存，避免 401
    // 20261019-chenweihua：透传 keepalive —— 页面即将销毁，必须走 fetch keepalive 通道，
    // 否则 axios(XHR) 会被浏览器中止，控制台刷 net::ERR_ABORTED 且后端收不到补存。
    if (!getToken()) return;
    const themeSettingsJson = JSON.stringify(settings.value);
    authStore.saveUserSettings(undefined, themeSettingsJson, { keepalive: true });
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

  // 20261120-chenweihua：跨标签同步回声抑制（实测深/浅色不停翻转的根因修复）：
  // storage 事件应用来的变更只在本标签渲染，不得再被 scheme watcher 回写 localStorage、
  // 不得被 deep watcher 存后端——否则两个初始值不同的标签会「收到对方值→回写→对方再收到」
  // 无限互翻。watcher 异步 flush，标志须在 nextTick（watcher job 之后）释放才能罩住回调。
  let crossTabApplying = 0;
  // 20261120-chenweihua：熔断冷却时间戳——互翻循环的同步事件间隔几百毫秒，
  // 正常用户跨标签同步是孤立单次事件，1s 内连发的同步视为循环回声丢弃
  let lastCrossTabSchemeAt = 0;
  function applyCrossTab(fn: () => void) {
    crossTabApplying += 1;
    fn();
    nextTick(() => {
      crossTabApplying -= 1;
    });
  }

  function applyCrossTabThemeColor(primary?: string) {
    if (!primary) return;
    // 防止跨标签回写造成的循环：值一致则直接跳过
    if (settings.value.themeColor === primary) return;
    applyCrossTab(() => {
      settings.value.themeColor = primary;
    });
  }

  // 20260808-【跨标签页深/浅色同步】同步的是 themeScheme(light|dark|auto) 而非 darkMode 布尔，
  // 这样 'auto'(跟随系统) 的语义能完整保留，不会被跨标签同步降级成固定的 light/dark。
  const validThemeSchemes: UnionKey.ThemeScheme[] = ['light', 'dark', 'auto'];

  function applyCrossTabThemeScheme(scheme?: string) {
    if (!scheme) return;
    if (!validThemeSchemes.includes(scheme as UnionKey.ThemeScheme)) return;
    // 防止跨标签回写造成的循环：值一致则直接跳过
    if (settings.value.themeScheme === scheme) return;
    // 【临时排查-主题闪烁】定位后移除
    console.warn('[theme-debug] 跨标签 scheme 同步 →', scheme, '当前=', settings.value.themeScheme);
    console.trace('[theme-debug] applyCrossTabThemeScheme 调用栈');
    // 20261120-chenweihua：冷却熔断——即使个别标签仍跑旧 bundle 持续互写，
    // 本标签对 1s 内连发的同步事件丢弃，振荡到不了渲染层
    const now = Date.now();
    if (now - lastCrossTabSchemeAt < 1000) return;
    lastCrossTabSchemeAt = now;
    applyCrossTab(() => {
      settings.value.themeScheme = scheme as UnionKey.ThemeScheme;
    });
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
      // 20260831-陈伟华-跨标签完整主题设置同步（而不仅是主色+深浅色）
      // 场景：用户在 A 标签改了字号/背景/菜单高度并保存，B 标签应实时同步
      try {
        const parsed = JSON.parse(e.newValue) as App.Theme.ThemeSetting;
        // 【临时排查-主题闪烁】定位后移除
        if (parsed.themeScheme !== settings.value.themeScheme) {
          console.warn(
            '[theme-debug] 跨标签 themeSettings 同步 scheme →',
            parsed.themeScheme,
            '当前=',
            settings.value.themeScheme
          );
          console.trace('[theme-debug] themeSettings storage 事件调用栈');
        }
        // 浅层合并：保留当前引用避免打断 reactive，新值覆盖旧值（回声抑制，见 applyCrossTab）
        applyCrossTab(() => {
          Object.assign(settings.value, parsed);
        });
      } catch {
        /* 其他标签页写入的内容损坏：忽略本次同步，等下一次 storage 事件 */
      }
    }
  });

  // watch store
  scope.run(() => {
    // watch dark mode
    watch(
      darkMode,
      val => {
        // 【临时排查-主题闪烁】darkMode 是 html.dark 的唯一开关，这里记录每次翻转及成因，定位后移除
        console.warn(
          '[theme-debug] darkMode 翻转 →',
          val,
          '| scheme=',
          settings.value.themeScheme,
          '| os=',
          osTheme.value,
          '| loginScene=',
          loginScene.value
        );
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
        // 20261120-chenweihua：跨标签应用来的变更不回写（回声抑制），否则多标签互翻
        if (crossTabApplying > 0) return;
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

    // 20260831-陈伟华-【主题设置实时保存】deep watcher 监听整个 settings，
    // 任何属性变更都重新生成 CSS 变量，同时防抖保存到后端
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    let lastSavedJson = ''; // 记录上次保存的 JSON，避免跨标签同步导致的重复保存
    watch(
      () => settings.value,
      () => {
        setupThemeVarsToGlobal();
        // 20261120-chenweihua：跨标签应用来的变更不存后端（回声抑制）——后端只收本标签用户主动改的设置，
        // 避免把对方标签的旧值再存回去、经后端同步链路反向注入形成循环
        if (crossTabApplying > 0) return;
        // 防抖 1.5s 后保存到后端，避免频繁拖拽/输入时多次请求
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          // 未登录时跳过后端保存，避免 401 重定向干扰登录流程
          if (!getToken()) return;
          const json = JSON.stringify(settings.value);
          // 内容未变则跳过（跨标签同步会触发 watcher 但数据相同）
          if (json === lastSavedJson) return;
          lastSavedJson = json;
          authStore.saveUserSettings(undefined, json).catch(() => {});
        }, 1500);
      },
      { deep: true }
    );
  });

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
    // 20260902-用户是否设置了主题背景：控制页面级容器是否让位给系统背景
    hasCustomBackground,
    // 20260903-陈伟华-通用菜单设置统一下发：CSS 变量 + 守卫类，仅作用于系统菜单
    systemMenuVars,
    systemMenuClass,
    setGrayscale,
    setColourWeakness,
    resetStore,
    setThemeScheme,
    toggleThemeScheme,
    setLoginScene,
    updateThemeColors,
    setThemeLayout,
    setWatermarkEnableUserName,
    setWatermarkEnableTime,
    setNaiveThemeOverrides,
    loadThemeSettings
  };
});
