/**
 * 业务容器类型定义 - 配置接口
 * @description 高性能设计：使用轻量级接口，避免深层嵌套
 */
import type { BusinessContentType, DisplayMode, OpenMode } from './businessContainer.types';

// ==================== 基础配置接口 ====================

export interface BorderRadiusConfig {
  topLeft: number;
  topRight: number;
  bottomLeft: number;
  bottomRight: number;
  linked: boolean;
}

export interface PageLinkConfig {
  mode: 'page' | 'url';
  pageId?: string;
  url?: string;
}

export interface PageConfig {
  primary: PageLinkConfig;
  secondary?: PageLinkConfig;
}

export interface MenuTextStyle {
  mode: 'default' | 'hidden' | 'custom';
  fontSize: number;
  color: string;
}

export interface MenuBackgroundStyle {
  mode: 'default' | 'hidden' | 'custom';
  type: 'solid' | 'gradient';
  color: string;
  gradientStart: string;
  gradientEnd: string;
  gradientDirection: 'leftToRight' | 'rightToLeft' | 'topToBottom' | 'bottomToTop';
}

export interface MenuLevelStyle {
  defaultBackground: MenuBackgroundStyle;
  defaultTextStyle: MenuTextStyle;
  selectedBackground: MenuBackgroundStyle;
  selectedTextStyle: MenuTextStyle;
  indicatorColor: string;
}

export interface LeftMenuConfig {
  defaultState: 'collapsed' | 'expanded';
  showApp: boolean;
  appUrl: string;
  appIconColor: string;
  windowSize: {
    mode: 'default' | 'custom';
    width: number;
    widthUnit: 'px' | '%';
    height: number;
    heightUnit: 'px' | '%';
  };
}

export interface MenuItemHeightConfig {
  mode: 'default' | 'custom';
  value: number;
}

export interface MenuConfig {
  menuId: string;
  menuName: string;
  showSearch: boolean;
  showAvatar: boolean;
  layout: 'top' | 'left';
  menuAlign: 'left' | 'center';
  leftMenuConfig: LeftMenuConfig;
  showLogo: boolean;
  logoUrl: string;
  logoText: string;
  logoTextColor: string;
  logoTextSize: number;
  logoWidth: number;
  logoHeight: number;
  defaultTextStyle: MenuTextStyle;
  selectedTextStyle: MenuTextStyle;
  selectedIndicatorColor: string;
  menuItemHeight: MenuItemHeightConfig;
  defaultBackground: MenuBackgroundStyle;
  selectedBackground: MenuBackgroundStyle;
  contentContainerId: string;
  level1Style?: MenuLevelStyle;
  level2Style?: MenuLevelStyle;
  level3Style?: MenuLevelStyle;
}

export interface MenuItem {
  id: string;
  name: string;
  icon: string;
  selectedIcon?: string;
  url?: string;
  children?: MenuItem[];
}

export interface CarouselImage {
  id: string;
  url: string;
  showDescription: boolean;
  openMode: OpenMode;
  link: string;
  description: string;
}

export interface CarouselConfig {
  styleId: string;
  addMode: 'direct' | 'album';
  images: CarouselImage[];
  selectedImageId: string;
  gridColumns: number;
  playSettings: {
    autoPlay: boolean;
    displayTime: number;
    transitionSpeed: number;
  };
}

export interface AppItem {
  id: string;
  icon: string;
  name: string;
  link: string;
  openMode: 'current' | 'new';
  category: string;
  description: string;
}

export interface AppConfig {
  source: 'api' | 'custom';
  categoryIds: string[];
  appIds: string[];
  customApps: AppItem[];
  styleId: 'style1' | 'style2';
  itemsPerRow: number;
}

export interface FolderItem {
  id: string;
  name: string;
  type: 'folder' | 'file';
  icon?: string;
  size?: number;
  modifiedTime?: string;
  /** 20260914-chenweihua-统一附件可访问地址，本地上传后落库 */
  url?: string;
}

