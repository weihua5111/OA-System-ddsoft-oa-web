/**
 * 业务容器类型定义 - 默认值与工厂函数
 * @description 高性能设计：使用轻量级接口，避免深层嵌套
 */
import type {
  AppConfig,
  ArticleFilter,
  ArticleListConfig,
  BanShiTongConfig,
  BanShiTongFooterConfig,
  BanShiTongFooterLink,
  BanShiTongHeroBackground,
  BanShiTongHeroCustomColors,
  BorderRadiusConfig,
  BorderSideConfig,
  BusinessConfig,
  BusinessContainerData,
  CarouselConfig,
  CarouselImage,
  FolderConfig,
  FolderItem,
  LayoutContainerConfig,
  LayoutMainPadding,
  LayoutNavMenuConfig,
  LayoutRegionBackground,
  LeftMenuConfig,
  MenuBackgroundStyle,
  MenuConfig,
  MenuLevelStyle,
  MenuTextStyle,
  PageConfig,
  PrimaryFolder,
  SearchConfig,
  TitleBorderConfig,
  TitleBorderRadiusConfig,
  TitleConfig,
  TitleIconStyle,
  TitleTextStyle,
  WorkbenchComponentConfig
} from './businessContainer.config';

const defaultBorderRadius: BorderRadiusConfig = {
  topLeft: 0,
  topRight: 0,
  bottomLeft: 0,
  bottomRight: 0,
  linked: true
};

const defaultPageConfig: PageConfig = {
  primary: { mode: 'page', pageId: '', url: '' }
};

const defaultMenuTextStyle: MenuTextStyle = {
  mode: 'custom',
  fontSize: 14,
  color: '#333333'
};

const defaultMenuBackgroundStyle: MenuBackgroundStyle = {
  mode: 'custom',
  type: 'gradient',
  color: '#ffffff',
  gradientStart: '#ffffff',
  gradientEnd: '#007AFF',
  gradientDirection: 'leftToRight'
};

const defaultLevel1Style: MenuLevelStyle = {
  defaultBackground: { ...defaultMenuBackgroundStyle, mode: 'default' },
  defaultTextStyle: { ...defaultMenuTextStyle, mode: 'default' },
  selectedBackground: { ...defaultMenuBackgroundStyle, mode: 'default' },
  selectedTextStyle: { ...defaultMenuTextStyle, mode: 'default' },
  indicatorColor: ''
};

const defaultLevel2Style: MenuLevelStyle = { ...defaultLevel1Style };
const defaultLevel3Style: MenuLevelStyle = { ...defaultLevel1Style };

const defaultLeftMenuConfig: LeftMenuConfig = {
  defaultState: 'expanded',
  showApp: false,
  appUrl: '',
  appIconColor: '#666666',
  windowSize: { mode: 'default', width: 800, widthUnit: 'px', height: 600, heightUnit: 'px' }
};

const defaultMenuConfig: MenuConfig = {
  menuId: '',
  menuName: '',
  showSearch: false,
  showAvatar: false,
  layout: 'left',
  menuAlign: 'left',
  leftMenuConfig: defaultLeftMenuConfig,
  showLogo: true,
  logoUrl: '',
  logoText: '',
  logoTextColor: '#007AFF',
  logoTextSize: 16,
  logoWidth: 28,
  logoHeight: 28,
  defaultTextStyle: { ...defaultMenuTextStyle },
  selectedTextStyle: { ...defaultMenuTextStyle, color: '#007AFF' },
  selectedIndicatorColor: '#007AFF',
  menuItemHeight: { mode: 'default', value: 41 },
  defaultBackground: { ...defaultMenuBackgroundStyle, gradientEnd: '#ffffff' },
  selectedBackground: defaultMenuBackgroundStyle,
  contentContainerId: '',
  level1Style: { ...defaultLevel1Style },
  level2Style: { ...defaultLevel2Style },
  level3Style: { ...defaultLevel3Style }
};

