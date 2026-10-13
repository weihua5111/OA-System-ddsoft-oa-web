/**
 * 工作台卡片显示配置
 * 供【工作台设置】菜单与 /wecom/workbench 工作台页面共用。
 * 20260821-重构：数据通过后端 API 持久化，不再使用 localStorage。
 * 字段缺失/解析失败时回退默认值，保证旧数据与异常数据兼容。
 */
import { ConfigType, fetchUserConfig, saveUserConfig } from '@/service/api/system/user-config';
import { materialList, quickAppList, workbenchCategories } from '../data';

/** 数据源认证方式 */
export type StatAuthType = 'none' | 'token' | 'apikey';

/** 动态数据/待办数据 的数据源配置 */
export interface StatSource {
  id: string;
  name: string;
  enabled: boolean;
  apiUrl?: string;
  authType?: StatAuthType;
  authValue?: string;
}

/** 工作台卡片在栅格中的位置与尺寸 */
export interface CardLayoutItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
}

/**
 * 卡片背景配置（每张工作台卡片单独设置，参考主题设置的背景类型）
 * type: none=透明(默认) / color=纯色背景 / image=图片背景
 */
export interface CardBackground {
  type: 'none' | 'color' | 'image';
  color?: string; // type=color 时的背景色，如 "#0E42D2"
  image?: string; // type=image 时的背景图 URL
}

/** 工作台各卡片的显示开关定义 */
export interface WorkbenchCardConfig {
  searchCarousel: boolean;
  banner: boolean;
  statCards: boolean;
  /**
   * 20261013：「日历事项」与「待办数据」两张卡已在工作台页合并成一张，
   * 故对外只保留这一个开关。仍能单独控制左右两栏（仅供临时排查用，不在设置页暴露）。
   */
  todoCalendarCard: boolean;
  noticeCard: boolean;
  quickCard: boolean;
  appSection: boolean;
  materialCard: boolean;
  carouselId?: string | number | null;
  bannerColorMode?: 'theme' | 'custom';
  bannerColor?: string;
  /** 20261002-chenweihua：白色横幅（轮播上方那张白色问候卡）显示开关，与「轮播横幅」解耦 */
  whiteBanner: boolean;
  /** 白色横幅底色模式：theme=跟随系统容器底色 / custom=指定颜色 */
  whiteBannerColorMode?: 'theme' | 'custom';
  /** 白色横幅指定底色，如 "#FFFFFF" */
  whiteBannerColor?: string;
  statSources?: StatSource[];
  noticeCarouselId?: string | number | null;
  noticeColumns?: string[];
  quickApps?: number[];
  appCategoryIds?: number[];
  materials?: number[];
  materialView: 'list' | 'grid';
  cardLayout?: CardLayoutItem[];
  gridRowHeight?: number;
  gridMargin?: number[];
  /** 每张卡片的背景配置（key=卡片 key，缺省视为透明） */
  cardBackgrounds?: Record<string, CardBackground>;
  /**
   * @deprecated 20261013 合并前的两个开关，仅为读取历史配置保留，解析后已并入 `todoCalendarCard`。
   * 新代码不要读这两个字段。
   */
  todoCard?: boolean;
  /** @deprecated 同上，已并入 `todoCalendarCard` */
  calendarCard?: boolean;
}

const DEFAULT_NOTICE_COLUMNS: string[] = ['notice', 'important'];
const DEFAULT_QUICK_APPS: number[] = quickAppList.map(a => a.id);
const DEFAULT_MATERIALS: number[] = materialList.map(m => m.id);
const VALID_CATEGORY_IDS: number[] = workbenchCategories.map(c => c.id);

export const CARD_GRID_COLS = 12;
export const GRID_DEFAULT_ROW_HEIGHT = 24;
export const GRID_DEFAULT_MARGIN: [number, number] = [16, 16];

const DEFAULT_CARD_LAYOUT: CardLayoutItem[] = [
  { i: 'searchCarousel', x: 0, y: 0, w: 12, h: 7 },
  { i: 'banner', x: 0, y: 7, w: 12, h: 6 },
  { i: 'statCards', x: 0, y: 13, w: 8, h: 4 },
  { i: 'noticeCard', x: 8, y: 13, w: 4, h: 13 },
  // 20261013：todoCard + calendarCard 合并为一张（工作台页左右两栏）
  { i: 'todoCalendarCard', x: 0, y: 17, w: 8, h: 20 },
  { i: 'quickCard', x: 8, y: 26, w: 4, h: 11 },
  { i: 'appSection', x: 0, y: 37, w: 12, h: 9 },
  { i: 'materialCard', x: 0, y: 46, w: 12, h: 9 }
];

export const ALL_CARD_KEYS: string[] = DEFAULT_CARD_LAYOUT.map(item => item.i);
const VALID_CARD_KEYS: string[] = DEFAULT_CARD_LAYOUT.map(item => item.i);