export interface PrimaryFolder {
  id: string;
  name: string;
  secondaryFolderName?: string;
  items: FolderItem[];
}

export interface FolderConfig {
  source: 'api' | 'local';
  folderIds: string[];
  localFolders: PrimaryFolder[];
  layout: {
    columns: number;
    rows: number;
    gap?: number;
  };
}

export interface ArticleFilter {
  id: string;
  columnId: string;
  typeId: string;
}

export interface ArticleListConfig {
  filters: ArticleFilter[];
  showDivider: boolean;
  dividerStyle: 'solid' | 'dashed' | 'dotted';
  dividerColor: string;
  dividerWidth: number;
  pageSize: number;
}

export interface SearchConfig {
  styleId: string;
  backgroundColor: string;
  placeholder: string;
  buttonText: string;
  searchType: 'precise' | 'fuzzy';
  recommendKeywords: string[];
}

/**
 * 工作台卡片组件的配置（与 /wecom/workbench 工作台卡片设置对齐）。
 * 各工作台卡片类型按需取用其中的字段，未配置字段时回退默认值。
 */
export interface WorkbenchComponentConfig {
  /** 轮播横幅：绑定的轮播图 id（来自 /portal/portal/carousel）；未配置时回退默认静态图 */
  carouselId?: number | string | null;
  /** 纯色横幅配色模式：theme=跟随系统主题色（默认），custom=自定义指定颜色 */
  bannerColorMode?: 'theme' | 'custom';
  /** 自定义配色（bannerColorMode='custom' 时生效） */
  bannerColor?: string;
  /** 动态数据/待办数据：参与的异构系统数据源列表（'all' 为聚合源） */
  statSources?: { id: string; name: string; enabled: boolean }[];
  /** 信息栏目：绑定的轮播图 id */
  noticeCarouselId?: number | string | null;
  /** 信息栏目：展示的栏目 key 列表（如 notice/important） */
  noticeColumns?: string[];
  /** 常用入口：展示的快捷应用 id 列表（空数组=全部） */
  quickApps?: number[];
  /** 系统应用：展示的应用分类 id 列表（空数组=全部） */
  appCategoryIds?: number[];
  /** 常用资料：展示的资料 id 列表（文件夹/文件，空数组=全部） */
  materials?: number[];
  /** 常用资料：默认布局 list=列表（默认），grid=宫格 */
  materialView?: 'list' | 'grid';
}

/** 20260914-chenweihua-布局容器主区打开方式 */
export type LayoutMainOpenMode = 'iframe' | 'designPage' | 'auto';

/**
 * 20260914-chenweihua-布局容器 NavMenu 左侧指示条样式
 * none=无 / bar=粗条 / line=细线 / dot=圆点 / pill=圆角条 / underline=底边线
 */
export type LayoutNavIndicatorStyle = 'none' | 'bar' | 'line' | 'dot' | 'pill' | 'underline';

/** 20260914-chenweihua-顶栏水平菜单：开启后可选底边线 */
export const LAYOUT_TOP_INDICATOR_STYLES: LayoutNavIndicatorStyle[] = ['underline'];

/** 20260914-chenweihua-侧栏垂直菜单：开启后可选左侧指示 */
export const LAYOUT_LEFT_INDICATOR_STYLES: LayoutNavIndicatorStyle[] = ['bar', 'line', 'dot', 'pill'];

/**
 * 20260914-chenweihua-按菜单位置校正指示条；不在可选集内则回落到该布局默认
 * showIndicator=false 时仍保留 style 字段供再次开启，但运行时不绘制自定义条
 */
