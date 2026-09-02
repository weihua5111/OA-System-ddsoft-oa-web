import type { GlobalThemeOverrides } from 'naive-ui';
import { defu } from 'defu';
import { addColorAlpha, getColorPalette, getPaletteColorByNumber, getRgb } from '@sa/color';
import { DARK_CLASS } from '@/constants/app';
import { toggleHtmlClass } from '@/utils/common';
import { localStg } from '@/utils/storage';
import { overrideThemeSettings, themeSettings } from '@/theme/settings';
import { themeVars } from '@/theme/vars';

/** dev 模式下允许被运行时值覆盖的深浅色枚举(与跨标签同步的白名单保持一致) */
const DEV_OVERRIDABLE_SCHEMES: UnionKey.ThemeScheme[] = ['light', 'dark', 'auto'];

/**
 * 20260808-【dev 模式下新标签继承当前主题】
 *
 * dev 原本直接返回 `src/theme/settings.ts` 的硬编码值，导致新开标签总是回到默认蓝，
 * 与已打开标签的主题不一致(跨标签同步只能同步"已打开"的标签)。
 *
 * 这里只继承 `themeColor` / `themeScheme` 两项 —— 它们是用户在主题抽屉里手动改的、
 * 也正是跨标签同步覆盖的范围；其余配置(布局 / tokens / 水印等)仍以源码为准，
 * 完整保留 dev 下"改 settings.ts 立即生效"的调试能力。
 *
 * 逃生舱：把源码里的默认主色+深浅色做成快照存盘，一旦开发者改动了 `src/theme/settings.ts`
 * 的这两项，快照比对失败 → 丢弃运行时覆盖并以源码为准，避免"改了源码不生效"的困惑。
 *
 * @param base 来自 `src/theme/settings.ts` 的默认设置
 */
function applyDevRuntimeTheme(base: App.Theme.ThemeSetting): App.Theme.ThemeSetting {
  const baseSnapshot = `${base.themeColor}|${base.themeScheme}`;

  // 源码默认值发生变化 → 源码优先，清掉运行时覆盖
  if (localStg.get('devThemeBase') !== baseSnapshot) {
    localStg.set('devThemeBase', baseSnapshot);
    localStg.remove('themeColor');
    localStg.remove('themeScheme');
    return base;
  }

  const overrides: Partial<App.Theme.ThemeSetting> = {};

  // 20260831-陈伟华-dev 模式也读取 localStorage 中的完整主题设置
  // 这样后端同步到 localStorage 的 fontSize/menuItemHeight/background 等配置在 dev 下也能生效
  const cachedSettings = localStg.get('themeSettings');
  if (cachedSettings && typeof cachedSettings === 'object') {
    Object.assign(overrides, cachedSettings);
  }

  const cachedColor = localStg.get('themeColor');
  if (cachedColor) {
    overrides.themeColor = cachedColor;
  }

  const cachedScheme = localStg.get('themeScheme');
  if (cachedScheme && DEV_OVERRIDABLE_SCHEMES.includes(cachedScheme)) {
    overrides.themeScheme = cachedScheme;
  }

  return defu(overrides, base);
}

/** Init theme settings */
export function initThemeSettings() {
  const isProd = import.meta.env.PROD;

  // if it is development mode, the theme settings will not be cached, by update `themeSettings` in `src/theme/settings.ts` to update theme settings
  // 例外：themeColor / themeScheme 会继承当前运行时的值，保证新开标签与已打开标签主题一致
  if (!isProd) return applyDevRuntimeTheme(themeSettings);

  // if it is production mode, the theme settings will be cached in localStorage
  // if want to update theme settings when publish new version, please update `overrideThemeSettings` in `src/theme/settings.ts`

  const localSettings = localStg.get('themeSettings');

  let settings = defu(localSettings, themeSettings);

  const isOverride = localStg.get('overrideThemeFlag') === BUILD_TIME;

  if (!isOverride) {
    settings = defu(overrideThemeSettings, settings);

    localStg.set('overrideThemeFlag', BUILD_TIME);
  }

  return settings;
}

