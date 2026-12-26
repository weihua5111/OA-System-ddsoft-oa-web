/**
 * 20261006-chenweihua
 * Studio 业务组件类型定义
 * 从 design/types/businessContainer 迁移并优化
 */
import type {
  BanShiTongFooterConfig,
  BanShiTongHeroBackground,
  BanShiTongConfig as BanShiTongRenderConfig
} from './banShiTong';
import type { LoginPageConfig } from './loginPage';
import type { AffairsHallConfig } from './affairsHall';
import type { AppsHubConfig } from './appsHub';

/** 业务内容类型枚举 - 精确对应 design/editor 的 73 个组件 */
export type BusinessContentType =
  // 形状 (9个)
  | 'businessContainer'
  | 'layoutContainer'
  | 'page'
  | 'menu'
  | 'carousel'
  | 'app'
  | 'folder'
  | 'articleList'
  | 'search'
  // 业务组件 (64个)
  | 'banShiTong'
  | 'userInfoOne'
  | 'userInfoTwo'
  | 'userInfoThree'
  | 'quickApp'
  | 'quickApp2'
  | 'quickApp3'
  | 'recentApp'
  | 'businessPanel'
  | 'processStart'
  | 'flowReport'
  | 'comment'
  | 'messagePanel1'
  | 'messagePanel2'
  | 'newsPanel'
  | 'newsPanel2'
  | 'noticePanel'
  | 'noticePanel2'
  | 'calendar'
  | 'calendar1'
  | 'calendar2'
  | 'conferencePanel'
  | 'conferencePanel2'
  | 'projectPanel'
  | 'projectPanel2'
  | 'taskPanel'
  | 'taskPanel1'
  | 'taskPanel2'
  | 'taskPanel3'
  | 'backlogPanel'
  | 'backlogPanel2'
  | 'workGroup'
  | 'keyTask'
  | 'fliePanel'
  | 'checkIn'
  | 'checkIn2'
  | 'checkIn3'
  | 'checkIn4'
  | 'checkInPanel1'
  | 'weather'
  | 'dataSelector'
  | 'tableComponent'
  | 'rankingList'
  | 'dataCenter'
  | 'statistical'
  | 'slideshow'
  | 'carouselPanel'
  | 'mindmap'
  | 'addressBook'
  | 'addressBook2'
  | 'addressBook3'
  | 'mealPanel'
  | 'dutyManagement'
  | 'affairsTopic'
  | 'newFlow'
  | 'affairsPlatformNav'
  | 'carouselBanner'
  | 'solidBanner'
  | 'dynamicData'
  // 20261215-chenweihua：个人面板（工作台顶部那条问候横幅：称呼 + 问候 + 今日待办 + 日期天气 + 待办/会议/消息）
  | 'personalPanel'
  // 20261217-chenweihua：个人面板2（浅色横幅可上传配图 + 自定义两行文案，下方四张统计卡）
  | 'personalPanel2'
  | 'todoData'
  | 'noticeColumn'
  | 'quickEntry'
  | 'systemApps'
  | 'commonMaterials'
  // 20261008-chenweihua：登录页面（新组件，非 design 迁移项）
  | 'loginPage'
  // 20261101-chenweihua：办事平台（/wecom/hall/home 整页大厅）
  | 'affairsHall'
  // 20261101-chenweihua：综合应用（/wecom 的【应用】模块）
  | 'appsHub';

/** 显示模式 */
export type DisplayMode = 'default' | 'hidden' | 'custom';

/** 打开方式 */
export type OpenMode = 'current' | 'new';