const defaultCarouselConfig: CarouselConfig = {
  styleId: '1',
  addMode: 'direct',
  images: [],
  selectedImageId: '',
  gridColumns: 5,
  playSettings: { autoPlay: true, displayTime: 4.0, transitionSpeed: 0.8 }
};

const defaultAppConfig: AppConfig = {
  source: 'custom',
  categoryIds: [],
  appIds: [],
  customApps: [],
  styleId: 'style1',
  itemsPerRow: 5
};

const defaultFolderConfig: FolderConfig = {
  source: 'local',
  folderIds: [],
  localFolders: [],
  layout: { columns: 3, rows: 4, gap: 12 }
};

/** 20260914-chenweihua-布局容器 NavMenu 默认值（对齐 Element Menu；顶栏默认底边线） */
const defaultLayoutNavMenuConfig: LayoutNavMenuConfig = {
  mode: 'horizontal',
  collapse: false,
  // 20260914-chenweihua-默认透明，露出顶栏/侧栏区域背景；用户可再设菜单条颜色
  backgroundColor: 'transparent',
  textColor: '#303133',
  activeTextColor: '#409EFF',
  activeBackgroundColor: '#ecf5ff',
  hoverTextColor: '#409EFF',
  hoverBackgroundColor: '#f5f7fa',
  fontSize: 14,
  fontWeight: 400,
  iconSize: 16,
  borderRadius: 0,
  // 20260914-chenweihua-指示条默认开；关则走 Element 默认选中底边
  showIndicator: true,
  indicatorStyle: 'underline',
  indicatorColor: '#409EFF',
  popupBackgroundColor: '#ffffff',
  itemHeight: 56,
  itemGap: 0,
  uniqueOpened: false,
  menuTrigger: 'hover',
  collapseTransition: true,
  router: false,
  defaultActive: '',
  // 20260914-chenweihua-溢出与品牌
  visibleCount: 0,
  moreIconUrl: '',
  moreStyle: 'normal',
  showBrand: false,
  brandLogoUrl: '',
  brandTitle: '',
  brandTitleColor: '#303133',
  brandTitleFontSize: 16,
  // 20260914-chenweihua-用户头像区默认关
  showUserAvatar: false,
  topMenuAlign: 'left'
};

/** 20260914-chenweihua-布局容器区域背景默认：纯白 */
const defaultLayoutRegionBackground = (): LayoutRegionBackground => ({
  type: 'color',
  color: '#ffffff',
  gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  image: '',
  repeat: 'no-repeat',
  size: 'cover',
  position: 'center'
});

/** 20260914-chenweihua-主区边距默认 0 */
const defaultLayoutMainPadding = (): LayoutMainPadding => ({
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  linked: true
});

/** 20260914-chenweihua-布局容器默认配置 */
const defaultLayoutContainerConfig: LayoutContainerConfig = {
  menuId: '',
  menuName: '',
  menuLayout: 'top',
  mainOpenMode: 'auto',
  showFooter: true,
  footerText: '版权所有',
  footerUrl: '',
  direction: 'vertical',
  headerHeight: '60px',
  asideWidth: '200px',
  footerHeight: '60px',
  showHeader: true,
  showAside: true,
  navMenu: { ...defaultLayoutNavMenuConfig },
  headerBackground: defaultLayoutRegionBackground(),
  asideBackground: defaultLayoutRegionBackground(),
  mainBackground: defaultLayoutRegionBackground(),
  footerBackground: defaultLayoutRegionBackground(),
  mainPadding: defaultLayoutMainPadding(),
  // 20260914-chenweihua-主区内容圆角默认 0
  mainBorderRadius: 0
};

/** 20260915-chenweihua-自定义渐变默认五色（对齐政务蓝结构） */
const defaultBanShiTongHeroCustomColors: BanShiTongHeroCustomColors = {
  radialTop: '#7c60ff',
  radialBottom: '#e0a84c',
  linearStart: '#007eff',
  linearMid: '#004aff',
  linearEnd: '#0066ff'
};