/**
 * create theme token css vars value by theme settings
 *
 * @param colors Theme colors
 * @param tokens Theme setting tokens
 * @param [recommended=false] Use recommended color. Default is `false`
 */
export function createThemeToken(
  colors: App.Theme.ThemeColor,
  tokens?: App.Theme.ThemeSetting['tokens'],
  recommended = false
) {
  const paletteColors = createThemePaletteColors(colors, recommended);

  const { light, dark } = tokens || themeSettings.tokens;

  const themeTokens: App.Theme.ThemeTokenCSSVars = {
    colors: {
      ...paletteColors,
      nprogress: paletteColors.primary,
      ...light.colors
    },
    boxShadow: {
      ...light.boxShadow
    }
  };

  const darkThemeTokens: App.Theme.ThemeTokenCSSVars = {
    colors: {
      ...themeTokens.colors,
      ...dark?.colors
    },
    boxShadow: {
      ...themeTokens.boxShadow,
      ...dark?.boxShadow
    }
  };

  return {
    themeTokens,
    darkThemeTokens
  };
}

/**
 * Create theme palette colors
 *
 * @param colors Theme colors
 * @param [recommended=false] Use recommended color. Default is `false`
 */
function createThemePaletteColors(colors: App.Theme.ThemeColor, recommended = false) {
  const colorKeys = Object.keys(colors) as App.Theme.ThemeColorKey[];
  const colorPaletteVar = {} as App.Theme.ThemePaletteColor;

  colorKeys.forEach(key => {
    const colorMap = getColorPalette(colors[key], recommended);

    colorPaletteVar[key] = colorMap.get(500)!;

    colorMap.forEach((hex, number) => {
      colorPaletteVar[`${key}-${number}`] = hex;
    });
  });

  return colorPaletteVar;
}

/**
 * Get css var by tokens
 *
 * @param tokens Theme base tokens
 */
function getCssVarByTokens(tokens: App.Theme.BaseToken) {
  const styles: string[] = [];

  function removeVarPrefix(value: string) {
    return value.replace('var(', '').replace(')', '');
  }

  function removeRgbPrefix(value: string) {
    return value.replace('rgb(', '').replace(')', '');
  }

  for (const [key, tokenValues] of Object.entries(themeVars)) {
    for (const [tokenKey, tokenValue] of Object.entries(tokenValues)) {
      let cssVarsKey = removeVarPrefix(tokenValue);
      let cssValue = tokens[key][tokenKey];

      if (key === 'colors') {
        cssVarsKey = removeRgbPrefix(cssVarsKey);
        // 20260831-陈伟华-修复：空字符串/undefined 被 getRgb 解析为黑色；transparent 和 rgba 的 alpha 也需特殊处理
        if (!cssValue || cssValue === '' || cssValue === 'transparent') {
          // 空值或 transparent → 写入完全透明，避免残留上次主题的颜色
          cssValue = '0 0 0 / 0';
        } else if (cssValue.startsWith('rgba(')) {
          const rgbaMatch = cssValue.match(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/);
          if (rgbaMatch) {
            cssValue = `${rgbaMatch[1]} ${rgbaMatch[2]} ${rgbaMatch[3]} / ${rgbaMatch[4]}`;
          }
        } else {
          const { r, g, b } = getRgb(cssValue);
          cssValue = `${r} ${g} ${b}`;
        }
      }

      styles.push(`${cssVarsKey}: ${cssValue}`);
    }
  }

  const styleStr = styles.join(';');

  return styleStr;
}

/**
 * Add theme vars to global
 *
 * @param tokens
 */