export function resolveLayoutIndicatorStyle(
  menuLayout: 'top' | 'left',
  current?: LayoutNavIndicatorStyle | string | null
): LayoutNavIndicatorStyle {
  const allowed = menuLayout === 'top' ? LAYOUT_TOP_INDICATOR_STYLES : LAYOUT_LEFT_INDICATOR_STYLES;
  const fallback: LayoutNavIndicatorStyle = menuLayout === 'top' ? 'underline' : 'bar';
  const cur = (current || '') as LayoutNavIndicatorStyle;
  if (cur === 'none') return fallback;
  return allowed.includes(cur) ? cur : fallback;
}

/** 20260914-chenweihua-更多展开样式 */
export type LayoutNavMoreStyle = 'normal' | 'app';

/**
 * 20260914-chenweihua-布局容器 NavMenu 导航菜单属性
 * 对齐 Element Menu：https://element.eleme.cn/#/zh-CN/component/menu
 */
export interface LayoutNavMenuConfig {
  /** mode：horizontal / vertical */
  mode: 'horizontal' | 'vertical';
  /** 是否水平折叠收起（仅 vertical 有效） */
  collapse: boolean;
  backgroundColor: string;
  /** 默认文字颜色 */
  textColor: string;
  /** 选中文字颜色 */
  activeTextColor: string;
  /** 选中项背景色 */
  activeBackgroundColor: string;
  /** 悬停文字颜色 */
  hoverTextColor: string;
  /** 悬停背景色 */
  hoverBackgroundColor: string;
  /** 字号（px） */
  fontSize: number;
  /** 字重 */
  fontWeight: number | string;
  /** 图标大小（px） */
  iconSize: number;
  /** 菜单项圆角（px） */
  borderRadius: number;
  /**
   * 20260914-chenweihua-是否显示自定义指示条
   * 开：用 indicatorStyle/Color，并隐藏 Element 默认选中底边
   * 关：不画自定义条，恢复 Element 水平菜单默认底边
   */
  showIndicator: boolean;
  /** 左侧/选中指示条样式（showIndicator=true 时生效） */
  indicatorStyle: LayoutNavIndicatorStyle;
  /** 指示条颜色 */
  indicatorColor: string;
  /** 弹出层（子菜单）背景色 */
  popupBackgroundColor: string;
  /** 菜单项高度（px） */
  itemHeight: number;
  /** 菜单项间距（px） */
  itemGap: number;
  /** 是否只保持一个子菜单展开 */
  uniqueOpened: boolean;
  /** 子菜单打开方式：hover / click（horizontal 有效） */
  menuTrigger: 'hover' | 'click';
  /** 是否开启 collapse 过渡动画 */
  collapseTransition: boolean;
  /** 是否以 vue-router 模式（布局容器内主区自管，默认关闭） */
  router: boolean;
  /** 默认激活项 index；空则自动取第一项 */
  defaultActive: string;
  /**
   * 20260914-chenweihua-主区显示一级项个数；≤0 表示全部显示（不出现更多）
   */
  visibleCount: number;
  /** 更多按钮图标 URL；空则内置省略号 */
  moreIconUrl: string;
  /** 更多展开：normal=常规菜单 / app=应用面板 */
  moreStyle: LayoutNavMoreStyle;
  /** 是否显示菜单前 Logo+系统名称（顶栏左侧 / 侧栏上方） */
  showBrand: boolean;
  brandLogoUrl: string;
  brandTitle: string;
  brandTitleColor: string;
  /** 系统名称字号 px */
  brandTitleFontSize: number;
  /**
   * 20260914-chenweihua-是否显示用户头像区
   * 顶栏右上 / 侧栏底部：头像+用户名+下拉「退出系统」
   */
  showUserAvatar: boolean;
  /**
   * 20260914-chenweihua-顶栏菜单位置：居左 / 居中（侧栏无效）
   * 「更多」始终紧跟第 N 个一级项之后
   */
  topMenuAlign: 'left' | 'center';
}

/**
 * 20260914-chenweihua-布局容器区域背景（对齐主题「通用背景设置」）
 * type: none / color / gradient / image
 */
