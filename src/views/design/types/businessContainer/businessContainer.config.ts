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