/** 业务组件基础配置接口 */
export interface BusinessComponentConfig {
  /** 组件类型 */
  type: BusinessContentType;
  /** 显示模式 */
  displayMode?: DisplayMode;
  /** 标题 */
  title?: string;
  /** 是否显示内置标题 */
  showBuiltinTitle?: boolean;
  /** 更多按钮配置 */
  builtinMore?: {
    enabled?: boolean;
    text?: string;
    url?: string;
    openMode?: 'modal' | 'newWindow';
    modalSize?: {
      sizeMode?: 'default' | 'custom';
      width?: number;
      height?: number;
    };
  };
  /** 数据源配置 */
  dataSource?: {
    type: 'static' | 'api' | 'sql';
    apiUrl?: string;
    apiMethod?: 'GET' | 'POST';
    sqlDatasetId?: string;
    staticData?: unknown;
  };
  /** 标题栏高级样式（字号/颜色/字体/对齐/高度/背景/图标/边框/圆角/阴影） */
  titleBarStyle?: {
    titleText?: {
      mode?: DisplayMode;
      fontSize?: number;
      color?: string;
      fontFamily?: string;
      textAlign?: string;
    };
    height?: { mode?: 'default' | 'custom'; value?: number };
    background?: {
      mode?: DisplayMode;
      type?: 'color' | 'gradient' | 'image';
      color?: string;
      gradientStart?: string;
      gradientEnd?: string;
      gradientDirection?: string;
      image?: string;
    };
    icon?: { mode?: DisplayMode; image?: string };
    border?: {
      enabled?: boolean;
      mode?: 'all' | 'custom';
      style?: string;
      color?: string;
      width?: number;
      top?: { enabled?: boolean; style?: string; color?: string; width?: number };
      right?: { enabled?: boolean; style?: string; color?: string; width?: number };
      bottom?: { enabled?: boolean; style?: string; color?: string; width?: number };
      left?: { enabled?: boolean; style?: string; color?: string; width?: number };
    };
    borderRadius?: {
      enabled?: boolean;
      topLeft?: number;
      topRight?: number;
      linked?: boolean;
    };
    boxShadow?: {
      enabled?: boolean;
      color?: string;
      x?: number;
      y?: number;
      blur?: number;
    };
  };
  /** 样式配置 */
  style?: Record<string, string | number>;
  /** 扩展属性 */
  [key: string]: unknown;
}

/**
 * 20261008-chenweihua：登录页面配置与默认值单独成文件。
 * 素材工厂（materials/business）与画布渲染（LoginPageViewer）都要用同一份默认值，
 * 单独放一处才不会出现「拖进来是一套文案、设置面板回显另一套」的不一致。
 */
export type { LoginPageConfig } from './loginPage';
export { DEFAULT_LOGIN_PAGE_CONFIG } from './loginPage';

/**
 * 20261101-chenweihua：办事平台配置与默认值同样单独成文件 ——
 * 素材工厂与 Viewer / 设置面板共用同一份默认值（理由同上）。
 */
export type { AffairsHallConfig, AffairsHallContentRow, AffairsHallHeaderLink } from './affairsHall';
export { DEFAULT_AFFAIRS_HALL_CONFIG } from './affairsHall';

/** 20261101-chenweihua：综合应用配置与默认值（同上，素材/Viewer 共用一份） */
export type { AppsHubConfig } from './appsHub';
export { DEFAULT_APPS_HUB_CONFIG } from './appsHub';

/** 用户信息配置 */
export interface UserInfoConfig extends BusinessComponentConfig {
  type: 'userInfoOne' | 'userInfoTwo' | 'userInfoThree';
  /** 用户名 */
  userName?: string;
  /** 部门 */
  department?: string;
  /** 头像URL */
  avatar?: string;
  /** 在线状态 */
  online?: boolean;
  /** 统计项 */
  stats?: Array<{ label: string; value: number }>;
  /** 标题栏文字（默认：个人信息） */
  title?: string;
  /** 是否显示标题栏（默认：true） */
  showTitle?: boolean;
  /** 未读消息数（默认：0） */
  unreadCount?: number;
  /** 快捷操作按钮 */
  quickActions?: Array<{ id: string; label: string; icon: string }>;
}