const DEFAULT_STAT_SOURCES: StatSource[] = [
  { id: 'all', name: '全部', enabled: true },
  { id: 'hr', name: '人事系统', enabled: true },
  { id: 'erp', name: 'ERP', enabled: true },
  { id: 'finance', name: '财务', enabled: true }
];

const DEFAULT_CONFIG: WorkbenchCardConfig = {
  searchCarousel: true,
  banner: false,
  statCards: true,
  todoCalendarCard: true,
  noticeCard: true,
  quickCard: true,
  appSection: true,
  materialCard: true,
  carouselId: null,
  bannerColorMode: 'theme',
  bannerColor: '#0E42D2',
  // 白色横幅默认开启、底色跟随系统容器底色（亮色即白），保持与改动前一致的观感
  whiteBanner: true,
  whiteBannerColorMode: 'theme',
  whiteBannerColor: '#FFFFFF',
  statSources: DEFAULT_STAT_SOURCES.map(s => ({ ...s })),
  noticeCarouselId: null,
  noticeColumns: [...DEFAULT_NOTICE_COLUMNS],
  quickApps: [...DEFAULT_QUICK_APPS],
  appCategoryIds: [],
  materials: [...DEFAULT_MATERIALS],
  materialView: 'list',
  cardLayout: [],
  gridRowHeight: GRID_DEFAULT_ROW_HEIGHT,
  gridMargin: [...GRID_DEFAULT_MARGIN]
};

/** 缓存的配置（首次加载后缓存，避免重复请求） */
let cachedConfig: WorkbenchCardConfig | null = null;

function buildStatSources(raw: unknown): StatSource[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_STAT_SOURCES.map(s => ({ ...s }));
  return raw
    .map(s => {
      const src = s as StatSource;
      return {
        id: String(src?.id ?? ''),
        name: String(src?.name ?? ''),
        enabled: src?.enabled !== false,
        apiUrl: typeof src?.apiUrl === 'string' ? src.apiUrl : undefined,
        authType: src?.authType === 'token' || src?.authType === 'apikey' ? src.authType : 'none',
        authValue: typeof src?.authValue === 'string' ? src.authValue : undefined
      };
    })
    .filter(s => s.id && s.name);
}

function buildIdSelection(raw: unknown, validIds: number[], fallback: number[]): number[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...fallback];
  const selected = raw.map(v => Number(v)).filter(v => validIds.includes(v));
  return selected.length ? selected : [...fallback];
}

function buildCategorySelection(raw: unknown, legacy: unknown): number[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const selected = raw.map(v => Number(v)).filter(id => VALID_CATEGORY_IDS.includes(id));
    if (selected.length) return selected;
  }
  const single = Number(legacy);
  return VALID_CATEGORY_IDS.includes(single) ? [single] : [];
}

function buildCardLayout(raw: unknown): CardLayoutItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const result: CardLayoutItem[] = [];
  for (const item of raw) {
    const n = item as Record<string, unknown>;
    const i = String(n?.i ?? '');
    if (!VALID_CARD_KEYS.includes(i)) continue;
    const x = Number(n.x);
    const y = Number(n.y);
    const w = Number(n.w);
    const h = Number(n.h);
    if (![x, y, w, h].every(Number.isFinite) || w < 1 || h < 1) continue;
    result.push({ i, x, y, w, h });
  }
  return result;
}

export function getDefaultCardLayout(): CardLayoutItem[] {
  return DEFAULT_CARD_LAYOUT.map(item => ({ ...item }));
}

export function getCardLayout(enabledKeys: string[]): CardLayoutItem[] {
  const saved = buildCardLayout(getWorkbenchCardConfig().cardLayout);
  const complete = saved.length > 0 && VALID_CARD_KEYS.every(k => saved.some(s => s.i === k));
  const layout = complete ? saved : getDefaultCardLayout();
  return layout.filter(item => enabledKeys.includes(item.i)).map(item => ({ ...item }));
}

function normalizeGridRowHeight(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 8 && n <= 60 ? n : GRID_DEFAULT_ROW_HEIGHT;
}

function normalizeGridMargin(raw: unknown): [number, number] {
  const list = Array.isArray(raw) ? raw : [raw];
  const nums = list.slice(0, 2).map(v => Number(v));
  if (nums.every(n => Number.isFinite(n) && n >= 0)) {
    const [h = GRID_DEFAULT_MARGIN[0], v = GRID_DEFAULT_MARGIN[1]] = nums;
    return [h, v];
  }
  if (Number.isFinite(nums[0]) && nums[0] >= 0) return [nums[0], nums[0]];
  return [...GRID_DEFAULT_MARGIN];
}

