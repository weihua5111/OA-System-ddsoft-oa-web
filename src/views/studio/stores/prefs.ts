/**
 * 本机偏好：主题、网格与吸附开关
 *
 * 20260916-chenweihua
 * 依赖：route.ts（存储键与取值枚举）、core/constants.ts（默认值）、repository/remote/studioPreferenceHttp.ts
 * 被依赖：index.vue、components/Toolbar.vue、core/snap.ts（读吸附开关）
 * 约束：
 *   1. 双写：偏好变更立即落 localStorage（本机即时可用 + 离线兜底），
 *      同时防抖 500ms 合并写后台（跨设备同步，文档 35 §2.2/§4.2.1）。
 *      启动时先读后台偏好并合并覆盖本地，后台不可用则静默沿用 localStorage。
 *      后台不可达只影响跨设备同步，不影响本机 —— 下次变更按最新值自动重试。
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
import { studioPreferenceHttp } from '../repository/remote/studioPreferenceHttp';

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

/**
 * 偏好同步冲突（文档 35 §8.1）：本机存在未同步变更、后台又是不同值时置起，
 * 由 UI 提示用户保留哪一份。字段为后台侧的权威值；null 表示该项无冲突。
 * 20260930-chenweihua
 */
export interface PreferenceConflict {
  /** 后台主题值 */
  theme: ThemeMode | null;
  /** 后台编辑器偏好值 */
  prefs: StudioPrefs | null;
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
 * 逐字段校验偏好对象。
 *
 * 不整体信任来源：旧版本可能没有新增字段，手工编辑也可能只改坏一个键，
 * 整体回退会让用户丢失全部偏好，逐字段回退只丢坏掉的那一项。
 * 供 localStorage 读取与后台偏好合并共用（后台字段经同样的校验才采纳）。
 * 按网格 / 标尺 / 面板分三段校验，每段只管自己的字段，避免单函数过大。
 * 20260930-chenweihua
 */
function sanitizePrefs(source: Partial<Record<keyof StudioPrefs, unknown>>): StudioPrefs {
  return {
    ...sanitizeGridPrefs(source),
    ...sanitizeRulerPrefs(source),
    ...sanitizePanelPrefs(source),
    qualityRules: normalizeQualitySettings(source.qualityRules)
  };
}

/** 网格与吸附字段：布尔开关直接校验类型；网格间距要求正数（0/负数会让吸附除零） */
function sanitizeGridPrefs(
  source: Partial<Record<keyof StudioPrefs, unknown>>
): Pick<
  StudioPrefs,
  'showGrid' | 'workspaceGridVisible' | 'gridSize' | 'snapToGuide' | 'snapToGrid' | 'snapToLayoutGrid'
> {
  return {
    showGrid: typeof source.showGrid === 'boolean' ? source.showGrid : DEFAULT_PREFS.showGrid,
    workspaceGridVisible:
      typeof source.workspaceGridVisible === 'boolean'
        ? source.workspaceGridVisible
        : DEFAULT_PREFS.workspaceGridVisible,
    gridSize: typeof source.gridSize === 'number' && source.gridSize > 0 ? source.gridSize : DEFAULT_PREFS.gridSize,
    snapToGuide: typeof source.snapToGuide === 'boolean' ? source.snapToGuide : DEFAULT_PREFS.snapToGuide,
    snapToGrid: typeof source.snapToGrid === 'boolean' ? source.snapToGrid : DEFAULT_PREFS.snapToGrid,
    snapToLayoutGrid:
      typeof source.snapToLayoutGrid === 'boolean' ? source.snapToLayoutGrid : DEFAULT_PREFS.snapToLayoutGrid
  };
}

/** 标尺与可见性字段：单位按枚举校验；标尺厚度限制在可用的 12-40px 范围 */
function sanitizeRulerPrefs(
  source: Partial<Record<keyof StudioPrefs, unknown>>
): Pick<
  StudioPrefs,
  'rulerVisible' | 'rulerThickness' | 'unit' | 'guidesVisible' | 'layoutGridsVisible' | 'safeAreaGuidesVisible'
> {
  const unitRaw = source.unit;
  return {
    rulerVisible: typeof source.rulerVisible === 'boolean' ? source.rulerVisible : DEFAULT_PREFS.rulerVisible,
    rulerThickness:
      typeof source.rulerThickness === 'number' && source.rulerThickness >= 12 && source.rulerThickness <= 40
        ? source.rulerThickness
        : DEFAULT_PREFS.rulerThickness,
    unit:
      typeof unitRaw === 'string' && STUDIO_UNITS.includes(unitRaw as StudioUnit)
        ? (unitRaw as StudioUnit)
        : DEFAULT_PREFS.unit,
    guidesVisible: typeof source.guidesVisible === 'boolean' ? source.guidesVisible : DEFAULT_PREFS.guidesVisible,
    layoutGridsVisible:
      typeof source.layoutGridsVisible === 'boolean' ? source.layoutGridsVisible : DEFAULT_PREFS.layoutGridsVisible,
    safeAreaGuidesVisible:
      typeof source.safeAreaGuidesVisible === 'boolean'
        ? source.safeAreaGuidesVisible
        : DEFAULT_PREFS.safeAreaGuidesVisible
  };
}

/** 面板字段：宽度走 readPanelWidth 的边界钳制；浮动停靠点用 readFloatPoint 修正非法坐标 */
function sanitizePanelPrefs(
  source: Partial<Record<keyof StudioPrefs, unknown>>
): Pick<
  StudioPrefs,
  | 'leftPanelWidth'
  | 'rightPanelWidth'
  | 'leftCollapsed'
  | 'rightCollapsed'
  | 'leftFloating'
  | 'rightFloating'
  | 'leftFloatX'
  | 'leftFloatY'
  | 'rightFloatX'
  | 'rightFloatY'
> {
  const leftFloat = readFloatPoint(source.leftFloatX, source.leftFloatY, {
    x: DEFAULT_PREFS.leftFloatX,
    y: DEFAULT_PREFS.leftFloatY
  });
  const rightFloat = readFloatPoint(source.rightFloatX, source.rightFloatY, {
    x: DEFAULT_PREFS.rightFloatX,
    y: DEFAULT_PREFS.rightFloatY
  });
  return {
    leftPanelWidth: readPanelWidth('left', source.leftPanelWidth),
    rightPanelWidth: readPanelWidth('right', source.rightPanelWidth),
    leftCollapsed: typeof source.leftCollapsed === 'boolean' ? source.leftCollapsed : DEFAULT_PREFS.leftCollapsed,
    rightCollapsed: typeof source.rightCollapsed === 'boolean' ? source.rightCollapsed : DEFAULT_PREFS.rightCollapsed,
    leftFloating: typeof source.leftFloating === 'boolean' ? source.leftFloating : DEFAULT_PREFS.leftFloating,
    rightFloating: typeof source.rightFloating === 'boolean' ? source.rightFloating : DEFAULT_PREFS.rightFloating,
    leftFloatX: leftFloat.x,
    leftFloatY: leftFloat.y,
    rightFloatX: rightFloat.x,
    rightFloatY: rightFloat.y
  };
}

/**
 * 读取偏好（localStorage 兜底源）
 *
 * 后台不可用或尚未返回时走这里；内容损坏同样逐字段回落到默认值。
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

  return sanitizePrefs(parsed as Partial<Record<keyof StudioPrefs, unknown>>);
}

/** 后台偏好键：主题（与后端 studio_user_preference.preference_key 对应，文档 35 §3.1.1） */
const PREF_KEY_THEME = 'theme';
/** 偏好写后台的防抖时长（毫秒；文档 35 §6.1：500ms 合并多次变更为一次请求） */
const PREF_SYNC_DEBOUNCE_MS = 500;

/** 防抖窗口内叠加待写后台的偏好（键即 StudioPrefs 字段名 / theme；值为原始类型） */
let pendingRemote: Record<string, unknown> | null = null;
let remoteTimer: ReturnType<typeof setTimeout> | null = null;
/** 正在应用后台返回值；此阶段 watch 不再回写后台（远程值本来就是后台发的，避免无意义回写） */
let applyingRemote = false;
/**
 * 偏好同步状态机（文档 35 §8.1 的脏标记）：
 * lastLocalChangeAt（本地最后一次变更）晚于 lastRemoteOkAt（后台最后一次成功确认），
 * 即存在还没进后台的本地偏好。
 */
let lastLocalChangeAt = 0;
let lastRemoteOkAt = 0;

/** 是否存在未同步到后台的本地偏好变更（退出本地草稿、冲突检测共用的判据） */
export function hasPendingPreferenceSync(): boolean {
  return lastLocalChangeAt > lastRemoteOkAt;
}

/** 仅测试用：重置同步状态机，避免用例间串味 */
export function resetPreferenceSyncForTest(): void {
  lastLocalChangeAt = 0;
  lastRemoteOkAt = 0;
}

/**
 * 防抖合并写后台（文档 35 §4.2.1 步骤 3）。
 *
 * 500ms 内多次变更叠加成一次批量请求；后台不可达时静默 ——
 * localStorage 已即时写入，本机行为不受影响，下次变更会带上最新值重试。
 */
function scheduleBackendSave(next: Record<string, unknown>): void {
  pendingRemote = pendingRemote ? { ...pendingRemote, ...next } : { ...next };
  if (remoteTimer) return;
  remoteTimer = setTimeout(() => {
    remoteTimer = null;
    const payload = pendingRemote;
    pendingRemote = null;
    if (!payload) return;
    studioPreferenceHttp
      .batchSaveUserPreferences(payload)
      .then(() => {
        // 后台确认写入成功：此后没有新变更就不算未同步
        lastRemoteOkAt = Date.now();
      })
      .catch(() => {
        // 后台不可达：静默降级，等待下一次偏好变更重试
      });
  }, PREF_SYNC_DEBOUNCE_MS);
}

/**
 * 把后台偏好键解析成偏好对象（文档 35 §2.2 的键表口径：theme 单键 + StudioPrefs 字段逐键）。
 *
 * 只认已知字段并按 sanitizePrefs 逐字段校验；字段校验不过时回落到默认值。
 */
function decodeRemotePrefs(remote: Record<string, unknown>, current: StudioPrefs): StudioPrefs | null {
  const source: Partial<Record<keyof StudioPrefs, unknown>> = {};
  let hit = false;
  for (const [key, value] of Object.entries(remote)) {
    if (key in DEFAULT_PREFS) {
      source[key as keyof StudioPrefs] = value;
      hit = true;
    }
  }
  // 远程一个编辑器偏好字段都没有（纯主题或空数据），不要动本地 prefs
  if (!hit) return null;
  // 增量合并：本地保留远程没有的字段（这台机器的近期改动），远程字段覆盖为权威值
  return sanitizePrefs({ ...current, ...source });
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

  /** 偏好同步冲突（文档 35 §8.1）；null 表示无冲突 */
  const preferenceConflict = ref<PreferenceConflict | null>(null);

  /**
   * 立即把当前主题与偏好整体写后台（文档 35 §4.2 退出本地草稿的偏好补推、
   * §8.1「保留本机」的上传动作共用）。
   *
   * 绕过防抖：先清掉未发出的合并载荷，避免旧值在 flush 之后补刀；
   * 成功记下确认时刻并返回 true；后台不可达返回 false（不抛，由调用方决定提示）。
   * 20260930-chenweihua
   */
  async function flushPreferencesToBackend(): Promise<boolean> {
    if (remoteTimer) {
      clearTimeout(remoteTimer);
      remoteTimer = null;
    }
    pendingRemote = null;
    try {
      await studioPreferenceHttp.batchSaveUserPreferences({ [PREF_KEY_THEME]: theme.value, ...prefs.value });
      lastRemoteOkAt = Date.now();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 解决偏好冲突（文档 35 §8.1）：
   * 'local' 保留本机值并立即整体上推（强迫后台跟随本机）；
   * 'remote' 采纳后台值（applyingRemote 抑制回写 —— 值本来就来自后台）。
   * 20260930-chenweihua
   */
  function resolvePreferenceConflict(choice: 'local' | 'remote'): void {
    const conflict = preferenceConflict.value;
    if (!conflict) return;
    preferenceConflict.value = null;
    if (choice === 'remote') {
      applyingRemote = true;
      try {
        if (conflict.theme) theme.value = conflict.theme;
        if (conflict.prefs) prefs.value = conflict.prefs;
      } finally {
        applyingRemote = false;
      }
      lastRemoteOkAt = Date.now();
    } else {
      // 记成「刚变更过」再上推：flush 即使失败，下次同步/退出草稿也会补推
      lastLocalChangeAt = Date.now();
      void flushPreferencesToBackend();
    }
  }

  /**
   * 从后台拉取偏好并应用（文档 35 §4.2.1 步骤 1-2）。
   *
   * 远程字段为权威（跨设备以最后一次保存为准），本地保留远程没有的字段；
   * watch 会把合并结果落到 localStorage，作为离线兜底。
   * 后台不可用或返回慢时静默 —— 首帧按 localStorage 渲染，不阻塞编辑器启动。
   * 应用阶段不回写后台（applyingRemote 抑制），值本来就是后台发的。
   *
   * 唯一例外是冲突（§8.1）：本机有未同步变更（离线期间改过）且后台是不同的值，
   * 此时不自动覆盖、不销毁本地变更，置起 preferenceConflict 交用户选择。
   * 20260930-chenweihua
   */
  async function syncPreferences(): Promise<void> {
    let remote: Record<string, unknown>;
    try {
      remote = await studioPreferenceHttp.listUserPreferences();
    } catch {
      return;
    }
    const remoteTheme = remote[PREF_KEY_THEME];
    const remoteThemeValid = typeof remoteTheme === 'string' && THEME_MODES.includes(remoteTheme as ThemeMode);
    const nextPrefs = decodeRemotePrefs(remote, prefs.value);
    const themeDiffers = remoteThemeValid && remoteTheme !== theme.value;
    const prefsDiffer = nextPrefs !== null && JSON.stringify(nextPrefs) !== JSON.stringify(prefs.value);
    if (!themeDiffers && !prefsDiffer) {
      lastRemoteOkAt = Date.now();
      return;
    }
    // 冲突检测必须赶在确认时刻更新之前：lastRemoteOkAt 一更新，脏标记就清零了
    if (hasPendingPreferenceSync()) {
      preferenceConflict.value = {
        theme: themeDiffers ? (remoteTheme as ThemeMode) : null,
        prefs: prefsDiffer ? nextPrefs : null
      };
      lastRemoteOkAt = Date.now();
      return;
    }
    applyingRemote = true;
    try {
      if (remoteThemeValid) theme.value = remoteTheme as ThemeMode;
      if (nextPrefs) prefs.value = nextPrefs;
    } finally {
      applyingRemote = false;
    }
    lastRemoteOkAt = Date.now();
  }

  watch(theme, mode => {
    writeStorage(LS_THEME, mode);
    if (!applyingRemote) {
      lastLocalChangeAt = Date.now();
      scheduleBackendSave({ [PREF_KEY_THEME]: mode });
    }
  });
  watch(
    prefs,
    value => {
      writeStorage(LS_PREFS, JSON.stringify(value));
      if (!applyingRemote) {
        lastLocalChangeAt = Date.now();
        scheduleBackendSave({ ...value });
      }
    },
    { deep: true }
  );
  watch(recentColors, value => writeStorage(LS_RECENT_COLORS, JSON.stringify(value)));
  watch(recentCommands, value => writeStorage(LS_RECENT_COMMANDS, JSON.stringify(value)));

  // 启动即拉取后台偏好，失败自动降级 localStorage；函数内部已吞掉一切异常，不会拒绝
  syncPreferences();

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
    pushRecentCommand,
    syncPreferences,
    preferenceConflict,
    flushPreferencesToBackend,
    resolvePreferenceConflict
  };
});