/** 快捷应用配置 */
export interface QuickAppConfig extends BusinessComponentConfig {
  type: 'quickApp' | 'quickApp2' | 'quickApp3';
  /** 应用列表 */
  apps?: Array<{
    id: string;
    name: string;
    icon?: string;
    color?: string;
    url?: string;
  }>;
  /** 每行显示数量 */
  cols?: number;
  /** 标签页配置（quickApp2/3） */
  tabs?: Array<{ label: string; apps: string[] }>;
}

/** 轮播图配置 */
export interface CarouselConfig extends Omit<BusinessComponentConfig, 'style'> {
  type: 'carousel' | 'carouselPanel' | 'carouselBanner';
  /** 渲染样式：carousel=横向轮播 / grid=多图并排 / list=图文列表 / cards=图文卡片（覆盖基类通用样式字典） */
  style?: 'carousel' | 'grid' | 'list' | 'cards';
  /** 图片列表 */
  images?: Array<{
    /** 条目唯一标识（与 design 契约一致，用于 Vue key） */
    id?: string;
    src: string;
    title?: string;
    description?: string;
    link?: string;
    openMode?: 'newWindow' | 'current';
    /** 渐变背景（CarouselBanner 样式） */
    gradient?: string;
    /** 2026-10-08 chenweihua：是否显示描述（design 轮播条目开关），默认显示 */
    showDescription?: boolean;
  }>;
  /** 自动播放间隔(s)，默认 3 */
  interval?: number;
  /** 是否显示指示器 */
  showIndicators?: boolean;
  /** 是否显示箭头 */
  showArrows?: boolean;
  /** 是否循环 */
  loop?: boolean;
  /** Grid 每行列数 */
  gridColumns?: number;
}

/** 应用宫格配置 */
export interface AppConfig extends Omit<BusinessComponentConfig, 'style'> {
  type: 'app';
  /** 应用列表 */
  apps?: Array<{
    id: string;
    name: string;
    icon?: string;
    url?: string;
    /** 分类 */
    category?: string;
    /** 应用描述 */
    description?: string;
    /** 图标背景色 */
    color?: string;
    /** 打开方式 */
    openMode?: 'newWindow' | 'current';
  }>;
  /** 渲染样式：icon-top=图标在上 / icon-left=图标在左 */
  style?: 'icon-top' | 'icon-left';
  /** 每行列数 */
  cols?: number;
  /** 每行列数（兼容 design 字段） */
  itemsPerRow?: number;
}

/** 文件目录项 */
export interface FolderItem {
  id?: string;
  name: string;
  type?: 'file' | 'folder';
  /** 文件大小展示文本（如 12KB） */
  size?: number | string;
  /** 附件访问地址（design 兼容：本地上传后落库的统一地址） */
  url?: string;
  children?: FolderItem[];
}

/** 文件目录配置 */
export interface FolderConfig extends BusinessComponentConfig {
  type: 'folder';
  /**
   * 20261214-chenweihua：常用资料标识列表，与【工作台设置】(/svc/basic?menu=workbench) 同一口径 ——
   * `folder:<文件夹id>` / `file:<文件id>`，id 来自文件系统。后端是雪花 Long，
   * 前端一律按字符串承载与比较（Number() 会丢精度导致接口查不到）。
   * 留空时渲染侧回落到工作台的全局常用资料配置，保证预览默认就有内容。
   */
  materials?: string[];
  /** 20261214-chenweihua：默认视图（list=列表 / grid=宫格），同工作台 materialView；缺省 list */
  materialView?: 'list' | 'grid';
}

/**
 * 20261215-chenweihua
 * 个人面板配置：只有「横幅配色」一组设置，字段名与【工作台设置-纯色横幅】同名同义
 * （bannerColorMode / bannerColor），这样工作台配过色、这里拖一份同样的横幅，观感能对上。
 * 卡片外壳（背景 / 圆角 / 描边 / 阴影）仍由节点盒承载，配色只决定横幅本体的渐变底色。
 */
