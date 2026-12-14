/**
 * 本机偏好：主题、网格与吸附开关
 *
 * 20260916-chenweihua（20261001 重构读写策略）
 * 依赖：route.ts（存储键与取值枚举）、core/constants.ts（默认值）、repository/remote/studioPreferenceHttp.ts
 * 被依赖：index.vue、components/Toolbar.vue、core/snap.ts（读吸附开关）
 * 约束：
 *   1. 后台优先（文档 35 §7 新策略）：后台已确认可用时，偏好读写全部走后台，
 *      不再读写 localStorage（后台是唯一权威数据源）。theme / StudioPrefs /
 *      最近使用颜色 / 最近使用命令同规则（20261001 起 recent 两键接入后台主存，
 *      见 PREF_KEY_RECENT_* 与 applyRemoteRecentList）。
 *      localStorage 仅充当「本地草稿」：后台尚未确认过（首帧渲染前 / 离线）时，
 *      变更先落草稿并尝试写后台；后台恢复后草稿随同步流程自动上推并清除，
 *      此后切换为纯后台数据源。后台不可达只影响跨设备同步，不影响本机渲染。
 *   2. 读写必须容忍两种异常：localStorage 不可用（隐私模式 / 禁用存储）与内容损坏
 *      （手工改过、旧版本残留）。任何一处异常都只回落到默认值，
 *      绝不让「读不到偏好」升级成「编辑器打不开」。
 *   3. 宿主深色状态的订阅不在这里 —— 媒体查询/主题监听属于组件生命周期，
 *      放在 store 里就没有卸载时机。store 只提供 setSystemDark，由外壳
 *      （composables/useHostTheme.ts）驱动。
 */

import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { defineStore } from 'pinia';
import { getToken } from '@/store/modules/auth/shared';
import type { LeftPanelTab, ResolvedTheme, ThemeMode } from '../route';
import { LEFT_PANEL_TABS, LS_PREFS, LS_RECENT_COLORS, LS_RECENT_COMMANDS, LS_THEME } from '../route';
import { COLOR_FORMATS, type ColorFormatId } from '../core/colorFormat';
import { GRID_DEFAULT_SIZE, PANEL_WIDTH_DEFAULT } from '../core/constants';
import { defaultLeftFloat, readFloatPoint, readPanelWidth } from '../core/panelLayout';
import { RECENT_COLOR_LIMIT, parseColor } from '../core/paint';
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
  /**
   * 辅助网格线自定义色。空串表示未设置，画布用主题令牌 --st-grid 的默认色；
   * 非空则原样作为网格线色（可带 alpha，如 #rrggbbaa）。
   * 刻意不写死一个默认色值：默认色随浅/深主题不同，落到这里就失去了跟随主题的能力。20261002-chenweihua
   */
  gridColor: string;
  /** 是否吸附参考线 */
  snapToGuide: boolean;
  /** 是否吸附网格。与参考线互斥且网格优先（core/snap.ts 的 `if (gridEnabled) … else if (guideEnabled)`） */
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
  /**
   * 左栏当前页签（结构 / 素材 / 资产 / …）。
   * 20261006-chenweihua：此前是纯会话态（ui store 的 leftTab，连 localStorage 都没有），
   * 刷新即回到默认「结构」；现随偏好后台化，跨会话与跨设备都能恢复。
   */
  leftTab: LeftPanelTab;
  /**
   * 取色器颜色显示格式（hex / rgb / hsl / hsb）。
   * 20261006-chenweihua：此前会话内本地不落盘（ColorPicker 的 format ref），现随偏好后台化。
   */
  colorFormat: ColorFormatId;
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

/**
 * 默认偏好：标尺开、参考线可见、吸附参考线开、吸附网格关（20261030 起）；面板贴边停靠。
 *
 * 20261030-chenweihua（用户要求）：把 20261013 的「吸附网格默认开」改回默认关，
 * 初次进入编辑器生效的是参考线吸附（对齐元素边缘/间距，比像素网格更贴合设计动作）。
 *
 * 「吸附参考线」与「吸附网格」互斥且网格优先（core/snap.ts 是 `if (gridEnabled) … else if (guideEnabled)`），
 * 所以这里必须是 guide=true / grid=false 这一组：两者同真是「按钮显示与生效不一致」的旧形态，
 * 两者同假则等于默认不吸附。grid 关时 guide 保持 true 也让用户「手动开一次网格再关掉」后
 * 参考线吸附还能回来（toggleSnapToGrid 的非对称回写）。
 */
export const DEFAULT_PREFS: StudioPrefs = {
  showGrid: false,
  workspaceGridVisible: false,
  gridSize: GRID_DEFAULT_SIZE,
  gridColor: '',
  snapToGuide: true,
  // 语义边界（勿误读为「强制关」）：这只是首次进入 / 后台尚无该字段时的初始值。
  // 用户手动打开网格吸附后会写回后台用户级偏好，跨页面、跨项目、跨设备持续生效，
  // 不会被这里改回去 —— 否则用户「开一次」后每次开编辑器都被强按回去。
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
  qualityRules: DEFAULT_QUALITY_SETTINGS,
  // 默认停在结构导航：画布列表是文档骨架入口（文档 17）；素材仍一键可达
  leftTab: 'structure',
  colorFormat: 'hex'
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

/** 删除一个 localStorage 键；仅用于清除草稿，失败静默（草稿是冗余副本，清不掉不影响本轮） */
function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // 隐私模式等场景 removeItem 可能抛异常，草稿清不掉时下次启动按 pending 处理即可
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
    ...sanitizeUiPrefs(source),
    qualityRules: normalizeQualitySettings(source.qualityRules)
  };
}