/** 20260915-chenweihua-办事通首屏背景默认：政务蓝预设 */
const defaultBanShiTongHeroBackground: BanShiTongHeroBackground = {
  type: 'preset',
  presetId: 'blue',
  color: '#004aff',
  customColors: { ...defaultBanShiTongHeroCustomColors },
  imageUrl: ''
};

/** 20260915-chenweihua-办事通页脚默认 */
const defaultBanShiTongFooterConfig: BanShiTongFooterConfig = {
  background: '#171824',
  desc: '高效办成一件事。统一入口汇聚办事事项，让数据多跑路、群众少跑腿。',
  quickTitle: '快捷入口',
  quickLinks: [
    { id: 'q1', label: '高频事项', url: '', anchor: 'hot' },
    { id: 'q2', label: '一件事集成办', url: '', anchor: 'things' },
    { id: 'q3', label: '办件进度查询', url: '', anchor: 'track' }
  ],
  supportTitle: '支持',
  supportLinks: [
    { id: 's1', label: '帮助中心', url: '', anchor: '' },
    { id: 's2', label: '常见问题', url: '', anchor: '' }
  ],
  hotlineLabel: '服务热线（工作日 8:30-17:30）',
  hotlineNumber: '400-600-2026',
  brandColor: '#FFFFFF',
  descColor: 'rgba(255,255,255,0.55)',
  colTitleColor: '#FFFFFF',
  linkColor: 'rgba(255,255,255,0.65)',
  hotlineLabelColor: 'rgba(255,255,255,0.85)',
  hotlineNumberColor: '#FFFFFF'
};

/** 20260915-chenweihua-区块文案默认色（对齐内容区 ink / accent） */
const defaultBanShiTongSectionColors = {
  tagColor: '#4A33B8',
  titleColor: '#1A1B23',
  introColor: '#5E6370'
};

/** 20260915-chenweihua-办事通默认配置（文案对齐参考页，应用列表本期模拟） */
const defaultBanShiTongConfig: BanShiTongConfig = {
  logoUrl: '',
  systemName: '办事通',
  platformName: '一体化在线办事服务平台',
  slogan: '高效办成一件事',
  intro:
    '按事项直接搜索办理，覆盖个人与法人高频服务。材料一次提交、进度全程可查、办结即时评价，让数据多跑路、群众少跑腿。',
  sloganColor: '#FFFFFF',
  introColor: 'rgba(255,255,255,0.72)',
  searchPlaceholder: '输入事项名称，如「社保卡申领」',
  searchInputColor: '#FFFFFF',
  searchPlaceholderColor: 'rgba(255,255,255,0.45)',
  hotTagsLabel: '热门：',
  hotTagsLabelColor: 'rgba(255,255,255,0.5)',
  hotTagColor: 'rgba(255,255,255,0.8)',
  heroBackground: { ...defaultBanShiTongHeroBackground },
  hotAppsMode: 'recent',
  hotAppIds: [],
  themeCategory: {
    tag: '主题分类',
    title: '按主题找事项',
    intro: '不必知道归哪个部门，按事情本身找入口，跨部门事项也能一次办成。',
    appIds: [],
    ...defaultBanShiTongSectionColors
  },
  hotMatters: {
    tag: '高频事项',
    title: '大家都在办',
    intro: '按近 30 天办件量排行，承诺时限内办结，进度实时同步。',
    appIds: [],
    ...defaultBanShiTongSectionColors
  },
  integrated: {
    tag: '集成办',
    title: '一件事，一次办成',
    intro: '跨部门关联事项整合为「一件事」，一套材料、一次告知、一表申请、一次办结。',
    appIds: [],
    ...defaultBanShiTongSectionColors
  },
  hotMattersMoreText: '查看全部事项',
  hotMattersMoreColor: '#4A33B8',
  hotMattersMoreUrl: '',
  contentBackground: '#FAF9F6',
  showFooter: true,
  footer: {
    ...defaultBanShiTongFooterConfig,
    quickLinks: defaultBanShiTongFooterConfig.quickLinks.map(l => ({ ...l })),
    supportLinks: defaultBanShiTongFooterConfig.supportLinks.map(l => ({ ...l }))
  },
  progressQueryLabel: '办件进度查询',
  progressQueryLabelColor: '#1A1B23',
  progressQueryPlaceholder: '请输入办件编号，如 BM202609140001',
  progressQueryPlaceholderColor: '#969BA8',
  progressQueryButtonText: '查询进度',
  dynamicStats: [
    { id: '1', name: '事项在线办', apiUrl: '', fallbackValue: '1,200+' },
    { id: '2', name: '网上办件率', apiUrl: '', fallbackValue: '80%+' },
    { id: '3', name: '群众好评率', apiUrl: '', fallbackValue: '96.4%' },
    { id: '4', name: '平均办结时长', apiUrl: '', fallbackValue: '3.2天' }
  ]
};