export type LayoutBgType = 'none' | 'color' | 'gradient' | 'image';
export type LayoutBgRepeat = 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
export type LayoutBgSize = 'cover' | 'contain' | 'auto';

export interface LayoutRegionBackground {
  type: LayoutBgType;
  color: string;
  gradient: string;
  image: string;
  repeat: LayoutBgRepeat;
  size: LayoutBgSize;
  position: string;
}

/**
 * 20260914-chenweihua-布局容器配置（Element Container + 菜单绑定）
 */
export interface LayoutContainerConfig {
  menuId: string;
  menuName: string;
  /** 菜单在顶栏或侧栏 */
  menuLayout: 'top' | 'left';
  mainOpenMode: LayoutMainOpenMode;
  showFooter: boolean;
  footerText: string;
  footerUrl: string;
  /** el-container direction */
  direction: 'horizontal' | 'vertical';
  headerHeight: string;
  asideWidth: string;
  footerHeight: string;
  showHeader: boolean;
  showAside: boolean;
  /** 20260914-chenweihua-NavMenu 菜单外观（【菜单设置】弹窗） */
  navMenu: LayoutNavMenuConfig;
  /** 20260914-chenweihua-各区域背景（对齐主题通用背景设置） */
  headerBackground: LayoutRegionBackground;
  asideBackground: LayoutRegionBackground;
  mainBackground: LayoutRegionBackground;
  footerBackground: LayoutRegionBackground;
  /**
   * 20260914-chenweihua-主区内容边距（px）
   * 背景铺满主区；iframe/嵌入内容相对主区留白
   */
  mainPadding: LayoutMainPadding;
  /** 20260914-chenweihua-主区内容圆角（px），作用于嵌入/iframe 内容块 */
  mainBorderRadius: number;
}

/**
 * 20260915-chenweihua-办事通：区块文案 + 应用多选（id，选项本期用模拟应用库）
 */
export interface BanShiTongSectionConfig {
  tag: string;
  title: string;
  intro: string;
  /** 应用多选 id（模拟应用库 / 后续接真实选择器） */
  appIds: string[];
  /** 20260915-chenweihua-区块文案颜色 */
  tagColor: string;
  titleColor: string;
  introColor: string;
}

/**
 * 20260915-chenweihua-办事通动态数据（统计条）：名称 + 接口；可自行增删
 */
export interface BanShiTongDynamicStat {
  id: string;
  /** 展示名称，如「事项在线办」 */
  name: string;
  /** 数据来源接口 URL；空则用 fallbackValue */
  apiUrl: string;
  /** 接口未配置/失败时的展示值 */
  fallbackValue: string;
}

/**
 * 20260915-chenweihua-办事通首屏背景：预设色 / 自定义多色渐变 / 背景图
 */
export type BanShiTongHeroBgType = 'preset' | 'color' | 'image';

/**
 * 20260915-chenweihua-自定义渐变五色，套用与政务蓝相同的 radial + linear 结构
 */
export interface BanShiTongHeroCustomColors {
  /** 右上径向光晕色 */
  radialTop: string;
  /** 左下径向光晕色 */
  radialBottom: string;
  /** 主线性渐变起点 */
  linearStart: string;
  /** 主线性渐变中点 */
  linearMid: string;
  /** 主线性渐变终点 */
  linearEnd: string;
}

export interface BanShiTongHeroBackground {
  type: BanShiTongHeroBgType;
  /** 预设 id，见 BAN_SHI_TONG_HERO_BG_PRESETS */
  presetId: string;
  /** @deprecated 旧纯色字段，兼容读取；新数据走 customColors */
  color: string;
  /** 自定义多色渐变 */
  customColors: BanShiTongHeroCustomColors;
  /** 背景图 URL */
  imageUrl: string;
}