export interface PersonalPanelConfig extends BusinessComponentConfig {
  type: 'personalPanel';
  /** theme=跟随系统主题色（默认），custom=指定颜色 */
  bannerColorMode?: 'theme' | 'custom';
  /** 指定颜色（#RRGGBB）；留空或非法值回退跟随主题色，与工作台 hexToRgbTriple 的兜底一致 */
  bannerColor?: string;
}

/**
 * 20261217-chenweihua
 * 个人面板2 配置：主题色底（或满铺配图）的整块面板 + 上部问候文案 + 下部四张统计卡。
 * bannerColorMode / bannerColor 与【个人面板】同名，只是这里把主题色低比例混白当淡色底，
 * 并且铺满整块面板（一路到统计卡区域）而不是只染横幅；无配图时再叠一层柔光 / 高光动效。
 * 四张卡的图标与色调固定在 Viewer 里（默认四槽＝审批页前 4 个 tab），配置只管文案，避免设置面板膨胀。
 */
export interface PersonalPanel2Config extends BusinessComponentConfig {
  type: 'personalPanel2';
  /** theme=跟随系统主题色（默认），custom=指定颜色 */
  bannerColorMode?: 'theme' | 'custom';
  /** 指定颜色（#RRGGBB）；留空或非法值回退跟随主题色 */
  bannerColor?: string;
  /** 横幅右侧配图：统一上传通道落下的相对 fileHref（如 /common/2026-12/xxx.png），留空只有渐变底 */
  bannerImage?: string;
  /** 副标题文案；留空回落「日期 · 天气」。主标题文字不做配置项，固定渲染「{时段问候}，{当前登录用户} 👋」 */
  subtitleText?: string;
  /** 横幅文字颜色（#RRGGBB，主标题与副标题两行一起生效）；留空各用默认色，配图当背景时可改白色保证对比度 */
  titleColor?: string;
  /**
   * 统计卡片，按数组顺序对应四个槽位（默认＝待我办理 / 我已办理 / 我的申请 / 抄送给我）；
   * value 留空时该槽回落审批页对应 tab 的真实角标数；url 留空则该卡不可点击，填了就在预览态新窗口打开
   */
  stats?: Array<{ label?: string; value?: string; unit?: string; url?: string }>;
}

/** 文章列表配置 */
export interface ArticleListConfig extends BusinessComponentConfig {
  type: 'articleList';
  /** 文章列表 */
  articles?: Array<{
    id: string;
    title: string;
    source?: string;
    date?: string;
    views?: number;
    /** 跳转链接 */
    url?: string;
    /** 封面图 */
    cover?: string;
  }>;
  /** 每页显示数量 */
  pageSize?: number;
}

/** 搜索配置 */
export interface SearchConfig extends Omit<BusinessComponentConfig, 'style'> {
  type: 'search';
  /** 搜索分类 */
  categories?: Array<{ label: string; value: string }>;
  /** 占位符 */
  placeholder?: string;
  /** 搜索跳转地址（支持 {q} 占位符，未含则拼接 ?q=） */
  searchUrl?: string;
  /** 热门关键词 */
  hotKeywords?: string[];
  /** 按钮文案；false 隐藏按钮 */
  buttonText?: string | boolean;
  /** 2026-10-08 chenweihua：推荐关键词（design 字段名） */
  recommendKeywords?: string[];
  /** 2026-10-08 chenweihua：样式变体 1-6（design 搜索六款样式） */
  style?: string;
  /** 2026-10-08 chenweihua：按钮/边框主色，缺省回退主题色 */
  backgroundColor?: string;
}

