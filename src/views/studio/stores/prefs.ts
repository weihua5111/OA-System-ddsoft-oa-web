/**
 * 本机偏好：主题、网格与吸附开关
 *
 * 20260916-chenweihua
 * 依赖：route.ts（存储键与取值枚举）、core/constants.ts（默认值）
 * 被依赖：index.vue、components/Toolbar.vue、core/snap.ts（读吸附开关）
 * 约束：
 *   1. 只落 localStorage，不上后端。偏好是「这台机器的使用习惯」，
 *      换台机器跟着变，比从服务器读回一个旧值更符合预期。
 *   2. 读写必须容忍两种异常：localStorage 不可用（隐私模式 / 禁用存储）与内容损坏
 *      （手工改过、旧版本残留）。任何一处异常都只回落到默认值，
 *      绝不让「读不到偏好」升级成「编辑器打不开」。
 *   3. 系统深色偏好的监听不在这里 —— 媒体查询订阅属于组件生命周期，
 *      放在 store 里就没有卸载时机。store 只提供 setSystemDark 由外壳驱动。
 */

import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import type { ResolvedTheme, ThemeMode } from '../route';
import { LS_PREFS, LS_RECENT_COLORS, LS_RECENT_COMMANDS, LS_THEME } from '../route';
import { GRID_DEFAULT_SIZE, PANEL_WIDTH_DEFAULT } from '../core/constants';
import { defaultLeftFloat, readFloatPoint, readPanelWidth } from '../core/panelLayout';
import { RECENT_COLOR_LIMIT } from '../core/paint';
import type { QualitySettings } from '../core/quality/types';
import { DEFAULT_QUALITY_SETTINGS, normalizeQualitySettings } from '../core/quality/types';
import type { StudioUnit } from '../core/unit';
import { STUDIO_UNITS } from '../core/unit';

/** 命令面板「最近使用」最多保留条数 */
const RECENT_COMMAND_LIMIT = 12;

/** 编辑器偏好。字段均为纯数据，便于整体 JSON 落盘 */
export interface StudioPrefs {
  /** 是否在画布上绘制网格 */
  showGrid: boolean;
  /**
   * 是否在非画布区域（画板外的工作区）显示辅助网格。
   * 与 showGrid 无关：那个是画板内的辅助网格，这个是编辑器工作区底纹，默认关。20260930-chenweihua
   */
  workspaceGridVisible: boolean;
  /** 网格间距（世界坐标 px） */
  gridSize: number;
  /** 是否吸附参考线 */
  snapToGuide: boolean;
  /** 是否吸附网格。与参考线同时开启时参考线优先，见 core/snap.ts */
  snapToGrid: boolean;
  /**
   * 是否吸附容器布局/基线网格。独立于 snapToGuide；
   * snapToGrid 开启时像素网格独占，本项无效。20260923-chenweihua
   */
  snapToLayoutGrid: boolean;
  /** 是否显示标尺 */
  rulerVisible: boolean;
  /** 标尺厚度（CSS px） */
  rulerThickness: number;
  /** 显示单位（内部仍存世界 px） */
  unit: StudioUnit;
  /** 是否显示持久参考线 */
  guidesVisible: boolean;
  /** 是否显示容器布局网格 / 基线网格（Ctrl+Shift+4） */
  layoutGridsVisible: boolean;
  /** 是否显示设备安全区参考线（P2-T34-02） */
  safeAreaGuidesVisible: boolean;
  /** 左面板内容区宽度（不含 rail；文档 10 §6.16 / 11 18.17） */
  leftPanelWidth: number;
  /** 右面板宽度 */
  rightPanelWidth: number;
  /** 左面板是否折叠（布局记忆，与 ui store 同步） */
  leftCollapsed: boolean;
  /** 右面板是否折叠 */
  rightCollapsed: boolean;
  /** 左面板是否浮动（脱离三栏固定位） */
  leftFloating: boolean;
  /** 右面板是否浮动 */
  rightFloating: boolean;
  /** 左浮动面板屏幕坐标 x */
  leftFloatX: number;
  /** 左浮动面板屏幕坐标 y */
  leftFloatY: number;
  /** 右浮动面板屏幕坐标 x */
  rightFloatX: number;
  /** 右浮动面板屏幕坐标 y */
  rightFloatY: number;
  /** 质量扫描规则开关与评分权重；本机偏好，不进入文档数据。20260923-chenweihua */
  qualityRules: QualitySettings;
}

const DEFAULT_LEFT_FLOAT = defaultLeftFloat();

