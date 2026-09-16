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
import { LS_PREFS, LS_THEME } from '../route';
import { GRID_DEFAULT_SIZE } from '../core/constants';

/** 编辑器偏好。字段均为纯数据，便于整体 JSON 落盘 */
export interface StudioPrefs {
  /** 是否在画布上绘制网格 */
  showGrid: boolean;
  /** 网格间距（世界坐标 px） */
  gridSize: number;
  /** 是否吸附参考线 */
  snapToGuide: boolean;
  /** 是否吸附网格。与参考线同时开启时参考线优先，见 core/snap.ts */
  snapToGrid: boolean;
}

/** 默认偏好：不显示网格（避免新建文档就满屏线），吸附参考线开、吸附网格关 */
export const DEFAULT_PREFS: StudioPrefs = {
  showGrid: false,
  gridSize: GRID_DEFAULT_SIZE,
  snapToGuide: true,
  snapToGrid: false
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
  return {
    showGrid: typeof source.showGrid === 'boolean' ? source.showGrid : DEFAULT_PREFS.showGrid,
    // 网格间距为 0 或负数会让吸附除零、网格线画满整屏，因此要求正数才采纳
    gridSize: typeof source.gridSize === 'number' && source.gridSize > 0 ? source.gridSize : DEFAULT_PREFS.gridSize,
    snapToGuide: typeof source.snapToGuide === 'boolean' ? source.snapToGuide : DEFAULT_PREFS.snapToGuide,
    snapToGrid: typeof source.snapToGrid === 'boolean' ? source.snapToGrid : DEFAULT_PREFS.snapToGrid
  };
}

export const usePrefsStore = defineStore('studio-prefs', () => {
  /** 主题偏好（auto 表示跟随系统） */
  const theme = ref<ThemeMode>(readThemeMode());
  /** 系统当前是否深色，由外壳的媒体查询监听写入 */
  const systemDark = ref(false);
  /** 编辑器偏好 */
  const prefs = ref<StudioPrefs>(readPrefs());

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

  watch(theme, mode => writeStorage(LS_THEME, mode));
  watch(prefs, value => writeStorage(LS_PREFS, JSON.stringify(value)), { deep: true });

  return { theme, systemDark, prefs, resolvedTheme, setTheme, setSystemDark, updatePrefs };
});