/** 布局容器配置 */
export interface LayoutContainerConfig extends BusinessComponentConfig {
  type: 'layoutContainer';
  /** 菜单布局：left=左侧，top=顶部 */
  menuLayout?: 'left' | 'top';
  /** 菜单ID */
  menuId?: string;
  /** 导航菜单配置 */
  navMenu?: {
    showBrand?: boolean;
    brandLogoUrl?: string;
    brandTitle?: string;
    brandTitleFontSize?: number;
    mode?: 'vertical' | 'horizontal';
    collapse?: boolean;
    showIndicator?: boolean;
    indicatorStyle?: 'none' | 'line' | 'dot' | 'bar';
    indicatorColor?: string;
    activeBackgroundColor?: string;
    activeTextColor?: string;
    hoverBackgroundColor?: string;
    hoverTextColor?: string;
    fontSize?: number;
    fontWeight?: number;
    iconSize?: number;
    itemHeight?: number;
    itemGap?: number;
    borderRadius?: number;
    visibleCount?: number;
    topMenuAlign?: 'left' | 'center';
    defaultActive?: string;
    popupBackgroundColor?: string;
    showUserAvatar?: boolean;
    menuTrigger?: 'hover' | 'click';
    uniqueOpened?: boolean;
  };
  /** 区域背景 */
  headerBackground?: BackgroundConfig;
  asideBackground?: BackgroundConfig;
  mainBackground?: BackgroundConfig;
  footerBackground?: BackgroundConfig;
  /** 主区内边距 */
  mainPadding?: { top: number; right: number; bottom: number; left: number };
  /** 主区圆角 */
  mainBorderRadius?: number;
  /** 主区打开方式 */
  mainOpenMode?: OpenMode;
}

/** 背景配置 */
export interface BackgroundConfig {
  type?: 'solid' | 'gradient' | 'image';
  color?: string;
  gradient?: { from: string; to: string; angle?: number };
  imageUrl?: string;
}

/**
 * 20261009-chenweihua
 * 业务容器（businessContainer）内容类型 —— 对齐 design/editor BusinessContainer/SettingsContent.vue
 * 的 contentTypes 七类。容器自身不渲染内容，只决定「装什么」。
 */
export type BusinessContainerContentType = 'page' | 'menu' | 'carousel' | 'app' | 'folder' | 'articleList' | 'search';

/** 内容类型 → 子配置键：设置面板与画布渲染共用，杜绝两处硬编码漂移 */
export const BUSINESS_CONTAINER_CONFIG_KEYS: Record<BusinessContainerContentType, string> = {
  page: 'pageConfig',
  menu: 'menuConfig',
  carousel: 'carouselConfig',
  app: 'appConfig',
  folder: 'folderConfig',
  articleList: 'articleListConfig',
  search: 'searchConfig'
};

/** 内容类型选项（顺序与文案对齐 design SettingsContent） */
export const BUSINESS_CONTAINER_CONTENT_TYPES: Array<{ value: BusinessContainerContentType; label: string }> = [
  { value: 'page', label: '页面' },
  { value: 'menu', label: '菜单' },
  { value: 'carousel', label: '轮播图' },
  { value: 'app', label: '应用' },
  { value: 'folder', label: '文件夹' },
  { value: 'articleList', label: '文章列表' },
  { value: 'search', label: '搜索' }
];

/** 业务容器默认内容类型（design 缺省同为 page） */
export const DEFAULT_BUSINESS_CONTAINER_CONTENT_TYPE: BusinessContainerContentType = 'page';

/**
 * 业务容器配置
 * 对齐 design BusinessContainerData.businessConfig：具体参数按内容类型分桶保存，
 * 与旧设计器数据结构同构，迁移数据可直接回显。
 */
export interface BusinessContainerConfig extends BusinessComponentConfig {
  type: 'businessContainer';
  /** 容器内渲染什么 */
  contentType?: BusinessContainerContentType;
  pageConfig?: Record<string, unknown>;
  menuConfig?: Record<string, unknown>;
  carouselConfig?: Record<string, unknown>;
  appConfig?: Record<string, unknown>;
  folderConfig?: Record<string, unknown>;
  articleListConfig?: Record<string, unknown>;
  searchConfig?: Record<string, unknown>;
}