export function addThemeVarsToGlobal(tokens: App.Theme.BaseToken, darkTokens: App.Theme.BaseToken, radius?: number) {
  const cssVarStr = getCssVarByTokens(tokens);
  const darkCssVarStr = getCssVarByTokens(darkTokens);

  // 20260902-把主题圆角额外暴露成 :root 上的全局 CSS 变量 --app-radius，
  // 让普通 div（没有用 NCard 等 Naive 组件）的自定义容器也能拿到主题圆角。
  // 关键点：Naive UI 的 --n-border-radius 是 Naive 组件自己在渲染时注入到自身根元素的，
  // CSS 变量在普通 div 上没有祖先可继承，必须显式在 :root 上注入。
  const themeRadiusPx = `${radius ?? themeSettings.themeRadius ?? 8}px`;

  const css = `
    :root {
      ${cssVarStr}
      --app-radius: ${themeRadiusPx};
      --app-radius-sm: ${themeRadiusPx};
    }
  `;

  const darkCss = `
    html.${DARK_CLASS} {
      ${darkCssVarStr}
      --app-radius: ${themeRadiusPx};
      --app-radius-sm: ${themeRadiusPx};
    }
  `;

  const styleId = 'theme-vars';

  const style = document.querySelector(`#${styleId}`) || document.createElement('style');

  style.id = styleId;

  style.textContent = css + darkCss;

  document.head.appendChild(style);
}

/**
 * Toggle css dark mode
 *
 * @param darkMode Is dark mode
 */
export function toggleCssDarkMode(darkMode = false) {
  const { add, remove } = toggleHtmlClass(DARK_CLASS);

  if (darkMode) {
    add();
  } else {
    remove();
  }
}

/**
 * Toggle auxiliary color modes
 *
 * @param grayscaleMode
 * @param colourWeakness
 */
export function toggleAuxiliaryColorModes(grayscaleMode = false, colourWeakness = false) {
  const htmlElement = document.documentElement;
  htmlElement.style.filter = [grayscaleMode ? 'grayscale(100%)' : '', colourWeakness ? 'invert(80%)' : '']
    .filter(Boolean)
    .join(' ');
}

type NaiveColorScene = '' | 'Suppl' | 'Hover' | 'Pressed' | 'Active';
type NaiveColorKey = `${App.Theme.ThemeColorKey}Color${NaiveColorScene}`;
type NaiveThemeColor = Partial<Record<NaiveColorKey, string>>;
interface NaiveColorAction {
  scene: NaiveColorScene;
  handler: (color: string) => string;
}

/**
 * Get naive theme colors
 *
 * @param colors Theme colors
 * @param [recommended=false] Use recommended color. Default is `false`
 */
function getNaiveThemeColors(colors: App.Theme.ThemeColor, recommended = false) {
  const colorActions: NaiveColorAction[] = [
    { scene: '', handler: color => color },
    { scene: 'Suppl', handler: color => color },
    { scene: 'Hover', handler: color => getPaletteColorByNumber(color, 500, recommended) },
    { scene: 'Pressed', handler: color => getPaletteColorByNumber(color, 700, recommended) },
    { scene: 'Active', handler: color => addColorAlpha(color, 0.1) }
  ];

  const themeColors: NaiveThemeColor = {};

  const colorEntries = Object.entries(colors) as [App.Theme.ThemeColorKey, string][];

  colorEntries.forEach(color => {
    colorActions.forEach(action => {
      const [colorType, colorValue] = color;
      const colorKey: NaiveColorKey = `${colorType}Color${action.scene}`;
      themeColors[colorKey] = action.handler(colorValue);
    });
  });

  return themeColors;
}

/**
 * Get naive theme
 *
 * @param colors Theme colors
 * @param settings Theme settings object
 * @param overrides Optional manual overrides from preset
 */