const defaultArticleListConfig: ArticleListConfig = {
  filters: [],
  showDivider: true,
  dividerStyle: 'dashed',
  dividerColor: '#f0f0f0',
  dividerWidth: 1,
  pageSize: 10
};

const defaultSearchConfig: SearchConfig = {
  styleId: '1',
  backgroundColor: '#ffffff',
  placeholder: '请输入您要办理的事项',
  buttonText: '搜索',
  searchType: 'precise',
  recommendKeywords: ['社会保险', '工作居住证', '不动产', '公积金', '市内迁移']
};

/**
 * 工作台卡片组件默认配置（与 /wecom/workbench 工作台默认卡片配置对齐）。
 * 使用工厂函数返回独立副本，避免外部改动污染共享默认值。
 */
const defaultWorkbenchComponentConfig: () => WorkbenchComponentConfig = () => ({
  carouselId: null,
  bannerColorMode: 'theme',
  bannerColor: '#0E42D2',
  // 默认数据源（与工作台一致：全部/人事系统/ERP/财务）
  statSources: [
    { id: 'all', name: '全部', enabled: true },
    { id: 'hr', name: '人事系统', enabled: true },
    { id: 'erp', name: 'ERP', enabled: true },
    { id: 'finance', name: '财务', enabled: true }
  ],
  noticeCarouselId: null,
  // 信息栏目默认展示：通知公告 + 重要信息
  noticeColumns: ['notice', 'important'],
  // 常用入口默认全选
  quickApps: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  // 系统应用默认空数组 = 展示全部分类
  appCategoryIds: [],
  // 常用资料默认全选
  materials: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
  // 常用资料默认列表视图
  materialView: 'list'
});

const defaultBusinessConfig: BusinessConfig = {
  contentType: 'page',
  pageConfig: defaultPageConfig,
  menuConfig: defaultMenuConfig,
  carouselConfig: defaultCarouselConfig,
  appConfig: defaultAppConfig,
  folderConfig: defaultFolderConfig,
  articleListConfig: defaultArticleListConfig,
  searchConfig: defaultSearchConfig,
  workbenchConfig: defaultWorkbenchComponentConfig(),
  layoutContainerConfig: { ...defaultLayoutContainerConfig },
  // 20260915-chenweihua-办事通
  banShiTongConfig: structuredClone(defaultBanShiTongConfig)
};

const defaultTitleTextStyle: TitleTextStyle = {
  mode: 'default',
  fontSize: 14,
  color: '#333333'
};

const defaultTitleIconStyle: TitleIconStyle = { mode: 'default', image: '' };

const defaultBorderSideConfig: BorderSideConfig = {
  enabled: true,
  style: 'solid',
  color: '#BBBBBB',
  width: 1
};