/**
 * 校验辅助网格线自定义色。
 *
 * 空串是合法值，语义为「未设置，跟随主题默认」。非空则必须是 Canvas 认得的颜色：
 * 非法串直接塞进 strokeStyle 会被静默忽略，网格线会落回上一次的画笔颜色 ——
 * 那种「颜色不对」很难从界面反查，宁可从源头回落成未设置。20261002-chenweihua
 */
function sanitizeGridColor(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_PREFS.gridColor;
  if (value === '') return '';
  return parseColor(value) ? value : DEFAULT_PREFS.gridColor;
}

/** 网格与吸附字段：布尔开关直接校验类型；网格间距要求正数（0/负数会让吸附除零） */
function sanitizeGridPrefs(
  source: Partial<Record<keyof StudioPrefs, unknown>>
): Pick<
  StudioPrefs,
  'showGrid' | 'workspaceGridVisible' | 'gridSize' | 'gridColor' | 'snapToGuide' | 'snapToGrid' | 'snapToLayoutGrid'
> {
  return {
    showGrid: typeof source.showGrid === 'boolean' ? source.showGrid : DEFAULT_PREFS.showGrid,
    workspaceGridVisible:
      typeof source.workspaceGridVisible === 'boolean'
        ? source.workspaceGridVisible
        : DEFAULT_PREFS.workspaceGridVisible,
    gridSize: typeof source.gridSize === 'number' && source.gridSize > 0 ? source.gridSize : DEFAULT_PREFS.gridSize,
    gridColor: sanitizeGridColor(source.gridColor),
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
 * 界面态字段：左栏页签与取色器显示格式。
 *
 * 二者都按枚举校验（未知值回落默认），不做宽松透传 —— 脏值会让左栏渲染空白页签、
 * 或让取色器按不认识的格式渲染文本。20261006-chenweihua
 */
function sanitizeUiPrefs(
  source: Partial<Record<keyof StudioPrefs, unknown>>
): Pick<StudioPrefs, 'leftTab' | 'colorFormat'> {
  const tabRaw = source.leftTab;
  const formatRaw = source.colorFormat;
  return {
    leftTab:
      typeof tabRaw === 'string' && (LEFT_PANEL_TABS as readonly string[]).includes(tabRaw)
        ? (tabRaw as LeftPanelTab)
        : DEFAULT_PREFS.leftTab,
    colorFormat: COLOR_FORMATS.some(item => item.id === formatRaw)
      ? (formatRaw as ColorFormatId)
      : DEFAULT_PREFS.colorFormat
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
/** 后台偏好键：最近使用颜色/命令（20261001 起随主题、prefs 一并后台主存，文档 35 §7.4 新增键） */
const PREF_KEY_RECENT_COLORS = 'recentColors';
const PREF_KEY_RECENT_COMMANDS = 'recentCommands';
/**
 * 后台偏好键：「吸附默认值」迁移台账（20261030 新增，见 migrateSnapGridDefault）。
 *
 * 刻意不是 StudioPrefs 字段：decodeRemotePrefs 的 `key in DEFAULT_PREFS` 过滤让它对
 * 偏好对象天然不可见，纯粹当台账用；后端 studio_user_preference 是 键 -> JSON 文本
 * 的通用表（只校验键长不校验键名），加一个键不需要动后端。
 */
const PREF_KEY_SNAP_MIGRATED = 'snapGridDefaultV2';
/** 偏好写后台的防抖时长（毫秒；文档 35 §6.1：500ms 合并多次变更为一次请求） */
const PREF_SYNC_DEBOUNCE_MS = 500;

/** 防抖窗口内叠加待写后台的偏好（键即 StudioPrefs 字段名 / theme；值为原始类型） */
let pendingRemote: Record<string, unknown> | null = null;
let remoteTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * 最近一次「应用后台值」写入的值的快照（theme 单值 / prefs 整包 JSON）。
 *
 * 应用后台值的 watch 回显在 nextTick（pre-flush）才执行，同步 flag 撑不到那时——
 * 靠 flag 复位判定回显，会把回显误记成本地变更、引发虚假的「待同步」。
 * 用值级匹配识别：恰好等于刚应用的后台值即回显，跳过（不回写、不计本地变更）；
 * 不匹配说明回显后又产生了真实变更，走正常同步路径，快照随之作废。20261001-chenweihua
 */
let lastAppliedTheme: ThemeMode | null = null;
let lastAppliedPrefsJson: string | null = null;
/**
 * 最近使用列表同一套回显抑制快照（值级匹配，语义见 lastAppliedPrefsJson）。
 * 用对象而非裸变量承载：applyRemoteRecentList 通过引用更新、watch 读同一引用，
 * 裸变量会被新对象隔断，回显抑制失效（100% 无 bug 的细节）。
 */
const lastAppliedRecentColors = { json: null as string | null };
const lastAppliedRecentCommands = { json: null as string | null };
/**
 * 偏好同步状态机（文档 35 §8.1 的脏标记）。
 *
 * 用单调递增序号而非时间戳比较：localStorage/内存写入与后台确认可能落在同一毫秒，
 * Date.now() 会误判「变更已确认」而静默丢弃未同步状态（100% 无 bug 的细节）。
 * localSeq 每发生一次本地变更自增；ackedSeq 记录后台已确认到第几笔变更——
 * ackedSeq 落后即存在还没进后台的本地偏好。跨会话的未同步记忆不靠序号（模块重启归零），
 * 由 syncPreferences 内的草稿存在性（localStorage 有值）显式识别。20261001-chenweihua
 */
let localSeq = 0;
let ackedSeq = 0;
/**
 * 本会话内是否已与后台成功对过账（list 成功 / save 成功任一即置 true）。
 * 与 ackedSeq 分开记：首轮同步时本地变更数为 0，ackedSeq 仍为 0，
 * 若用 ackedSeq>0 判断后台可用，会把「已确认但无变更」误判成「从未确认」，
 * 导致后台通时仍落 localStorage 草稿。20261001-chenweihua
 */
let remoteConfirmed = false;

/** 标记一次本地变更（用户改了主题/偏好），序号自增 */
function markLocalChange(): void {
  localSeq += 1;
}

/** 标记后台已确认当前全部本地变更（批量写成功 / 整体 flush / sync 采纳后台值） */
function markRemoteAck(): void {
  remoteConfirmed = true;
  ackedSeq = localSeq;
}

/** 是否存在未同步到后台的本地偏好变更（退出本地草稿、冲突检测共用的判据） */
export function hasPendingPreferenceSync(): boolean {
  return localSeq > ackedSeq;
}

/**
 * 后台是否已确认可用（本会话内至少成功读/写过一次后台）。
 *
 * 它是「草稿模式」与「后台优先模式」的分界：后台未确认前（首帧渲染/离线），
 * 一切变更只落 localStorage 草稿；确认成功后切换到纯后台数据源，
 * localStorage 只做 pagehide/写失败时的防丢兜底，不再作为读写路径。
 * 20261001-chenweihua
 */
function backendAlive(): boolean {
  return remoteConfirmed;
}

/**
 * 载荷键是否属于「编辑器偏好整包」域（即会落进 / 清掉 LS_PREFS 的那些键）。
 *
 * theme 与两个 recent 桶各有独立的草稿键，迁移台账则根本不是 StudioPrefs 字段：
 * 三者都不能并入 LS_PREFS —— 那里是 prefs 整包的对账域，混入非字段键会让
 * 「后台已覆盖哪些 prefs 键」的判定多出一种来源，整包补推/清草稿的语义不再清晰。
 * 草稿本身要能与 prefs 整包一一对应，落盘前由 readPrefs + sanitizePrefs 过滤，
 * 台账键即使误入也会在下次读回时被丢掉，那时 LS_PREFS 就与整包不对应了。
 * 20261030-chenweihua（persistDraft 与 clearDraftKeysFor 共用，避免两处键集走偏）
 */
function isPrefsPayloadKey(key: string): boolean {
  return (
    key !== PREF_KEY_THEME &&
    key !== PREF_KEY_RECENT_COLORS &&
    key !== PREF_KEY_RECENT_COMMANDS &&
    key !== PREF_KEY_SNAP_MIGRATED
  );
}

/**
 * 把一份待发载荷落成 localStorage 草稿（离线 / 后台写失败时的防丢兜底）。
 *
 * theme 键写 LS_THEME，最近使用两键写各自的 LS_RECENT_* 草稿桶，
 * 其余字段按「覆盖对应键」合并进 LS_PREFS —— recent 不进 LS_PREFS：
 * 那里是 StudioPrefs 整包的对账域，混入会让 prefs 冲突/补推判定失真。
 * 草稿不是数据源 —— 后台恢复后 sync 会拿它与后台对账，一致则清除、不一致则收敛合并。
 * 20261001-chenweihua
 */
function persistDraft(payload: Record<string, unknown>): void {
  const themeVal = payload[PREF_KEY_THEME];
  if (themeVal !== undefined) writeStorage(LS_THEME, String(themeVal));
  const recentColorsVal = payload[PREF_KEY_RECENT_COLORS];
  if (recentColorsVal !== undefined) writeStorage(LS_RECENT_COLORS, JSON.stringify(recentColorsVal));
  const recentCommandsVal = payload[PREF_KEY_RECENT_COMMANDS];
  if (recentCommandsVal !== undefined) writeStorage(LS_RECENT_COMMANDS, JSON.stringify(recentCommandsVal));
  const prefsPart: Record<string, unknown> = {};
  let hit = false;
  for (const [key, value] of Object.entries(payload)) {
    if (isPrefsPayloadKey(key)) {
      prefsPart[key] = value;
      hit = true;
    }
  }
  if (hit) writeStorage(LS_PREFS, JSON.stringify({ ...readPrefs(), ...prefsPart }));
}

/** 清除偏好草稿（后台已确认最新，草稿是冗余副本；下次启动不应再把它当未同步变更） */
function clearDraft(): void {
  removeStorage(LS_THEME);
  removeStorage(LS_PREFS);
  removeStorage(LS_RECENT_COLORS);
  removeStorage(LS_RECENT_COMMANDS);
}

/**
 * 按载荷内容精确清除草稿键：各自命中的键清各自的草稿桶
 * （theme→LS_THEME、recent 两键→LS_RECENT_*、其余任意键即 prefs 整包已同步，清 LS_PREFS）。
 * 不清掉「本次未同步」的另一半草稿 —— 它会在下次启动对账时继续走合并/补推流程。
 */
function clearDraftKeysFor(payload: Record<string, unknown>): void {
  if (payload[PREF_KEY_THEME] !== undefined) removeStorage(LS_THEME);
  if (payload[PREF_KEY_RECENT_COLORS] !== undefined) removeStorage(LS_RECENT_COLORS);
  if (payload[PREF_KEY_RECENT_COMMANDS] !== undefined) removeStorage(LS_RECENT_COMMANDS);
  if (Object.keys(payload).some(isPrefsPayloadKey)) removeStorage(LS_PREFS);
}

let pageHideBound = false;

/**
 * 页面卸载兜底：把防抖窗口内尚未发出的待发载荷落草稿并 keepalive 补发后台。
 *
 * 后台通时不落草稿，一旦在 500ms 防抖窗口内关页面且 keepalive 发送失败，
 * 未确认的载荷就会丢失（内存随页面销毁）。故卸载瞬间先落草稿双保险：
 * 下次启动 sync 会拿草稿与后台对账 —— 后台已收到则无差异自动清除，没收到的草稿补推。
 * 模块级 flag 防止多实例重复绑定（store 是单例，但测试里 createPinia 会反复运行 setup）。
 * 20261001-chenweihua
 */
function bindPageHideFlush(): void {
  if (pageHideBound) return;
  pageHideBound = true;
  window.addEventListener('pagehide', () => {
    if (remoteTimer) {
      clearTimeout(remoteTimer);
      remoteTimer = null;
    }
    const payload = pendingRemote;
    pendingRemote = null;
    if (!payload) return;
    persistDraft(payload);
    studioPreferenceHttp.flushUserPreferencesOnUnload(payload);
  });
}

/** 仅测试用：重置同步状态机，避免用例间串味 */
export function resetPreferenceSyncForTest(): void {
  localSeq = 0;
  ackedSeq = 0;
  remoteConfirmed = false;
}

/**
 * 20261214：偏好只读模式（只读预览深链用）。
 *
 * 预览页只需要「读」偏好（主题/深浅色），但 store 一创建就会跑 syncPreferences：
 * 一次性迁移（migrateSnapGridDefault）、最近使用列表的并集回写等都会顺手 POST
 * /studio/preference/user。实测预览页每次打开都白打一条写请求 —— 预览是只读视图，
 * 不该改用户的编辑器偏好（编辑器那边随后打开时会把这些值当权威读回去）。
 *
 * 开关由预览页在创建 store 之前打开、卸载时关闭；编辑器/列表页行为完全不变。
 */
let readonlyMode = false;

export function setPreferencesReadonly(readonly: boolean): void {
  readonlyMode = readonly;
}

export function isPreferencesReadonly(): boolean {
  return readonlyMode;
}

/**
 * 防抖合并写后台（文档 35 §4.2.1 步骤 3）。
 *
 * 500ms 内多次变更叠加成一次批量请求。后台不可达时把载荷落成 localStorage 草稿
 * （本机值不能丢，后台恢复后 sync 会拿草稿与后台对账）——注意：网络中断 ≠ 本机丢失。
 * 下次变更会带上最新值重试。
 */
function scheduleBackendSave(next: Record<string, unknown>): void {
  // 20261214：只读模式下不上推（预览页不该写用户偏好）
  if (readonlyMode) return;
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
        // 后台确认写入成功：此后没有新变更就不算未同步；payload 对应键的草稿转正为后台值，清除冗余
        markRemoteAck();
        clearDraftKeysFor(payload);
      })
      .catch(() => {
        // 后台不可达：载荷落草稿兜底（不丢本机值），等待下次变更/重启同步补推
        persistDraft(payload);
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

/**
 * 一次性迁移：把后台已存的「吸附网格默认开」旧默认值回落成参考线吸附（20261030-chenweihua，用户要求）。
 *
 * 为什么只改 DEFAULT_PREFS 不够（这是本次最容易踩空的一处）：
 * prefs 的 watch 用 `scheduleBackendSave({ ...value })` 整包上推（见 store 内 watch），
 * 而后台按 StudioPrefs 字段逐键主存。20261013 起 snapToGrid 的默认值是 true，
 * 于是任何一次偏好改动都会把 snapToGrid=true 当作「用户显式选择」写进后台；
 * 此后 decodeRemotePrefs 的增量合并（后台字段覆盖本地）永远把它读回来，
 * 新默认值对这些账号完全不可见 —— 实测表现就是「改了没生效」。
 *
 * 做法：赶在 decodeRemotePrefs 之前就地改写后台原样，让正常的采纳流程把新默认落进本机
 * （本机值恰好已是新默认时不产生任何变更，也不触发多余回写）；同时把纠正后的两个字段与台账键
 * 写回后台 —— 只写台账不写值的话，后台仍是 true，下次启动照原样读回，迁移等于没做。
 *
 * 只迁一次：后台已有台账键即直接返回。用户此后手动打开网格吸附会整包上推 snapToGrid=true，
 * 若没有这条判断，下次同步会被再次按回 false —— 那就是「开一次网格后每次进编辑器都被强按回去」，
 * 比默认关更恼人。台账键不是 StudioPrefs 字段，decodeRemotePrefs 的 `key in DEFAULT_PREFS`
 * 过滤让它对本机偏好对象天然不可见。
 * 台账键即使「后台一个吸附字段都没有」（新账号）也要照样落：台账的语义是
 * 「本次迁移只做一次」，若不落，用户此刻手动打开网格推上 snapToGrid=true，
 * 下次同步就又被当成旧默认清掉 —— 首次显式选择反被误伤。
 *
 * 已知边界（可接受，不影响正确性）：本机有草稿而后台一个 prefs 字段都没有时，
 * sync 会走「整体上推草稿」分支，而 flushPreferencesToBackend 会清掉尚未发出的防抖载荷，
 * 本次台账写入被丢弃 → 下次启动再迁一次（后台此时已有草稿推上去的 snapToGrid=true，
 * 走的是普通采纳分支，台账正常写入并收敛）。
 */
function migrateSnapGridDefault(remote: Record<string, unknown>): void {
  if (remote[PREF_KEY_SNAP_MIGRATED] === true) return;
  // 只改写后台确实存过的键：键都不存在时无需纠正本机值（读回即用新默认），别把它凭空塞进对账域
  if (typeof remote.snapToGrid === 'boolean') remote.snapToGrid = DEFAULT_PREFS.snapToGrid;
  if (typeof remote.snapToGuide === 'boolean') remote.snapToGuide = DEFAULT_PREFS.snapToGuide;
  scheduleBackendSave({
    [PREF_KEY_SNAP_MIGRATED]: true,
    snapToGrid: DEFAULT_PREFS.snapToGrid,
    snapToGuide: DEFAULT_PREFS.snapToGuide
  });
}

/**
 * 解析后台返回的最近使用列表：只留非空字符串并去重。
 * 与 readRecentColors 同一容错口径：后台数据被手工改坏时宁可从空开始，
 * 也不让无法渲染的项混进色板/命令面板。不在此限长，长度由合并处按各自上限截断。
 */
function parseRecentList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

/**
 * 把后台返回的「最近使用」列表应用到本机（文档 35 §7.4 新增对账键）。
 *
 * recent 是低风险使用记录，不与 theme/prefs 共用冲突框：后台为主存，
 * 两端并集（本机序为基线 + 后台特有项追加尾部，超限保留「本机刚用过」语义）
 * 为收敛态并即时回写后台 —— 跨设备各自攒的色板/命令都不丢，且收敛后再次
 * 同步前后一致，不会反复追加。应用后台值触发的 watch 回显由传入的
 * lastApplied{json} 值级匹配抑制（语义同 lastAppliedPrefsJson）。
 * 后台尚未初始化（remoteValue 为空）时视同空列表，本机草稿靠合并回写整体转正。
 * 20261001-chenweihua
 */
interface ApplyRemoteRecentListOptions {
  remoteValue: unknown;
  target: Ref<string[]>;
  prefKey: string;
  lsKey: string;
  limit: number;
  lastApplied: { json: string | null };
}
function applyRemoteRecentList(options: ApplyRemoteRecentListOptions): void {
  const { remoteValue, target, prefKey, lsKey, limit, lastApplied } = options;
  const remote = parseRecentList(remoteValue);
  const local = target.value;
  const localJson = JSON.stringify(local);
  if (JSON.stringify(remote) === localJson) {
    // 后台与本机已一致（含都为空）：草稿若存在即为冗余，清除
    removeStorage(lsKey);
    return;
  }
  // 并集收敛：本机序为基线，后台特有项追加尾部
  const merged = [...local, ...remote.filter(item => !local.includes(item))].slice(0, limit);
  const mergedJson = JSON.stringify(merged);
  if (mergedJson !== localJson) {
    lastApplied.json = mergedJson;
    target.value = merged;
  }
  // 合并结果回写后台：后台通时数据源只有后台，本机增量必须进主存才能跨设备可见
  scheduleBackendSave({ [prefKey]: merged });
}

export const usePrefsStore = defineStore('studio-prefs', () => {
  /** 主题偏好（auto 表示跟随系统） */
  const theme = ref<ThemeMode>(readThemeMode());
  /**
   * 宿主应用（OA 后台）当前是否深色，由外壳写入。
   *
   * 20261022-chenweihua：原先语义是「操作系统是否深色」，但只有编辑器页订阅了
   * matchMedia，列表页从未订阅 ⇒ 列表页的 auto 恒为亮色；
   * 且只听操作系统、不听 OA 应用内主题，用户把 OA 设成暗色时 Studio 仍是白底。
   * 现在统一由 composables/useHostTheme.ts 写入 themeStore.darkMode
   * （它已含「显式 light/dark」与「auto → 跟随操作系统」两条路径）。
   */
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
   *
   * 20261022-chenweihua：auto 落到的 systemDark 现在是「宿主 OA 应用的深浅色」，
   * 不再是单纯的操作系统偏好（详见 useHostTheme.ts 的说明）。
   */
  const resolvedTheme = computed<ResolvedTheme>(() => {
    if (theme.value === 'light') return 'light';
    if (theme.value === 'dark') return 'dark';
    return systemDark.value ? 'dark' : 'light';
  });

  function setTheme(mode: ThemeMode) {
    theme.value = mode;
  }

  /**
   * 写入宿主应用当前的深浅色。
   *
   * 唯一调用方是 composables/useHostTheme.ts（列表页 / 编辑器页 / 预览页各自的 setup）。
   */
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

  /** 「保留本机并上传」正在进行：横幅据此显示上传中并禁用按钮，避免重复提交 */
  const preferenceConflictResolving = ref(false);

  /**
   * 立即把当前主题、编辑器偏好与最近使用列表整体写后台
   * （文档 35 §4.2 退出本地草稿的偏好补推、§8.1「保留本机」的上传动作共用）。
   *
   * 绕过防抖：先清掉未发出的合并载荷，避免旧值在 flush 之后补刀；
   * 成功记下确认时刻、清除草稿并返回 true；后台不可达返回 false（不抛，由调用方决定提示）。
   * 20260930-chenweihua（20261001 载荷并入 recent 两键）
   */
  async function flushPreferencesToBackend(): Promise<boolean> {
    // 20261214：只读模式（预览深链）下不写后台，直接当作「无需同步」
    if (readonlyMode) return true;
    if (remoteTimer) {
      clearTimeout(remoteTimer);
      remoteTimer = null;
    }
    pendingRemote = null;
    try {
      await studioPreferenceHttp.batchSaveUserPreferences({
        [PREF_KEY_THEME]: theme.value,
        ...prefs.value,
        [PREF_KEY_RECENT_COLORS]: recentColors.value,
        [PREF_KEY_RECENT_COMMANDS]: recentCommands.value
      });
      markRemoteAck();
      // 已整体上推成功：后台即权威，本地草稿成为冗余并清除，避免下次启动被误判为未同步变更
      clearDraft();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 解决偏好冲突（文档 35 §8.1）：
   * 'local' 保留本机值并立即整体上推（强迫后台跟随本机）；
   * 'remote' 采纳后台值（applyingRemote 抑制回写 —— 值本来就来自后台）。
   *
   * 20261008-chenweihua 修两个体感问题：
   *   1. 'local' 原先 `void flush(...)` 一把梭：不 await、不提示，后台写失败也无声无息，
   *      横幅消失得像成功了，刷新后草稿仍在 → 横幅又弹出来，用户以为「点了没用」。
   *      现在等上传落定：成功才清冲突并提示；失败保留横幅 + 报错，让用户能重试。
   *   2. 上传期间保留冲突态，并置 resolving 供横幅显示「上传中…」，
   *      否则横幅会先消失、过一会儿又冒出来（失败时），看起来像随机闪烁。
   */
  async function resolvePreferenceConflict(choice: 'local' | 'remote'): Promise<void> {
    const conflict = preferenceConflict.value;
    if (!conflict || preferenceConflictResolving.value) return;

    if (choice === 'remote') {
      if (conflict.theme) {
        lastAppliedTheme = conflict.theme;
        theme.value = conflict.theme;
      }
      if (conflict.prefs) {
        lastAppliedPrefsJson = JSON.stringify(conflict.prefs);
        prefs.value = conflict.prefs;
      }
      markRemoteAck();
      // 已明确采纳后台值：本机草稿弃用，清除后下次启动不会再当未同步变更
      clearDraft();
      preferenceConflict.value = null;
      return;
    }

    // 保留本机：等整体上推真正落定再收横幅（flush 成功内部会 clearDraft）
    preferenceConflictResolving.value = true;
    // 记成「刚变更过」再上推：flush 即使失败，下次同步/退出草稿也会补推
    markLocalChange();
    try {
      const ok = await flushPreferencesToBackend();
      if (ok) {
        preferenceConflict.value = null;
        window.$message?.success('已保留本机设置并同步到后台');
      } else {
        window.$message?.error('上传失败，本机设置仍保留；后台恢复后重试即可同步');
      }
    } finally {
      preferenceConflictResolving.value = false;
    }
  }

  /**
   * 从后台拉取偏好并应用（文档 35 §4.2.1 步骤 1-2）。
   *
   * 远程字段为权威（跨设备以最后一次保存为准），本地保留远程没有的字段
   * （decodeRemotePrefs 增量合并）；后台已确认可用后本地不再写 localStorage —— 数据源只有后台。
   * 后台不可用或返回慢时静默 —— 首帧按 localStorage 草稿渲染，不阻塞编辑器启动。
   * 应用阶段不回写后台（applyingRemote 抑制），值本来就是后台发的。
   *
   * 分三种情形：
   *  1) 后台返回的键与本地一致（含后台尚未初始化、返回空）→ 确认可用；已一致键的清草稿；
   *     若后台全空而本地留有草稿（老版本/纯离线首启迁移），把草稿整体上推，后台跟上本机。
   *  2) 本机有未同步变更（序号脏标记，或首次同步时本地留有草稿）且后台是不同的值 →
   *     不自动覆盖、不销毁本地变更，置起 preferenceConflict 交用户选择（§8.1）。
   *  3) 其余（后台有数据、本机无未同步变更）→ 采纳后台值（增量合并保留本机缺失的键）。
   * 20260930-chenweihua
   */
  async function syncPreferences(): Promise<void> {
    let remote: Record<string, unknown>;
    try {
      remote = await studioPreferenceHttp.listUserPreferences();
    } catch {
      // 20261009-chenweihua：后台不可达必须让用户知道，不能静默——静默会让人误以为
      // 「偏好已同步」，实际保存/加载全部落空。toast 提示一次即可，不阻塞页面使用。
      window.$message?.error('连接后台服务失败，无法同步编辑器偏好设置，请检查网络后重试');
      return;
    }
    // 吸附默认值的一次性迁移必须赶在 decodeRemotePrefs 之前：它改写的就是这份后台原样，
    // 之后本机走的是普通采纳流程（见函数注释）。后台不可达时上面的 catch 已提前 return，
    // 读不到台账就无法判断「是否已迁过」，贸然按回落会误伤离线期间的用户选择。
    migrateSnapGridDefault(remote);
    // 最近使用列表先行对账（独立于 theme/prefs 分支）：recent 是低风险使用记录，
    // 冲突直接并集收敛 + 回写，不置起 conflict 框（见 applyRemoteRecentList）。
    // 必须在 theme/prefs 的 return 分支之前执行，否则提前返回会漏掉 recent 合并。
    applyRemoteRecentList({
      remoteValue: remote[PREF_KEY_RECENT_COLORS],
      target: recentColors,
      prefKey: PREF_KEY_RECENT_COLORS,
      lsKey: LS_RECENT_COLORS,
      limit: RECENT_COLOR_LIMIT,
      lastApplied: lastAppliedRecentColors
    });
    applyRemoteRecentList({
      remoteValue: remote[PREF_KEY_RECENT_COMMANDS],
      target: recentCommands,
      prefKey: PREF_KEY_RECENT_COMMANDS,
      lsKey: LS_RECENT_COMMANDS,
      limit: RECENT_COMMAND_LIMIT,
      lastApplied: lastAppliedRecentCommands
    });
    const remoteTheme = remote[PREF_KEY_THEME];
    const remoteThemeValid = typeof remoteTheme === 'string' && THEME_MODES.includes(remoteTheme as ThemeMode);
    // null 表示后台未返回任何 prefs 字段（增量同步：后台缺失的字段由本地保留）
    const nextPrefs = decodeRemotePrefs(remote, prefs.value);
    const themeDiffers = remoteThemeValid && remoteTheme !== theme.value;
    const prefsDiffer = nextPrefs !== null && JSON.stringify(nextPrefs) !== JSON.stringify(prefs.value);

    if (!themeDiffers && !prefsDiffer) {
      // 后台返回的键与本地一致（或后台为空、尚未初始化）
      markRemoteAck();
      // 只清「后台已确认一致」的键：后台未返回的键可能还有本地草稿，不能删
      if (remoteThemeValid) removeStorage(LS_THEME);
      if (nextPrefs !== null) removeStorage(LS_PREFS);
      // 仍有草稿键没被后台覆盖（后台从未写入过该键 / 老版本纯离线首启迁移）：
      // 整体上推让后台跟上本机。成功则 flush 内清草稿；失败保留草稿，下次启动再试。
      const draftThemePending = !remoteThemeValid && readStorage(LS_THEME) !== null;
      const draftPrefsPending = nextPrefs === null && readStorage(LS_PREFS) !== null;
      if (draftThemePending || draftPrefsPending) {
        flushPreferencesToBackend().catch(() => {
          // 静默失败：flush 内已处理错误提示，这里不需要额外处理
        });
      }
      return;
    }
    // 20261009-chenweihua：冲突时强制采用后台值，不再弹窗让用户选择。
    // 原因：用户要求「全部采用后台」，不要出现「保留本机并上传 / 采用后台」的弹窗。
    // 旧实现仅在 hasPendingPreferenceSync() 时弹窗，现已去掉弹窗逻辑，一律以后台为准。
    // 冲突检测必须赶在确认时刻更新（markRemoteAck）之前：ackedSeq 一追平，脏标记就清零了。
    // 「首次同步 + 本地有草稿」同样是本地有未同步变更的证据 —— 刚升级/上次会话离线留下的
    // 草稿若被后台旧值静默覆盖，会让用户丢掉离线编辑。用草稿存在性而非时间戳 hack：
    // 启动检测与 sync 完成可能落在同一毫秒，时间比较会误判「已同步」（100% 无 bug 的细节）。20261001-chenweihua
    // 20261008-chenweihua：修复偏好冲突频繁误报。
    // 只有本会话存在明确的未同步变更（localSeq > ackedSeq）时才视为真正冲突。
    // 首次同步且无本地未同步变更时，静默采纳后台值，不提示冲突。
    // 20261009：无论是否有本地未同步变更，一律采用后台值（不弹窗）。
    if (hasPendingPreferenceSync()) {
      // 本地有未同步变更，但强制采用后台值：清掉本地草稿，以后台为准
      clearDraft();
    }
    // 20261008-chenweihua：应用后台值前必须先设 lastApplied，否则 watch 会误判为本地变更。
    if (remoteThemeValid) {
      lastAppliedTheme = remoteTheme as ThemeMode;
      theme.value = remoteTheme as ThemeMode;
    }
    if (nextPrefs) {
      lastAppliedPrefsJson = JSON.stringify(nextPrefs);
      prefs.value = nextPrefs;
    }
    markRemoteAck();
    // 已采纳后台值：后台已返回的键是本机权威，清对应草稿（后台未返回的键保留本地值）
    if (remoteThemeValid) removeStorage(LS_THEME);
    if (nextPrefs !== null) removeStorage(LS_PREFS);
  }

  watch(theme, mode => {
    // 应用后台值触发的回显：恰好等于刚应用的值即为回显，跳过（不回写、不计本地变更）。
    // 先存局部再清快照：清空后 compare 会永远 false，回显会被误判成真实变更。
    if (lastAppliedTheme !== null) {
      const applied = lastAppliedTheme;
      lastAppliedTheme = null;
      if (mode === applied) return;
    }
    // 后台通时数据只走后台，不落 localStorage；后台尚未确认/离线时才写草稿兜底
    if (!backendAlive()) writeStorage(LS_THEME, mode);
    markLocalChange();
    scheduleBackendSave({ [PREF_KEY_THEME]: mode });
  });
  watch(
    prefs,
    value => {
      const json = JSON.stringify(value);
      if (lastAppliedPrefsJson !== null) {
        const applied = lastAppliedPrefsJson;
        lastAppliedPrefsJson = null;
        if (json === applied) return;
      }
      if (!backendAlive()) writeStorage(LS_PREFS, JSON.stringify(value));
      markLocalChange();
      scheduleBackendSave({ ...value });
    },
    { deep: true }
  );
  /**
   * 最近使用列表本机变更（20261001 起接入后台，语义与 theme watch 一致）：
   * 后台通时只写后台不落 localStorage；后台未确认/离线时落草稿兜底。
   * 回显抑制：应用后台合并值恰好等于本机即为回显，跳过（不回写、不计本地变更）。
   * 不参与 markLocalChange：recent 走 applyRemoteRecentList 的独立合并通道上推，
   * 若计入 theme/prefs 共用脏标记，只用几次取色就会误报主题偏好冲突。
   */
  watch(recentColors, value => {
    const json = JSON.stringify(value);
    if (lastAppliedRecentColors.json !== null) {
      const applied = lastAppliedRecentColors.json;
      lastAppliedRecentColors.json = null;
      if (json === applied) return;
    }
    if (!backendAlive()) writeStorage(LS_RECENT_COLORS, json);
    scheduleBackendSave({ [PREF_KEY_RECENT_COLORS]: value });
  });
  watch(recentCommands, value => {
    const json = JSON.stringify(value);
    if (lastAppliedRecentCommands.json !== null) {
      const applied = lastAppliedRecentCommands.json;
      lastAppliedRecentCommands.json = null;
      if (json === applied) return;
    }
    if (!backendAlive()) writeStorage(LS_RECENT_COMMANDS, json);
    scheduleBackendSave({ [PREF_KEY_RECENT_COMMANDS]: value });
  });

  // 启动即拉取后台偏好，失败自动降级 localStorage 草稿；函数内部已吞掉一切异常，不会拒绝。
  // 上次会话离线的草稿不在这里做序号标记（与 sync 完成时刻存在启动竞态，见 syncPreferences
  // 内 pendingByDraft 判据注释）：sync 会读草稿存在性判断是否需要走冲突/补推流程。
  //
  // 20261013-chenweihua：未登录时跳过同步。场景：管理员把登录风格配成「全自定义」并指向
  // Studio 预览页 —— 预览页创建本 store 即触发 syncPreferences()，而偏好按登录用户隔离
  // （GET /studio/preference/user 从登录态取 userId），未登录必然 401：既在登录页上弹
  // 「连接后台服务失败」toast，又白跑一个注定失败的请求。硬刷新进编辑器/预览时守卫已
  // 先完成 ensureSessionToken，有令牌才同步，已登录路径的行为不变。
  if (getToken()) {
    syncPreferences();
  }
  bindPageHideFlush();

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
    preferenceConflictResolving,
    flushPreferencesToBackend,
    resolvePreferenceConflict
  };
});