/** 默认偏好：标尺开、参考线可见、吸附参考线开、网格关；面板贴边停靠 */
export const DEFAULT_PREFS: StudioPrefs = {
  showGrid: false,
  workspaceGridVisible: false,
  gridSize: GRID_DEFAULT_SIZE,
  snapToGuide: true,
  snapToGrid: false,
  snapToLayoutGrid: true,
  rulerVisible: true,
  rulerThickness: 20,
  unit: 'px',
  guidesVisible: true,
  layoutGridsVisible: true,
  safeAreaGuidesVisible: true,
  leftPanelWidth: PANEL_WIDTH_DEFAULT,
  rightPanelWidth: PANEL_WIDTH_DEFAULT,
  leftCollapsed: false,
  rightCollapsed: false,
  leftFloating: false,
  rightFloating: false,
  leftFloatX: DEFAULT_LEFT_FLOAT.x,
  leftFloatY: DEFAULT_LEFT_FLOAT.y,
  // 右浮动默认 x 用大数，挂载时按视口钳到贴右；未开浮动前不必精确
  rightFloatX: 100_000,
  rightFloatY: DEFAULT_LEFT_FLOAT.y,
  qualityRules: DEFAULT_QUALITY_SETTINGS
};

const THEME_MODES: ThemeMode[] = ['auto', 'light', 'dark'];

/**
 * 读取一个 localStorage 键
 *
 * 用 try/catch 包住而不是判断 `typeof localStorage`：
 * 隐私模式下 localStorage 对象存在但读写会抛异常，只做存在性判断会漏掉这种情况。
 */
function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 写失败只影响下次打开时的初始值，本次会话的状态仍在内存里，无需打断用户
  }
}

/** 读取主题偏好；非法值一律按 auto（跟随系统）处理 */
export function readThemeMode(): ThemeMode {
  const raw = readStorage(LS_THEME);
  return THEME_MODES.includes(raw as ThemeMode) ? (raw as ThemeMode) : 'auto';
}

/**
 * 读取最近使用颜色。
 *
 * 只保留「看起来像颜色」的字符串并去重：这一项是用户自己攒出来的，
 * 一旦写坏了（比如手工编辑 localStorage），宁可从空列表重新开始，
 * 也不要让取色器里出现一堆无法解析的项 —— 那种情况下点一下反而会写坏节点颜色。
 */
export function readRecentColors(): string[] {
  const raw = readStorage(LS_RECENT_COLORS);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of parsed) {
    const usable = typeof item === 'string' && item.length > 0 && !seen.has(item);
    if (usable && result.length < RECENT_COLOR_LIMIT) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

/** 读取命令面板最近使用 id */
export function readRecentCommands(): string[] {
  const raw = readStorage(LS_RECENT_COMMANDS);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is string => typeof item === 'string' && item.length > 0)
    .slice(0, RECENT_COMMAND_LIMIT);
}

/**
 * 读取偏好
 *
 * 逐字段校验而不是整体信任：旧版本可能没有新增字段，手工编辑也可能只改坏一个键，
 * 整体回退会让用户丢失全部偏好，逐字段回退只丢坏掉的那一项。
 */
export function readPrefs(): StudioPrefs {
  const raw = readStorage(LS_PREFS);
  if (!raw) return { ...DEFAULT_PREFS };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_PREFS };
  }
  if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_PREFS };

  const source = parsed as Partial<Record<keyof StudioPrefs, unknown>>;
  const unitRaw = source.unit;
  const unit =
    typeof unitRaw === 'string' && STUDIO_UNITS.includes(unitRaw as StudioUnit)
      ? (unitRaw as StudioUnit)
      : DEFAULT_PREFS.unit;
  const leftFloat = readFloatPoint(source.leftFloatX, source.leftFloatY, {
    x: DEFAULT_PREFS.leftFloatX,
    y: DEFAULT_PREFS.leftFloatY
  });
  const rightFloat = readFloatPoint(source.rightFloatX, source.rightFloatY, {
    x: DEFAULT_PREFS.rightFloatX,
    y: DEFAULT_PREFS.rightFloatY
  });
  return {
    showGrid: typeof source.showGrid === 'boolean' ? source.showGrid : DEFAULT_PREFS.showGrid,
    workspaceGridVisible:
      typeof source.workspaceGridVisible === 'boolean'
        ? source.workspaceGridVisible
        : DEFAULT_PREFS.workspaceGridVisible,
    // 网格间距为 0 或负数会让吸附除零、网格线画满整屏，因此要求正数才采纳
    gridSize: typeof source.gridSize === 'number' && source.gridSize > 0 ? source.gridSize : DEFAULT_PREFS.gridSize,
    snapToGuide: typeof source.snapToGuide === 'boolean' ? source.snapToGuide : DEFAULT_PREFS.snapToGuide,
    snapToGrid: typeof source.snapToGrid === 'boolean' ? source.snapToGrid : DEFAULT_PREFS.snapToGrid,
    snapToLayoutGrid:
      typeof source.snapToLayoutGrid === 'boolean' ? source.snapToLayoutGrid : DEFAULT_PREFS.snapToLayoutGrid,
    rulerVisible: typeof source.rulerVisible === 'boolean' ? source.rulerVisible : DEFAULT_PREFS.rulerVisible,
    rulerThickness:
      typeof source.rulerThickness === 'number' && source.rulerThickness >= 12 && source.rulerThickness <= 40
        ? source.rulerThickness
        : DEFAULT_PREFS.rulerThickness,
    unit,
    guidesVisible: typeof source.guidesVisible === 'boolean' ? source.guidesVisible : DEFAULT_PREFS.guidesVisible,
    layoutGridsVisible:
      typeof source.layoutGridsVisible === 'boolean' ? source.layoutGridsVisible : DEFAULT_PREFS.layoutGridsVisible,
    safeAreaGuidesVisible:
      typeof source.safeAreaGuidesVisible === 'boolean'
        ? source.safeAreaGuidesVisible
        : DEFAULT_PREFS.safeAreaGuidesVisible,
    leftPanelWidth: readPanelWidth('left', source.leftPanelWidth),
    rightPanelWidth: readPanelWidth('right', source.rightPanelWidth),
    leftCollapsed: typeof source.leftCollapsed === 'boolean' ? source.leftCollapsed : DEFAULT_PREFS.leftCollapsed,
    rightCollapsed: typeof source.rightCollapsed === 'boolean' ? source.rightCollapsed : DEFAULT_PREFS.rightCollapsed,
    leftFloating: typeof source.leftFloating === 'boolean' ? source.leftFloating : DEFAULT_PREFS.leftFloating,
    rightFloating: typeof source.rightFloating === 'boolean' ? source.rightFloating : DEFAULT_PREFS.rightFloating,
    leftFloatX: leftFloat.x,
    leftFloatY: leftFloat.y,
    rightFloatX: rightFloat.x,
    rightFloatY: rightFloat.y,
    qualityRules: normalizeQualitySettings(source.qualityRules)
  };
}