/** 每张卡片背景配置：保证所有卡片都有 { type: 'none' } 兜底项，异常数据回退透明 */
function buildCardBackgrounds(raw: unknown): Record<string, CardBackground> {
  const result: Record<string, CardBackground> = {};
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  for (const key of ALL_CARD_KEYS) {
    const item = source[key];
    const type = item?.type === 'color' || item?.type === 'image' ? item.type : 'none';
    result[key] = {
      type,
      color: type === 'color' && typeof item?.color === 'string' ? item.color : undefined,
      image: type === 'image' && typeof item?.image === 'string' ? item.image : undefined
    };
  }
  return result;
}

function parseConfig(raw: Record<string, any>): WorkbenchCardConfig {
  // 20261013 兼容：老配置只有 todoCard / calendarCard。
  // 语义取「二者任一为开即显示合并卡」——只有两个都显式关掉才认为用户要隐藏这张卡。
  const todoCalendarCard =
    typeof raw.todoCalendarCard === 'boolean'
      ? raw.todoCalendarCard
      : raw.todoCard !== false || raw.calendarCard !== false;

  return {
    searchCarousel: raw.searchCarousel !== false,
    banner: raw.banner === true,
    statCards: raw.statCards !== false,
    todoCalendarCard,
    noticeCard: raw.noticeCard !== false,
    quickCard: raw.quickCard !== false,
    appSection: raw.appSection !== false,
    materialCard: raw.materialCard !== false,
    carouselId: raw.carouselId ?? null,
    bannerColorMode: raw.bannerColorMode === 'custom' ? 'custom' : 'theme',
    bannerColor: typeof raw.bannerColor === 'string' ? raw.bannerColor : '#0E42D2',
    // 旧配置无该字段时按默认开启，避免老用户升级后白色横幅整块消失
    whiteBanner: raw.whiteBanner !== false,
    whiteBannerColorMode: raw.whiteBannerColorMode === 'custom' ? 'custom' : 'theme',
    whiteBannerColor: typeof raw.whiteBannerColor === 'string' ? raw.whiteBannerColor : '#FFFFFF',
    statSources: buildStatSources(raw.statSources),
    noticeCarouselId: raw.noticeCarouselId ?? null,
    noticeColumns: Array.isArray(raw.noticeColumns) ? raw.noticeColumns : [...DEFAULT_NOTICE_COLUMNS],
    quickApps: buildIdSelection(raw.quickApps, DEFAULT_QUICK_APPS, DEFAULT_QUICK_APPS),
    appCategoryIds: buildCategorySelection(raw.appCategoryIds, raw.appCategoryId),
    materials: buildIdSelection(raw.materials, DEFAULT_MATERIALS, DEFAULT_MATERIALS),
    materialView: raw.materialView === 'grid' ? 'grid' : 'list',
    cardLayout: buildCardLayout(raw.cardLayout),
    gridRowHeight: normalizeGridRowHeight(raw.gridRowHeight),
    gridMargin: normalizeGridMargin(raw.gridMargin),
    cardBackgrounds: buildCardBackgrounds(raw.cardBackgrounds)
  };
}

/** 从后端加载工作台配置 */
async function loadFromServer(): Promise<WorkbenchCardConfig> {
  try {
    const json = await fetchUserConfig(ConfigType.WORKBENCH);
    if (json) {
      const raw = JSON.parse(json);
      cachedConfig = parseConfig(raw);
      return cachedConfig;
    }
  } catch {
    // 加载失败回退默认
  }
  cachedConfig = { ...DEFAULT_CONFIG };
  return cachedConfig;
}

/** 读取配置（优先用缓存，无缓存时从后端加载） */
export function getWorkbenchCardConfig(): WorkbenchCardConfig {
  if (cachedConfig) return cachedConfig;
  return { ...DEFAULT_CONFIG };
}

/** 获取栅格行高 */
export function getGridRowHeight(): number {
  return getWorkbenchCardConfig().gridRowHeight ?? GRID_DEFAULT_ROW_HEIGHT;
}

/** 获取栅格边距 */
export function getGridMargin(): [number, number] {
  const m = getWorkbenchCardConfig().gridMargin;
  return Array.isArray(m) && m.length >= 2 ? [m[0], m[1]] : [...GRID_DEFAULT_MARGIN];
}

/**
 * 保存配置（传入局部字段，与当前配置合并后整体写入后端）
 *
 * 注意：先保存到后端，成功后更新缓存，避免乐观更新导致数据不一致。
 */
export async function setWorkbenchCardConfig(patch: Partial<WorkbenchCardConfig>): Promise<void> {
  const next = { ...getWorkbenchCardConfig(), ...patch };
  try {
    await saveUserConfig(ConfigType.WORKBENCH, JSON.stringify(next));
    // 后端保存成功后更新缓存
    cachedConfig = next;
  } catch (err) {
    console.error('[WorkbenchConfig] 保存配置失败:', err);
    throw err;
  }
}

/**
 * 初始化加载工作台配置（供外部调用，如工作台页面挂载时）
 */
export async function initWorkbenchConfig(): Promise<WorkbenchCardConfig> {
  return loadFromServer();
}