/** 页面配置 */
export interface PageConfig extends BusinessComponentConfig {
  type: 'page';
  /** 页面URL */
  url?: string;
  /** 是否使用iframe */
  useIframe?: boolean;
}

/** 菜单文字样式 */
export interface MenuTextStyleConfig {
  /** 字号/文字模式（default 跟随系统；hidden 隐藏文字，渲染透明色；custom 自定义） */
  mode?: 'default' | 'hidden' | 'custom';
  fontSize?: number;
  color?: string;
}

/** 菜单背景样式 */
export interface MenuBackgroundStyleConfig {
  /** 背景模式：default 跟随系统 / hidden 透明 / custom 自定义 */
  mode?: 'default' | 'hidden' | 'custom';
  type?: 'solid' | 'gradient';
  color?: string;
  gradientStart?: string;
  gradientEnd?: string;
  gradientDirection?: 'leftToRight' | 'rightToLeft' | 'topToBottom' | 'bottomToTop';
}

/** 菜单分级样式（一级/二级/三级） */
export interface MenuLevelStyleConfig {
  defaultBackground?: MenuBackgroundStyleConfig;
  defaultTextStyle?: MenuTextStyleConfig;
  selectedBackground?: MenuBackgroundStyleConfig;
  selectedTextStyle?: MenuTextStyleConfig;
  /** 选中指示条颜色 */
  indicatorColor?: string;
}

/** 左侧菜单收起/展开配置 */
export interface LeftMenuConfigType {
  /** 默认状态 */
  defaultState?: 'collapsed' | 'expanded';
  /** 显示应用宫格 */
  showApp?: boolean;
  /** 应用打开地址 */
  appUrl?: string;
  /** 应用图标颜色 */
  appIconColor?: string;
  /** 应用弹窗尺寸 */
  windowSize?: {
    mode?: 'default' | 'custom';
    width?: number;
    widthUnit?: 'px' | '%';
    height?: number;
    heightUnit?: 'px' | '%';
  };
}

/** 菜单项高度配置 */
export interface MenuItemHeightConfigType {
  mode?: 'default' | 'custom';
  value?: number;
}

/** 菜单配置 */
export interface MenuConfig extends BusinessComponentConfig {
  type: 'menu';
  /** 菜单模式（新版字段） */
  mode?: 'left' | 'top';
  /** 菜单布局（旧版字段，兼容迁移数据） */
  layout?: 'left' | 'top';
  /** 菜单数据（静态，未绑定 menuId 时使用） */
  items?: MenuItem[];
  /** 后端菜单套 ID（取 getMenuType 的 idStr；绑定后从 /fe/sys/menu/getMenuByMenuType 加载节点） */
  menuId?: string;
  /** 显示用户信息区（头像/姓名/退出） */
  showAvatar?: boolean;
  /** 显示搜索过滤框 */
  showSearch?: boolean;
  /** 菜单名称（未配置 Logo 时展示） */
  menuName?: string;
  /** 顶部菜单对齐方式 */
  menuAlign?: 'left' | 'center';
  /** 左侧菜单收起/展开与应用宫格配置 */
  leftMenuConfig?: LeftMenuConfigType;
  /** 是否显示 Logo */
  showLogo?: boolean;
  /** Logo 图片地址 */
  logoUrl?: string;
  /** Logo 文字 */
  logoText?: string;
  /** Logo 文字颜色 */
  logoTextColor?: string;
  /** Logo 文字字号 */
  logoTextSize?: number;
  /** Logo 宽度 */
  logoWidth?: number;
  /** Logo 高度 */
  logoHeight?: number;
  /** 默认文字样式（全局兜底） */
  defaultTextStyle?: MenuTextStyleConfig;
  /** 选中文字样式（全局兜底） */
  selectedTextStyle?: MenuTextStyleConfig;
  /** 选中指示条颜色（全局兜底） */
  selectedIndicatorColor?: string;
  /** 菜单项高度 */
  menuItemHeight?: MenuItemHeightConfigType;
  /** 默认背景（全局兜底） */
  defaultBackground?: MenuBackgroundStyleConfig;
  /** 选中背景（全局兜底） */
  selectedBackground?: MenuBackgroundStyleConfig;
  /** 内容容器 ID（二级菜单挂载位置） */
  contentContainerId?: string;
  /** 一级菜单样式 */
  level1Style?: MenuLevelStyleConfig;
  /** 二级菜单样式 */
  level2Style?: MenuLevelStyleConfig;
  /** 三级菜单样式 */
  level3Style?: MenuLevelStyleConfig;
}