const defaultTitleBorderConfig: TitleBorderConfig = {
  enabled: false,
  mode: 'all',
  style: 'solid',
  color: '#BBBBBB',
  width: 1,
  top: { ...defaultBorderSideConfig },
  right: { ...defaultBorderSideConfig },
  bottom: { ...defaultBorderSideConfig },
  left: { ...defaultBorderSideConfig }
};

const defaultTitleBorderRadiusConfig: TitleBorderRadiusConfig = {
  enabled: false,
  topLeft: 0,
  topRight: 0,
  linked: true
};

const defaultTitleConfig: TitleConfig = {
  enabled: true,
  title: '我是标题',
  showBuiltinTitle: false,
  builtinTitle: '',
  builtinMore: {
    enabled: false,
    text: '更多',
    url: '',
    openMode: 'newWindow',
    modalSize: { sizeMode: 'default', width: 800, height: 600 }
  },
  titleText: { ...defaultTitleTextStyle },
  height: { mode: 'default', value: 41 },
  background: { mode: 'default', type: 'color', color: '#ffffff' },
  border: { ...defaultTitleBorderConfig },
  borderRadius: { ...defaultTitleBorderRadiusConfig },
  icon: { ...defaultTitleIconStyle },
  more: {
    enabled: false,
    text: { ...defaultTitleTextStyle },
    icon: { ...defaultTitleIconStyle },
    url: '',
    openMode: 'newWindow',
    modalSize: { sizeMode: 'default', width: 800, widthUnit: 'px', height: 800, heightUnit: 'px' }
  }
};

const defaultBusinessContainerData: BusinessContainerData = {
  displayName: '业务容器',
  borderRadius: { ...defaultBorderRadius },
  businessConfig: { ...defaultBusinessConfig },
  titleConfig: { ...defaultTitleConfig }
};

let businessContainerCounter = 0;

export function createBusinessContainerData(): BusinessContainerData {
  businessContainerCounter++;
  const data = structuredClone(defaultBusinessContainerData);
  data.displayName = `业务容器${businessContainerCounter}`;
  return data;
}

export function createPrimaryFolder(id: string, name: string = ''): PrimaryFolder {
  return { id, name, secondaryFolderName: '', items: [] };
}

export function createFolderItem(
  id: string,
  name: string,
  type: 'folder' | 'file' = 'file',
  url: string = ''
): FolderItem {
  return { id, name, type, icon: '', size: 0, modifiedTime: new Date().toISOString(), url };
}

export function createCarouselImage(id: string, url: string = ''): CarouselImage {
  return { id, url, showDescription: true, openMode: 'new', link: '', description: '' };
}

export function createArticleFilter(id: string): ArticleFilter {
  return { id, columnId: '', typeId: '' };
}

export {
  defaultBorderRadius,
  defaultPageConfig,
  defaultMenuTextStyle,
  defaultMenuBackgroundStyle,
  defaultLevel1Style,
  defaultLevel2Style,
  defaultLevel3Style,
  defaultLeftMenuConfig,
  defaultMenuConfig,
  defaultCarouselConfig,
  defaultAppConfig,
  defaultFolderConfig,
  defaultLayoutNavMenuConfig,
  defaultLayoutRegionBackground,
  defaultLayoutMainPadding,
  defaultLayoutContainerConfig,
  defaultBanShiTongConfig,
  defaultBanShiTongHeroBackground,
  defaultBanShiTongHeroCustomColors,
  defaultBanShiTongFooterConfig,
  defaultArticleListConfig,
  defaultSearchConfig,
  defaultWorkbenchComponentConfig,
  defaultBusinessConfig,
  defaultTitleTextStyle,
  defaultTitleIconStyle,
  defaultBorderSideConfig,
  defaultTitleBorderConfig,
  defaultTitleBorderRadiusConfig,
  defaultTitleConfig,
  defaultBusinessContainerData
};
