/**
 * 业务容器类型定义 - 统一导出入口
 * @description 高性能设计：使用轻量级接口，避免深层嵌套
 *
 * 拆分说明（20260429）：
 * - businessContainer.types.ts: 枚举 + 基础类型
 * - businessContainer.config.ts: 所有接口定义
 * - businessContainer.defaults.ts: 默认值 + 工厂函数
 * - 本文件: 统一导出入口
 */

export type { BusinessContentType, DisplayMode, OpenMode } from './businessContainer.types';

export type {
  BorderRadiusConfig,
  PageLinkConfig,
  PageConfig,
  MenuTextStyle,
  MenuBackgroundStyle,
  MenuLevelStyle,
  LeftMenuConfig,
  MenuItemHeightConfig,
  MenuConfig,
  MenuItem,
  CarouselImage,
  CarouselConfig,
  AppItem,
  AppConfig,
  FolderItem,
  PrimaryFolder,
  FolderConfig,
  LayoutContainerConfig,
  LayoutMainOpenMode,
  LayoutMainPadding,
  LayoutNavMenuConfig,
  LayoutNavIndicatorStyle,
  LayoutNavMoreStyle,
  LayoutRegionBackground,
  LayoutBgType,
  LayoutBgRepeat,
  LayoutBgSize,
  BanShiTongConfig,
  BanShiTongSectionConfig,
  BanShiTongDynamicStat,
  BanShiTongHeroBackground,
  BanShiTongHeroBgType,
  BanShiTongHeroCustomColors,
  BanShiTongFooterConfig,
  BanShiTongFooterLink,
  ArticleFilter,
  ArticleListConfig,
  SearchConfig,
  BusinessConfig,
  WorkbenchComponentConfig,
  TitleTextStyle,
  TitleBackgroundStyle,
  TitleIconStyle,
  BorderSideConfig,
  TitleBorderConfig,
  ModalSizeConfig,
  TitleMoreConfig,
  TitleBorderRadiusConfig,
  BuiltinMoreConfig,
  TitleConfig,
  BusinessContainerData
} from './businessContainer.config';

export {
  LAYOUT_TOP_INDICATOR_STYLES,
  LAYOUT_LEFT_INDICATOR_STYLES,
  resolveLayoutIndicatorStyle,
  BAN_SHI_TONG_HERO_BG_PRESETS,
  resolveBanShiTongHeroBgStyle,
  buildBanShiTongCustomHeroBgCss,
  banShiTongHexToRgba
} from './businessContainer.config';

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
  defaultBusinessContainerData,
  createBusinessContainerData,
  createPrimaryFolder,
  createFolderItem,
  createCarouselImage,
  createArticleFilter
} from './businessContainer.defaults';