export function getNaiveTheme(
  colors: App.Theme.ThemeColor,
  settings: App.Theme.ThemeSetting,
  overrides?: GlobalThemeOverrides
) {
  const { primary: colorLoading } = colors;

  // macOS hairline edge — a 0.5px neutral border that reads on both light and dark,
  // replacing the heavy opaque borders typical of web admin templates.
  const hairline = '0 0 0 0.5px rgba(0, 0, 0, 0.05)';
  const borderColor = 'rgba(128, 128, 128, 0.16)';
  const shadowCard = `${hairline}, 0 1px 2px rgba(0, 0, 0, 0.06)`;
  const shadowPopover = '0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 4px 16px rgba(0, 0, 0, 0.1)';
  const shadowWindow =
    '0 0 0 0.5px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.08), 0 8px 30px rgba(0, 0, 0, 0.14), 0 24px 60px rgba(0, 0, 0, 0.08)';

  const fs = settings.fontSize || {};
  // 20260902-圆角统一：所有卡片/弹窗/抽屉/表格统一使用主题设置中的圆角度 themeRadius，
  // 不再各自硬编码 8px/12px，确保 /svc/backup 等页面卡片随主题圆角变化。
  const themeRadius = `${settings.themeRadius || 8}px`;
  const theme: GlobalThemeOverrides = {
    common: {
      ...getNaiveThemeColors(colors, settings.recommendColor),
      borderRadius: themeRadius,
      // 20260831-陈伟华-字号联动：按通用设置中各区域字号动态覆盖
      fontSize: `${fs.base || 14}px`,
      fontSizeSmall: `${Math.max(12, (fs.base || 14) - 1)}px`,
      fontSizeMedium: `${fs.base || 14}px`,
      fontSizeLarge: `${Math.min(18, (fs.base || 14) + 2)}px`,
      lineHeight: '1.6',
      // Refactoring UI 高度阶梯：28/32/38
      heightSmall: `${(fs.base || 14) + 14}px`,
      heightMedium: `${(fs.base || 14) + 18}px`,
      heightLarge: `${(fs.base || 14) + 24}px`
    },
    LoadingBar: {
      colorLoading
    },
    Card: {
      borderRadius: themeRadius,
      borderColor,
      boxShadow: shadowCard,
      paddingSmall: '12px',
      paddingMedium: '16px',
      paddingLarge: '20px'
    },
    Modal: {
      borderRadius: themeRadius,
      boxShadow: shadowWindow
    },
    Dialog: {
      borderRadius: themeRadius,
      boxShadow: shadowWindow
    },
    Drawer: {
      borderRadius: themeRadius,
      boxShadow: '0 0 0 0.5px rgba(0, 0, 0, 0.1), 0 8px 30px rgba(0, 0, 0, 0.14)'
    },
    Button: {
      textColorPrimary: '#ffffff',
      borderRadius: '6px',
      borderRadiusSmall: '6px',
      borderRadiusMedium: '6px',
      borderRadiusLarge: '6px'
    },
    Input: {
      borderRadius: '6px',
      borderColor: 'rgba(128, 128, 128, 0.2)',
      borderColorHover: 'rgba(128, 128, 128, 0.32)',
      borderColorFocus: colors.primary
    },
    // 20260829-fix: thColor/tdColor 不能硬编码白色，会覆盖 Naive UI 暗色模式默认色，
    // 导致表格行在暗色下仍是白块。交由 Naive 的 light/dark 自动处理。
    DataTable: {
      borderRadius: themeRadius,
      borderColor,
      thPaddingSmall: '8px 12px',
      thPaddingMedium: '10px 12px',
      tdPaddingSmall: '8px 12px',
      tdPaddingMedium: '10px 12px'
    },
    Table: {
      borderRadius: themeRadius,
      borderColor,
      thPaddingSmall: '8px 12px',
      thPaddingMedium: '10px 12px',
      tdPaddingSmall: '8px 12px',
      tdPaddingMedium: '10px 12px'
    },
    Menu: {
      borderRadius: '6px',
      // 20260831-陈伟华-菜单高度联动：从 settings 读取 menuItemHeight 覆盖 NaiveUI Menu 项高
      itemHeight: `${settings.menuItemHeight || 32}px`,
      // 20260902-陈伟华-菜单区域字号联动：让“菜单区域字号”真正作用到菜单文字，而不只是 Logo
      fontSize: `${fs.sider || 14}px`,
      // 20260902-陈伟华-菜单文字/图标/背景颜色：把“默认态”和“选中态”拆开配置。
      // - menuTextColor：默认态文字/图标色；为空则不覆盖，保持系统默认
      // - activeTextColor：选中态文字/图标色；为空时回退到 menuTextColor（保持"全统一"的老行为）
      // - activeBgColor：选中态背景色；为空则用系统默认选中背景
      // 关键点：Naive Menu 的图标颜色走独立的 --n-item-icon-color 变量，并不随文字色变化，
      // 因此必须把 itemIconColor 系列也一并覆盖，SVG 图标(currentColor)才会跟文字同色。
      // ===== 默认态文字/图标（仅当设置了 menuTextColor 时覆盖）=====
      ...(settings.menuTextColor
        ? {
            itemTextColor: settings.menuTextColor,
            itemTextColorHover: settings.menuTextColor,
            itemTextColorInverted: settings.menuTextColor,
            itemTextColorHoverInverted: settings.menuTextColor,
            itemIconColor: settings.menuTextColor,
            itemIconColorHover: settings.menuTextColor,
            itemIconColorCollapsed: settings.menuTextColor,
            itemIconColorInverted: settings.menuTextColor,
            itemIconColorHoverInverted: settings.menuTextColor,
            itemIconColorCollapsedInverted: settings.menuTextColor,
            // 展开/折叠箭头(子菜单符号)默认色也跟随菜单文字颜色
            arrowColor: settings.menuTextColor,
            arrowColorInverted: settings.menuTextColor
          }
        : {}),
      // ===== 选中态文字/图标：优先 activeTextColor，为空回退 menuTextColor =====
      ...(settings.activeTextColor || settings.menuTextColor
        ? {
            itemTextColorActive: settings.activeTextColor || settings.menuTextColor,
            itemTextColorActiveHover: settings.activeTextColor || settings.menuTextColor,
            itemTextColorChildActive: settings.activeTextColor || settings.menuTextColor,
            itemTextColorChildActiveHover: settings.activeTextColor || settings.menuTextColor,
            itemTextColorActiveInverted: settings.activeTextColor || settings.menuTextColor,
            itemTextColorActiveHoverInverted: settings.activeTextColor || settings.menuTextColor,
            itemTextColorChildActiveInverted: settings.activeTextColor || settings.menuTextColor,
            itemTextColorChildActiveHoverInverted: settings.activeTextColor || settings.menuTextColor,
            itemIconColorActive: settings.activeTextColor || settings.menuTextColor,
            itemIconColorActiveHover: settings.activeTextColor || settings.menuTextColor,
            itemIconColorChildActive: settings.activeTextColor || settings.menuTextColor,
            itemIconColorChildActiveHover: settings.activeTextColor || settings.menuTextColor,
            itemIconColorActiveInverted: settings.activeTextColor || settings.menuTextColor,
            itemIconColorActiveHoverInverted: settings.activeTextColor || settings.menuTextColor,
            itemIconColorChildActiveInverted: settings.activeTextColor || settings.menuTextColor,
            itemIconColorChildActiveHoverInverted: settings.activeTextColor || settings.menuTextColor
          }
        : {}),
      // ===== 选中态背景：仅当设置了 activeBgColor 时覆盖 =====
      ...(settings.activeBgColor
        ? {
            itemColorActive: settings.activeBgColor,
            itemColorActiveHover: settings.activeBgColor,
            itemColorActiveCollapsed: settings.activeBgColor,
            itemColorActiveInverted: settings.activeBgColor,
            itemColorActiveHoverInverted: settings.activeBgColor,
            itemColorActiveCollapsedInverted: settings.activeBgColor
          }
        : {})
    },
    Tag: {
      borderRadius: '4px'
    },
    Popover: {
      borderRadius: themeRadius,
      boxShadow: shadowPopover
    },
    Dropdown: {
      borderRadius: themeRadius,
      boxShadow: shadowPopover
    },
    Select: {
      borderRadius: '6px'
    },
    Form: {
      labelFontSizeSmall: '14px',
      labelFontSizeMedium: '14px',
      labelFontSizeLarge: '14px',
      feedbackFontSizeSmall: '13px',
      feedbackFontSizeMedium: '13px',
      feedbackFontSizeLarge: '13px'
    },
    Message: {
      borderRadius: themeRadius,
      boxShadow: shadowPopover,
      fontSize: '14px'
    },
    Notification: {
      borderRadius: themeRadius,
      boxShadow: '0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 8px 30px rgba(0, 0, 0, 0.12)'
    },
    Tooltip: {
      borderRadius: '6px',
      fontSize: '13px'
    }
  };

  // If there are overrides, merge them with priority
  // overrides has higher priority than auto-generated theme
  return overrides ? defu(overrides, theme) : theme;
}