/** 菜单配置默认值：渲染层与设置面板共用，杜绝硬编码双契约 */
export const DEFAULT_MENU_CONFIG = {
  mode: 'left' as const,
  menuAlign: 'left' as const,
  showLogo: true,
  showAvatar: false,
  showSearch: false,
  logoTextColor: '#007AFF',
  logoTextSize: 16,
  logoWidth: 28,
  logoHeight: 28,
  defaultTextStyle: { mode: 'default' as const, fontSize: 14, color: '#666' },
  selectedTextStyle: { mode: 'default' as const, fontSize: 14, color: '#007AFF' },
  defaultBackground: { mode: 'default' as const, type: 'solid' as const, color: '#ffffff' },
  selectedBackground: { mode: 'default' as const, type: 'solid' as const, color: '#ffffff' },
  selectedIndicatorColor: '#007AFF',
  /**
   * 20261216-chenweihua：value 40 → 32。
   * mode='default' 时渲染层走 CSS 的默认行高（一级/二级/三级/下拉项统一 32px），
   * value 只是切到「自定义」档时的预填值，与默认档取同一个数，切档不会造成行高突变。
   */
  menuItemHeight: { mode: 'default' as const, value: 32 },
  leftMenuConfig: {
    defaultState: 'expanded' as const,
    showApp: false,
    appUrl: '',
    appIconColor: '#666666',
    windowSize: { mode: 'default' as const, width: 80, widthUnit: '%' as const, height: 80, heightUnit: '%' as const }
  }
} satisfies Required<
  Pick<
    MenuConfig,
    | 'mode'
    | 'menuAlign'
    | 'showLogo'
    | 'showAvatar'
    | 'showSearch'
    | 'logoTextColor'
    | 'logoTextSize'
    | 'logoWidth'
    | 'logoHeight'
  >
> &
  Record<string, unknown>;

/** 菜单项 */
export interface MenuItem {
  id: string;
  name: string;
  icon?: string;
  url?: string;
  /** 角标（如未读数） */
  badge?: string | number;
  children?: MenuItem[];
}