/** 20260915-chenweihua-首屏预设背景（色块 + CSS） */
export const BAN_SHI_TONG_HERO_BG_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  /** 设置面板色块预览 */
  swatch: string;
  /** 实际首屏背景 */
  css: string;
}> = [
  {
    id: 'blue',
    label: '政务蓝',
    swatch: 'linear-gradient(135deg, #007eff 0%, #004aff 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(124, 96, 255, 0.34), transparent 62%), radial-gradient(760px 460px at 8% 118%, rgba(224, 168, 76, 0.14), transparent 60%), linear-gradient(168deg, #007eff 0%, #004aff 55%, #0066ff 100%)'
  },
  {
    id: 'indigo',
    label: '靛蓝',
    swatch: 'linear-gradient(135deg, #5b6cff 0%, #3b1fa8 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(167, 139, 255, 0.32), transparent 62%), linear-gradient(168deg, #6c7bff 0%, #3b1fa8 55%, #2a1580 100%)'
  },
  {
    id: 'cyan',
    label: '青蓝',
    swatch: 'linear-gradient(135deg, #22d3ee 0%, #0369a1 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(34, 211, 238, 0.28), transparent 62%), linear-gradient(168deg, #38bdf8 0%, #0284c7 55%, #0c4a6e 100%)'
  },
  {
    id: 'teal',
    label: '青绿',
    swatch: 'linear-gradient(135deg, #2dd4bf 0%, #0f766e 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(45, 212, 191, 0.28), transparent 62%), linear-gradient(168deg, #14b8a6 0%, #0f766e 55%, #115e59 100%)'
  },
  {
    id: 'violet',
    label: '紫韵',
    swatch: 'linear-gradient(135deg, #a78bfa 0%, #5b21b6 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(196, 181, 253, 0.3), transparent 62%), linear-gradient(168deg, #8b5cf6 0%, #5b21b6 55%, #4c1d95 100%)'
  },
  {
    id: 'navy',
    label: '深蓝',
    swatch: 'linear-gradient(135deg, #3b82f6 0%, #0f172a 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(59, 130, 246, 0.28), transparent 62%), linear-gradient(168deg, #1e40af 0%, #0f172a 60%, #020617 100%)'
  }
];

/** 20260915-chenweihua-#rgb/#rrggbb → rgba(...)，非法回退白 */
export function banShiTongHexToRgba(hex: string, alpha: number): string {
  const raw = String(hex || '')
    .trim()
    .replace('#', '');
  let r = 255;
  let g = 255;
  let b = 255;
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    r = Number.parseInt(raw[0] + raw[0], 16);
    g = Number.parseInt(raw[1] + raw[1], 16);
    b = Number.parseInt(raw[2] + raw[2], 16);
  } else if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    r = Number.parseInt(raw.slice(0, 2), 16);
    g = Number.parseInt(raw.slice(2, 4), 16);
    b = Number.parseInt(raw.slice(4, 6), 16);
  }
  const a = Number.isFinite(alpha) ? Math.min(1, Math.max(0, alpha)) : 1;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/** 20260915-chenweihua-用五色拼出与政务蓝同结构的渐变 CSS */
export function buildBanShiTongCustomHeroBgCss(colors?: Partial<BanShiTongHeroCustomColors> | null): string {
  const c = {
    radialTop: colors?.radialTop || '#7c60ff',
    radialBottom: colors?.radialBottom || '#e0a84c',
    linearStart: colors?.linearStart || '#007eff',
    linearMid: colors?.linearMid || '#004aff',
    linearEnd: colors?.linearEnd || '#0066ff'
  };
  return [
    `radial-gradient(900px 520px at 82% -10%, ${banShiTongHexToRgba(c.radialTop, 0.34)}, transparent 62%)`,
    `radial-gradient(760px 460px at 8% 118%, ${banShiTongHexToRgba(c.radialBottom, 0.14)}, transparent 60%)`,
    `linear-gradient(168deg, ${c.linearStart} 0%, ${c.linearMid} 55%, ${c.linearEnd} 100%)`
  ].join(', ');
}

