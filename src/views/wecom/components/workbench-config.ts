/**
 * 工作台卡片显示配置
 * 供【工作台设置】菜单与 /wecom/workbench 工作台页面共用。
 * 20260821-重构：数据通过后端 API 持久化，不再使用 localStorage。
 * 字段缺失/解析失败时回退默认值，保证旧数据与异常数据兼容。
 */
import { ConfigType, fetchUserConfig, saveUserConfig } from '@/service/api/system/user-config';
import { getToken } from '@/store/modules/auth/shared';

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
  /**
   * 信息栏目 id 列表（app-classify 中业务类型=信息 的分类 id）
   * 20261105-chenweihua：改从应用分类接口取数，id 为后端 Long，前端统一 String 归一化存储
   */
  noticeColumns?: string[];
  /** 常用应用 id 列表（20261118-chenweihua：改绑 /app-admin 应用，String(应用id) 存储，支持多选） */
  quickApps?: string[];
  /** 系统应用 id 列表（同 quickApps 口径，/app-admin 应用；字段名沿用历史命名，避免破坏已存配置） */
  appCategoryIds?: string[];
  /** 常用资料标识列表，格式：folder:<文件夹id> / file:<文件id>（来自文件系统） */
  materials?: string[];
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
  // 20261105-chenweihua：栏目/应用分类/资料均改接口动态取数，默认不选中任何项
  noticeColumns: [],
  quickApps: [],
  appCategoryIds: [],
  materials: [],
  materialView: 'list',
  cardLayout: [],
  gridRowHeight: GRID_DEFAULT_ROW_HEIGHT,
  gridMargin: [...GRID_DEFAULT_MARGIN]
};

/** 缓存的配置（首次加载后缓存，避免重复请求） */
let cachedConfig: WorkbenchCardConfig | null = null;
/** 缓存对应的令牌：换账号后旧用户配置不可复用 */
let cachedToken: string | null = null;
/** 进行中的配置请求：并发调用共用同一请求，避免路由预热与组件挂载各发一次 */
let configLoading: Promise<WorkbenchCardConfig> | null = null;

/** 当前登录态下命中的缓存；令牌变化（换账号/重新登录）一律回源 */
function usableConfig(): WorkbenchCardConfig | null {
  return cachedConfig !== null && cachedToken === getToken() ? cachedConfig : null;
}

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
        authType: (src?.authType === 'token' || src?.authType === 'apikey'
          ? src.authType
          : 'none') as StatSource['authType'],
        authValue: typeof src?.authValue === 'string' ? src.authValue : undefined
      };
    })
    .filter(s => s.id && s.name);
}

/**
 * id 列表归一化：统一转字符串，兼容历史数字 id（后端 Long 精度问题要求前端以 String 比较）
 * 20261105-chenweihua：栏目/应用分类/资料改为动态数据源后，不再做静态 id 白名单校验，
 * 无效 id 由渲染侧按「查不到数据则不显示」自然过滤。
 */
function toStringIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(v => v !== null && v !== undefined && v !== '').map(v => String(v));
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
    noticeColumns: toStringIds(raw.noticeColumns),
    quickApps: toStringIds(raw.quickApps),
    appCategoryIds: toStringIds(raw.appCategoryIds),
    materials: toStringIds(raw.materials),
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
      cachedToken = getToken();
      return cachedConfig;
    }
  } catch {
    // 加载失败回退默认
  }
  cachedConfig = { ...DEFAULT_CONFIG };
  cachedToken = getToken();
  return cachedConfig;
}

/** 读取配置（优先用缓存，无缓存时从后端加载） */
export function getWorkbenchCardConfig(): WorkbenchCardConfig {
  return usableConfig() ?? { ...DEFAULT_CONFIG };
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
    cachedToken = getToken();
  } catch (err) {
    console.error('[WorkbenchConfig] 保存配置失败:', err);
    throw err;
  }
}

/** 配置是否已就绪（命中缓存）——工作台首帧据此决定直接渲染真实卡片还是先占位 */
export function hasWorkbenchConfig(): boolean {
  return usableConfig() !== null;
}

/**
 * 确保配置就绪：命中缓存直接返回，并发调用复用同一请求。
 * 路由守卫在到站前预热、组件挂载时再取，二者不会重复发请求。
 */
export function ensureWorkbenchConfig(): Promise<WorkbenchCardConfig> {
  const hit = usableConfig();
  if (hit) return Promise.resolve(hit);
  if (!configLoading) {
    configLoading = loadFromServer().finally(() => {
      configLoading = null;
    });
  }
  return configLoading;
}

/**
 * 初始化加载工作台配置（供外部调用，如工作台页面挂载时）
 *
 * @param force true=强制回源；设置页首帧用它避免展示其它端改过的旧配置。
 */
export async function initWorkbenchConfig(force = false): Promise<WorkbenchCardConfig> {
  if (force) {
    cachedConfig = null;
    cachedToken = null;
    configLoading = null;
  }
  return ensureWorkbenchConfig();
}