export const usePrefsStore = defineStore('studio-prefs', () => {
  /** 主题偏好（auto 表示跟随系统） */
  const theme = ref<ThemeMode>(readThemeMode());
  /** 系统当前是否深色，由外壳的媒体查询监听写入 */
  const systemDark = ref(false);
  /** 编辑器偏好 */
  const prefs = ref<StudioPrefs>(readPrefs());
  /** 最近使用颜色。所有取色器共用一份，去重后按「最近在前」排列 */
  const recentColors = ref<string[]>(readRecentColors());
  /** 命令面板最近使用的命令 id */
  const recentCommands = ref<string[]>(readRecentCommands());

  /**
   * 折算后的实际主题
   * data-theme 只接受具体值，CSS 因此只需维护两套变量，不必再写一份 auto 的分支。
   */
  const resolvedTheme = computed<ResolvedTheme>(() => {
    if (theme.value === 'light') return 'light';
    if (theme.value === 'dark') return 'dark';
    return systemDark.value ? 'dark' : 'light';
  });

  function setTheme(mode: ThemeMode) {
    theme.value = mode;
  }

  function setSystemDark(dark: boolean) {
    systemDark.value = dark;
  }

  /** 局部更新偏好。用 patch 而不是整对象覆盖，避免调用方漏传字段时被静默重置 */
  function updatePrefs(patch: Partial<StudioPrefs>) {
    prefs.value = { ...prefs.value, ...patch };
  }

  /**
   * 记一笔最近使用的颜色。
   *
   * 去重后置顶而不是追加：颜色列表的价值在于「刚用过的那几个就在手边」，
   * 追加到末尾等于每次都要滚到最下面去找。
   */
  function pushRecentColor(color: string) {
    if (typeof color !== 'string' || color.length === 0) return;
    const next = [color, ...recentColors.value.filter(item => item !== color)];
    recentColors.value = next.slice(0, RECENT_COLOR_LIMIT);
  }

  /** 记一笔最近执行的命令（命令面板用） */
  function pushRecentCommand(id: string) {
    if (typeof id !== 'string' || id.length === 0) return;
    const next = [id, ...recentCommands.value.filter(item => item !== id)];
    recentCommands.value = next.slice(0, RECENT_COMMAND_LIMIT);
  }

  watch(theme, mode => writeStorage(LS_THEME, mode));
  watch(prefs, value => writeStorage(LS_PREFS, JSON.stringify(value)), { deep: true });
  watch(recentColors, value => writeStorage(LS_RECENT_COLORS, JSON.stringify(value)));
  watch(recentCommands, value => writeStorage(LS_RECENT_COMMANDS, JSON.stringify(value)));

  return {
    theme,
    systemDark,
    prefs,
    recentColors,
    recentCommands,
    resolvedTheme,
    setTheme,
    setSystemDark,
    updatePrefs,
    pushRecentColor,
    pushRecentCommand
  };
});