/** 20260915-chenweihua-解析首屏背景样式 */
export function resolveBanShiTongHeroBgStyle(bg?: Partial<BanShiTongHeroBackground> | null): Record<string, string> {
  const type = bg?.type || 'preset';
  if (type === 'image' && bg?.imageUrl) {
    return {
      backgroundImage: `url(${bg.imageUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat'
    };
  }
  if (type === 'color') {
    // 自定义多色 → 同结构径向+线性渐变；旧数据仅有 color 时用其填充主渐变三色
    const custom = bg?.customColors;
    if (custom && (custom.linearStart || custom.linearMid || custom.linearEnd)) {
      return { background: buildBanShiTongCustomHeroBgCss(custom) };
    }
    const fallback = bg?.color || '#004aff';
    return {
      background: buildBanShiTongCustomHeroBgCss({
        radialTop: '#7c60ff',
        radialBottom: '#e0a84c',
        linearStart: fallback,
        linearMid: fallback,
        linearEnd: fallback
      })
    };
  }
  const presetId = bg?.presetId || 'blue';
  const preset = BAN_SHI_TONG_HERO_BG_PRESETS.find(p => p.id === presetId) || BAN_SHI_TONG_HERO_BG_PRESETS[0];
  return { background: preset.css };
}

/**
 * 20260915-chenweihua-办事通页脚链接
 */
export interface BanShiTongFooterLink {
  id: string;
  label: string;
  /** 外链 URL；空则按 anchor 页内跳转 */
  url: string;
  /** 页内锚点：hot/things/track；外链时忽略 */
  anchor: '' | 'hot' | 'things' | 'track';
}

/**
 * 20260915-chenweihua-办事通页脚
 */
export interface BanShiTongFooterConfig {
  /** 页脚背景色 */
  background: string;
  /** 品牌区介绍 */
  desc: string;
  /** 快捷入口标题 */
  quickTitle: string;
  quickLinks: BanShiTongFooterLink[];
  /** 支持区标题 */
  supportTitle: string;
  supportLinks: BanShiTongFooterLink[];
  /** 热线说明（页脚左栏） */
  hotlineLabel: string;
  /** 热线号码（页脚左栏） */
  hotlineNumber: string;
  /** 20260915-chenweihua-页脚/热线文字色 */
  brandColor: string;
  descColor: string;
  colTitleColor: string;
  linkColor: string;
  hotlineLabelColor: string;
  hotlineNumberColor: string;
}

/**
 * 20260915-chenweihua-办事通一体化办事服务平台配置
 */
export interface BanShiTongConfig {
  logoUrl: string;
  systemName: string;
  platformName: string;
  slogan: string;
  intro: string;
  /** 20260915-chenweihua-首屏可配文案颜色 */
  sloganColor: string;
  introColor: string;
  /** 首屏搜索提示文案 */
  searchPlaceholder: string;
  searchInputColor: string;
  searchPlaceholderColor: string;
  /** 热门标签前缀，如「热门：」 */
  hotTagsLabel: string;
  hotTagsLabelColor: string;
  hotTagColor: string;
  /** 首屏背景 */
  heroBackground: BanShiTongHeroBackground;
  /** 热门应用：recent=最近使用 / specified=指定（本期均模拟展示） */
  hotAppsMode: 'recent' | 'specified';
  hotAppIds: string[];
  themeCategory: BanShiTongSectionConfig;
  hotMatters: BanShiTongSectionConfig;
  integrated: BanShiTongSectionConfig;
  /** 高频事项「查看全部」文案 */
  hotMattersMoreText: string;
  hotMattersMoreColor: string;
  /** 高频事项「查看全部」跳转 URL；空则仅演示提示 */
  hotMattersMoreUrl: string;
  /**
   * 20260915-chenweihua-内容区统一背景色（统计条/各区块，默认可改）
   * 解决高频区渐变与其它区块底色不一致
   */
  contentBackground: string;
  /** 20260915-chenweihua-是否显示页脚底部 */
  showFooter: boolean;
  /** 页脚配置 */
  footer: BanShiTongFooterConfig;
  /** 办件进度查询文案 */
  progressQueryLabel: string;
  progressQueryLabelColor: string;
  /** 办件进度查询提示文字 */
  progressQueryPlaceholder: string;
  progressQueryPlaceholderColor: string;
  /** 办件进度按钮文案 */
  progressQueryButtonText: string;
  /** 动态数据条，可增删 */
  dynamicStats: BanShiTongDynamicStat[];
}

/** 20260914-chenweihua-主区四边边距；linked=true 时改任一边同步四边 */
export interface LayoutMainPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
  linked: boolean;
}

export interface BusinessConfig {
  contentType: BusinessContentType;
  pageConfig: PageConfig;
  menuConfig: MenuConfig;
  carouselConfig: CarouselConfig;
  appConfig: AppConfig;
  folderConfig: FolderConfig;
  articleListConfig: ArticleListConfig;
  searchConfig: SearchConfig;
  /** 工作台卡片组件的配置（非必需，缺失时回退默认值） */
  workbenchConfig?: WorkbenchComponentConfig;
  /** 20260914-chenweihua-布局容器配置 */
  layoutContainerConfig?: LayoutContainerConfig;
  /** 20260915-chenweihua-办事通 */
  banShiTongConfig?: BanShiTongConfig;
}

// ==================== 标题配置接口 ====================

export interface TitleTextStyle {
  mode: DisplayMode;
  fontSize: number;
  color: string;
  content?: string;
}

export interface TitleBackgroundStyle {
  mode: DisplayMode;
  type: 'color' | 'gradient' | 'image';
  color: string;
  gradient?: string;
  gradientStart?: string;
  gradientEnd?: string;
  gradientDirection?: string;
  image?: string;
}

export interface TitleIconStyle {
  mode: DisplayMode;
  image: string;
}

export interface BorderSideConfig {
  enabled: boolean;
  style: 'solid' | 'dashed' | 'dotted';
  color: string;
  width: number;
}

export interface TitleBorderConfig {
  enabled: boolean;
  mode: 'all' | 'custom';
  style: 'solid' | 'dashed' | 'dotted';
  color: string;
  width: number;
  top: BorderSideConfig;
  right: BorderSideConfig;
  bottom: BorderSideConfig;
  left: BorderSideConfig;
}

export interface ModalSizeConfig {
  sizeMode: 'default' | 'custom';
  width: number;
  widthUnit: 'px' | '%';
  height: number;
  heightUnit: 'px' | '%';
}

export interface TitleMoreConfig {
  enabled: boolean;
  text: TitleTextStyle;
  icon: TitleIconStyle;
  url: string;
  openMode: 'modal' | 'newWindow';
  modalSize: ModalSizeConfig;
}

export interface TitleBorderRadiusConfig {
  enabled: boolean;
  topLeft: number;
  topRight: number;
  linked: boolean;
}

export interface BuiltinMoreConfig {
  enabled: boolean;
  text: string;
  url: string;
  openMode: 'modal' | 'newWindow';
  modalSize: {
    sizeMode: 'default' | 'custom';
    width: number;
    height: number;
  };
}

export interface TitleConfig {
  enabled: boolean;
  title: string;
  showBuiltinTitle: boolean;
  builtinTitle: string;
  builtinMore: BuiltinMoreConfig;
  titleText: TitleTextStyle;
  height: {
    mode: 'default' | 'custom';
    value: number;
  };
  background: TitleBackgroundStyle;
  border: TitleBorderConfig;
  borderRadius: TitleBorderRadiusConfig;
  icon: TitleIconStyle;
  more: TitleMoreConfig;
}

export interface BusinessContainerData {
  displayName: string;
  isStandalone?: boolean;
  borderRadius: BorderRadiusConfig;
  businessConfig: BusinessConfig;
  titleConfig: TitleConfig;
}