/** 办事通节点配置：直接复用渲染层契约（useBanShiTong.ts），单一事实源，杜绝双契约漂移 */
export interface BanShiTongConfig extends BusinessComponentConfig {
  type: 'banShiTong';
  /** 渲染层全部配置键（浅层可选展开，嵌套类型原样引用） */
  logoUrl?: BanShiTongRenderConfig['logoUrl'];
  systemName?: BanShiTongRenderConfig['systemName'];
  platformName?: BanShiTongRenderConfig['platformName'];
  slogan?: BanShiTongRenderConfig['slogan'];
  intro?: BanShiTongRenderConfig['intro'];
  sloganColor?: BanShiTongRenderConfig['sloganColor'];
  introColor?: BanShiTongRenderConfig['introColor'];
  searchPlaceholder?: BanShiTongRenderConfig['searchPlaceholder'];
  searchInputColor?: BanShiTongRenderConfig['searchInputColor'];
  searchPlaceholderColor?: BanShiTongRenderConfig['searchPlaceholderColor'];
  hotTagsLabel?: BanShiTongRenderConfig['hotTagsLabel'];
  hotTagsLabelColor?: BanShiTongRenderConfig['hotTagsLabelColor'];
  hotTagColor?: BanShiTongRenderConfig['hotTagColor'];
  heroBackground?: BanShiTongHeroBackground;
  themeCategory?: BanShiTongRenderConfig['themeCategory'];
  hotMatters?: BanShiTongRenderConfig['hotMatters'];
  integrated?: BanShiTongRenderConfig['integrated'];
  hotMattersMoreText?: BanShiTongRenderConfig['hotMattersMoreText'];
  hotMattersMoreColor?: BanShiTongRenderConfig['hotMattersMoreColor'];
  hotMattersMoreUrl?: BanShiTongRenderConfig['hotMattersMoreUrl'];
  hotAppsMode?: BanShiTongRenderConfig['hotAppsMode'];
  hotAppIds?: BanShiTongRenderConfig['hotAppIds'];
  contentBackground?: BanShiTongRenderConfig['contentBackground'];
  showFooter?: BanShiTongRenderConfig['showFooter'];
  footer?: BanShiTongFooterConfig;
  progressQueryLabel?: BanShiTongRenderConfig['progressQueryLabel'];
  progressQueryLabelColor?: BanShiTongRenderConfig['progressQueryLabelColor'];
  progressQueryPlaceholder?: BanShiTongRenderConfig['progressQueryPlaceholder'];
  progressQueryPlaceholderColor?: BanShiTongRenderConfig['progressQueryPlaceholderColor'];
  progressQueryButtonText?: BanShiTongRenderConfig['progressQueryButtonText'];
  dynamicStats?: BanShiTongRenderConfig['dynamicStats'];
}

/** 通讯录配置 */
export interface AddressBookConfig extends BusinessComponentConfig {
  type: 'addressBook' | 'addressBook2' | 'addressBook3';
  /** 联系人列表 */
  contacts?: Array<{
    id: string;
    name: string;
    avatar?: string;
    position?: string;
    department?: string;
    phone?: string;
    email?: string;
    online?: boolean;
  }>;
  /** 部门列表 */
  departments?: Array<{
    id: string;
    name: string;
    count?: number;
    parentId?: string;
  }>;
  /** 每页条数。0 是合法值（不分页），故不可用 || 兜底，否则 0 会被顶成默认值。 */
  pageSize?: number;
}

/** 政务服务导航配置 */
export interface AffairsPlatformNavConfig extends BusinessComponentConfig {
  type: 'affairsPlatformNav';
  /** 热门服务 */
  hotServices?: Array<{
    id: string;
    name: string;
    icon?: string;
    url?: string;
  }>;
  /** 推荐专题 */
  topics?: Array<{
    id: string;
    name: string;
    icon?: string;
    url?: string;
  }>;
  /** 最新公告 */
  notices?: Array<{
    id: string;
    title: string;
    date?: string;
  }>;
}

/** 政务专题配置 */
export interface AffairsTopicConfig extends BusinessComponentConfig {
  type: 'affairsTopic';
  /** 专题列表 */
  topics?: Array<{
    id: string;
    name: string;
    tag?: string;
    url?: string;
  }>;
}

/** 联合类型：所有业务组件配置 */
export type BusinessConfig =
  | UserInfoConfig
  | QuickAppConfig
  | CarouselConfig
  | AppConfig
  | FolderConfig
  | ArticleListConfig
  | SearchConfig
  | LayoutContainerConfig
  | PageConfig
  | MenuConfig
  | BanShiTongConfig
  | AddressBookConfig
  | AffairsPlatformNavConfig
  | AffairsTopicConfig
  | LoginPageConfig
  | AffairsHallConfig
  | AppsHubConfig
  | BusinessComponentConfig;
