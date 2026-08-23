/**
 * Naive UI 主题配置 - IM模块样式对齐
 *
 * 用于定制 Naive UI 组件样式，使其与j前端 Ant Design Vue 样式保持一致
 *
 * @author chenweihua
 * @date 2026-04-26
 */

// ==================== 类型定义 ====================

/** Naive UI 主题配置类型 */
export interface ThemeConfig {
  common: CommonThemeVars;
  components?: Record<string, Record<string, string>>;
}

// ==================== Ant Design Vue 颜色常量 ====================

/** 与j前端一致的字体颜色 */
const FONT_COLORS = {
  /** 主要文字 */
  primaryText: '#000000e6',
  /** 次要文字 */
  secondaryText: '#00000073',
  /** 占位文字 */
  placeholderText: '#00000040',
  /** 禁用文字 */
  disabledText: '#00000040',
};

/** 与j前端一致的边框颜色 */
const BORDER_COLORS = {
  /** 边框 */
  border: '#f3f3f3',
  /** 分隔线 */
  divider: '#f3f3f3',
};

/** 与j前端一致的主题色 */
const BRAND_COLORS = {
  /** 主色 - Ant Design 蓝 */
  primary: '#0188fb',
  /** 主色hover */
  primaryHover: '#1890ff',
  /** 成功色 */
  success: '#67C23A',
  /** 警告色 */
  warning: '#E6A23C',
  /** 危险色 */
  error: '#F56C6C',
  /** 信息色 */
  info: '#909399',
};

// ==================== Naive UI 主题变量配置 ====================

/**
 * Naive UI 公共主题变量 - 与 Ant Design Vue 样式对齐
 */
export const commonThemeVars = {
  // ===== 基础颜色 =====
  primaryColor: BRAND_COLORS.primary,
  primaryColorHover: BRAND_COLORS.primaryHover,
  primaryColorPressed: '#096dd9',
  primaryColorSuppl: '#1890ff',

  successColor: BRAND_COLORS.success,
  successColorHover: '#85ce61',
  successColorPressed: '#5daf34',
  successColorSuppl: '#67C23A',

  warningColor: BRAND_COLORS.warning,
  warningColorHover: '#ebb563',
  warningColorPressed: '#cf9236',
  warningColorSuppl: '#E6A23C',

  errorColor: BRAND_COLORS.error,
  errorColorHover: '#f78989',
  errorColorPressed: '#dd6161',
  errorColorSuppl: '#F56C6C',

  infoColor: BRAND_COLORS.info,
  infoColorHover: '#a6a9ad',
  infoColorPressed: '#82848a',
  infoColorSuppl: '#909399',

  // ===== 文字颜色 =====
  textColorBase: FONT_COLORS.primaryText,
  textColor1: FONT_COLORS.primaryText,
  textColor2: FONT_COLORS.secondaryText,
  textColor3: FONT_COLORS.placeholderText,
  textColorDisabled: FONT_COLORS.disabledText,

  // ===== 边框和阴影 =====
  borderColor: BORDER_COLORS.border,
  borderColorBase: '#d9d9d9',
  dividerColor: BORDER_COLORS.divider,
  borderRadius: '4px',
  borderRadiusSmall: '2px',

  // ===== 背景颜色 =====
  bodyColor: '#ffffff',
  cardColor: '#ffffff',
  modalColor: '#ffffff',
  popoverColor: '#ffffff',
  tableColor: '#ffffff',
  tableHeaderColor: '#fafafa',
  tableColorHover: '#f5f5f5',
  tableColorStriped: '#fafafa',

  // ===== 高度 =====
  height: '32px',
  heightMini: '24px',
  heightSmall: '28px',
  heightMedium: '36px',
  heightLarge: '40px',
  heightHuge: '48px',

  // ===== 字体 =====
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontSizeMini: '12px',
  fontSizeTiny: '12px',
  fontSizeSmall: '12px',
  fontSizeMedium: '14px',
  fontSizeLarge: '14px',
  fontSizeHuge: '16px',

  // ===== 图标 =====
  iconColor: FONT_COLORS.secondaryText,
  iconColorHover: FONT_COLORS.primaryText,

  // ===== 滚动条 =====
  scrollbarColor: 'rgba(0, 0, 0, 0.25)',
  scrollbarColorHover: 'rgba(0, 0, 0, 0.4)',
  scrollbarWidth: '8px',
  scrollbarHeight: '8px',
  scrollbarBorderRadius: '4px',
};

// ==================== Tab 组件样式配置 ====================

/**
 * Tab 组件样式 - 对齐 Ant Design Tabs
 */
export const tabThemeOverrides = {
  // Tab 栏高度
  tabHeight: '40px',
  // Tab 字体大小
  tabFontSizeMedium: '14px',
  // Tab 内边距
  tabPaddingHorizontalMedium: '16px',
  // Tab 垂直内边距
  tabPaddingVerticalMedium: '8px',
  // Tab 间距
  tabGapMedium: '20px',
  // 下划线高度
  barColor: 'transparent',
  // 激活态下划线颜色
  colorActive: BRAND_COLORS.primary,
  // 激活态文字颜色
  textColorActive: BRAND_COLORS.primary,
  // 悬停态文字颜色
  textColorHover: BRAND_COLORS.primaryHover,
  // 普通态文字颜色
  textColorLine: FONT_COLORS.primaryText,
  // 下划线激活态高度
  barHeight: '2px',
  // 下划线悬停态高度
  barHeightHover: '2px',
};

// ==================== Badge 组件样式配置 ====================

/**
 * Badge 组件样式 - 对齐 Ant Design Badge
 */
export const badgeThemeOverrides = {
  // 徽章字体大小
  fontSize: '12px',
  // 徽章高度
  height: '16px',
  // 徽章最小宽度
  minWidth: '16px',
  // 徽章内边距
  padding: '0 4px',
  // 徽章圆角
  borderRadius: '8px',
  // 徽章颜色
  color: BRAND_COLORS.error,
  // 徽章背景色（幽灵模式下）
  colorPopover: BRAND_COLORS.error,
};

// ==================== Avatar 组件样式配置 ====================

/**
 * Avatar 组件样式 - 对齐 Ant Design Avatar
 */
export const avatarThemeOverrides = {
  // 大尺寸
  sizeLarge: '40px',
  // 中尺寸
  sizeMedium: '36px',
  // 小尺寸
  sizeSmall: '28px',
  // 默认头像
  iconSize: '20px',
  // 字体大小
  fontSizeLarge: '18px',
  fontSizeMedium: '16px',
  fontSizeSmall: '14px',
  // 边框
  borderRadius: '50%',
};

// ==================== Button 组件样式配置 ====================

/**
 * Button 组件样式 - 对齐 Ant Design Button
 */
export const buttonThemeOverrides = {
  // 高度
  heightTiny: '24px',
  heightSmall: '28px',
  heightMedium: '32px',
  heightLarge: '36px',
  // 圆角
  borderRadiusSmall: '2px',
  borderRadiusMedium: '4px',
  borderRadiusLarge: '4px',
  // 字体
  fontSizeSmall: '12px',
  fontSizeMedium: '14px',
  fontSizeLarge: '14px',
  // 主色
  colorPrimary: BRAND_COLORS.primary,
  colorPrimaryHover: BRAND_COLORS.primaryHover,
  colorPrimaryPressed: '#096dd9',
  colorPrimaryText: '#ffffff',
  // 次要色
  colorSecondary: '#ffffff',
  colorSecondaryHover: '#f5f5f5',
  colorSecondaryPressed: '#d9d9d9',
  // 文字按钮
  textColorTextPrimary: BRAND_COLORS.primary,
  textColorTextPrimaryHover: BRAND_COLORS.primaryHover,
  textColorTextPrimaryPressed: '#096dd9',
  // 默认按钮
  colorDefault: '#ffffff',
  colorDefaultHover: '#f5f5f5',
  colorDefaultPressed: '#d9d9d9',
  borderDefault: '#d9d9d9',
  borderDefaultHover: BRAND_COLORS.primaryHover,
  borderDefaultPressed: '#096dd9',
};

// ==================== Popover 组件样式配置 ====================

/**
 * Popover 组件样式 - 对齐 Ant Design Popover
 */
export const popoverThemeOverrides = {
  // 背景色
  color: '#ffffff',
  // 阴影
  boxShadow: '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
  // 内边距
  padding: '12px 16px',
  // 圆角
  borderRadius: '4px',
  // 标题颜色
  titleTextColor: FONT_COLORS.primaryText,
  // 文本颜色
  textColor: FONT_COLORS.secondaryText,
};

// ==================== Dropdown 组件样式配置 ====================

/**
 * Dropdown 组件样式 - 对齐 Ant Design Dropdown
 */
export const dropdownThemeOverrides = {
  // 选项高度
  optionHeightMedium: '36px',
  // 选项字体
  optionFontSizeMedium: '14px',
  // 内边距
  padding: '4px 0',
  // 圆角
  borderRadius: '4px',
  // 阴影
  boxShadow: '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
  // 选项悬停背景
  optionColorHover: '#f5f5f5',
  // 选项激活背景
  optionColorActive: '#e6f7ff',
  // 分割线颜色
  dividerColor: '#f3f3f3',
  // 选项文字颜色
  optionTextColor: FONT_COLORS.primaryText,
  optionTextColorActive: BRAND_COLORS.primary,
};

// ==================== Input 组件样式配置 ====================

/**
 * Input 组件样式 - 对齐 Ant Design Input
 */
export const inputThemeOverrides = {
  // 高度
  heightMedium: '32px',
  heightLarge: '36px',
  // 圆角
  borderRadius: '4px',
  // 边框颜色
  border: '1px solid #d9d9d9',
  borderHover: `1px solid ${BRAND_COLORS.primaryHover}`,
  borderFocus: `1px solid ${BRAND_COLORS.primary}`,
  // 文字颜色
  textColor: FONT_COLORS.primaryText,
  placeholderColor: FONT_COLORS.placeholderText,
  // 背景
  color: '#ffffff',
  colorFocus: '#ffffff',
  // 内边距
  paddingMedium: '0 11px',
  paddingLarge: '0 11px',
  // 字体
  fontSizeMedium: '14px',
  fontSizeLarge: '14px',
};

// ==================== Message 组件样式配置 ====================

/**
 * Message 组件样式 - 对齐 Ant Design Message
 */
export const messageThemeOverrides = {
  // 圆角
  borderRadius: '4px',
  // 阴影
  boxShadow: '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
  // 内边距
  padding: '10px 16px',
  // 字体
  fontSize: '14px',
};

// ==================== Dialog 组件样式配置 ====================

/**
 * Dialog 组件样式 - 对齐 Ant Design Modal
 */
export const dialogThemeOverrides = {
  // 标题高度
  titleFontSize: '16px',
  // 内边距
  padding: '16px 24px',
  // 圆角
  borderRadius: '8px',
  // 背景
  color: '#ffffff',
  // 阴影
  boxShadow: '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
  // 头部内边距
  headerPadding: '16px 24px',
  // 底部内边距
  footerPadding: '16px 24px',
};

// ==================== Card 组件样式配置 ====================

/**
 * Card 组件样式 - 对齐 Ant Design Card
 */
export const cardThemeOverrides = {
  // 圆角
  borderRadius: '4px',
  // 边框
  borderColor: BORDER_COLORS.border,
  // 阴影
  boxShadow: '0 1px 2px -2px rgba(0, 0, 0, 0.16), 0 3px 6px 0 rgba(0, 0, 0, 0.12), 0 5px 12px 4px rgba(0, 0, 0, 0.09)',
  // 内边距
  paddingMedium: '16px',
  // 标题字体
  titleFontSizeMedium: '16px',
  // 标题文字颜色
  titleTextColor: FONT_COLORS.primaryText,
};

// ==================== Tag 组件样式配置 ====================

/**
 * Tag 组件样式 - 对齐 Ant Design Tag
 */
export const tagThemeOverrides = {
  // 高度
  heightMedium: '24px',
  // 字体
  fontSize: '12px',
  // 圆角
  borderRadius: '2px',
  // 内边距
  paddingMedium: '0 8px',
  // 主色
  colorPrimary: '#e6f7ff',
  textColorPrimary: BRAND_COLORS.primary,
  borderColorPrimary: '#91d5ff',
};

// ==================== 完整主题配置 ====================

/**
 * Naive UI 完整主题配置 - 用于全局注入
 */
export const naiveThemeOverrides = {
  common: commonThemeVars,

  // 组件级别覆盖
  Tabs: tabThemeOverrides,
  Badge: badgeThemeOverrides,
  Avatar: avatarThemeOverrides,
  Button: buttonThemeOverrides,
  Popover: popoverThemeOverrides,
  Dropdown: dropdownThemeOverrides,
  Input: inputThemeOverrides,
  InputNumber: inputThemeOverrides,
  Message: messageThemeOverrides,
  Dialog: dialogThemeOverrides,
  Card: cardThemeOverrides,
  Tag: tagThemeOverrides,

  // Modal
  Modal: {
    borderRadius: '8px',
    boxShadow:
      '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
    padding: '16px 24px',
  },

  // Tooltip
  Tooltip: {
    borderRadius: '4px',
    color: 'rgba(0, 0, 0, 0.75)',
    textColor: '#ffffff',
    padding: '8px 12px',
    fontSize: '12px',
    boxShadow:
      '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
  },

  // Scrollbar
  Scrollbar: {
    color: 'rgba(0, 0, 0, 0.25)',
    hoverColor: 'rgba(0, 0, 0, 0.4)',
    width: '8px',
    height: '8px',
    borderRadius: '4px',
  },

  // Empty
  Empty: {
    iconSizeMedium: '48px',
    iconSizeSmall: '40px',
    iconSizeLarge: '64px',
    textColor: FONT_COLORS.placeholderText,
    fontSize: '14px',
  },

  // Spinner
  Spinner: {
    color: BRAND_COLORS.primary,
  },

  // Skeleton
  Skeleton: {
    color: '#f5f5f5',
    gradientFromColor: '#ebebeb',
    gradientToColor: '#f5f5f5',
  },

  // Switch
  Switch: {
    railHeightMedium: '20px',
    railWidthMedium: '40px',
    buttonHeightMedium: '16px',
    buttonWidthMedium: '16px',
    color: '#d9d9d9',
    colorActive: BRAND_COLORS.primary,
  },

  // Checkbox
  Checkbox: {
    colorChecked: BRAND_COLORS.primary,
    borderChecked: BRAND_COLORS.primary,
    borderFocus: `1px solid ${BRAND_COLORS.primaryHover}`,
    borderRadius: '2px',
    heightMedium: '16px',
    fontSize: '14px',
  },

  // Radio
  Radio: {
    buttonColorActive: BRAND_COLORS.primary,
    buttonColorActiveModal: BRAND_COLORS.primary,
    dotColorActive: '#ffffff',
    borderFocus: `1px solid ${BRAND_COLORS.primary}`,
    boxShadowFocus: `0 0 0 2px rgba(24, 144, 255, 0.2)`,
  },

  // Select
  Select: {
    peers: {
      InternalSelection: {
        borderRadius: '4px',
        heightMedium: '32px',
        heightLarge: '36px',
        border: '1px solid #d9d9d9',
        borderHover: `1px solid ${BRAND_COLORS.primaryHover}`,
        borderFocus: `1px solid ${BRAND_COLORS.primary}`,
      },
      InternalSelectMenu: {
        optionHeightMedium: '32px',
        optionFontSizeMedium: '14px',
      },
    },
  },

  // Tree
  Tree: {
    nodeWrapperMargin: '0 0 4px 0',
    nodeHeightMedium: '32px',
    nodeFontSize: '14px',
  },

  // Table
  Table: {
    thColor: '#fafafa',
    tdColor: '#ffffff',
    tdColorHover: '#fafafa',
    tdColorStriped: '#fcfcfc',
    borderColor: '#f3f3f3',
    borderRadius: '4px',
    paddingMedium: '12px 16px',
    paddingLarge: '16px 24px',
  },

  // Pagination
  Pagination: {
    buttonColor: '#ffffff',
    buttonBorder: '1px solid #d9d9d9',
    buttonBorderHover: `1px solid ${BRAND_COLORS.primaryHover}`,
    buttonBorderActive: `1px solid ${BRAND_COLORS.primary}`,
    buttonColorActive: BRAND_COLORS.primary,
  },

  // Upload
  Upload: {
    draggerBorder: `1px dashed ${BORDER_COLORS.border}`,
    draggerBorderHover: `1px dashed ${BRAND_COLORS.primary}`,
    draggerColor: '#fafafa',
    draggerColorHover: '#f5f5f5',
  },

  // Image
  Image: {
    borderRadius: '4px',
  },
};

// ==================== IM模块专用样式变量 ====================

/**
 * IM模块专用CSS变量 - 与j前端 leftSider.vue 样式一致
 */
export const imStyleVars = {
  // 会话列表容器
  '--im-left-sider-width': '290px',
  '--im-left-sider-border-right': '1px solid #f3f3f3',

  // 网络错误提示
  '--im-network-error-bg': '#e3e3e3',
  '--im-network-error-color': '#0188fb',
  '--im-network-error-font-size': '12px',

  // 消息内容区
  '--im-content-height': 'calc(100vh - 45px)',
  '--im-content-padding': '12px 16px',
  '--im-content-border-bottom': 'solid 1px #f3f3f3',

  // 头像
  '--im-avatar-border': 'solid 2px #fff',
  '--im-avatar-shadow': '0 0 6px 1px #ddd',

  // 名字
  '--im-msg-name-font-size': '14px',
  '--im-msg-name-color': '#000000a6',

  // 消息预览
  '--im-msg-massge-font-size': '12px',
  '--im-msg-massge-color': '#aaa9a9',
  '--im-msg-massge-max-height': '20px',

  // 在线状态
  '--im-online-dot-size': '8px',
  '--im-online-dot-color': '#00d33c',

  // 置顶标签
  '--im-top-bg': 'rgb(255, 92, 36)',
  '--im-top-font-size': '12px',

  // 免打扰图标
  '--im-not-disturb-icon-size': '12px',

  // 选中背景
  '--im-select-bg': '#f7f7f7',

  // 徽章
  '--im-badge-min-width': '16px',
  '--im-badge-height': '16px',
  '--im-badge-padding': '0 4px',
  '--im-badge-line-height': '16px',

  // 搜索框
  '--im-search-height': '32px',
  '--im-search-border-radius': '4px',

  // 小助理闪烁动画
  '--im-helper-twinkle-duration': '1s',
  '--im-helper-twinkle-keyframes': `
    @keyframes helper-twinkle {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(1.1); }
    }
  `,
};

// ==================== 导出函数 ====================

/**
 * 获取 Naive UI 主题配置
 */
export function getNaiveThemeConfig(): ThemeConfig {
  return naiveThemeOverrides;
}

/**
 * 获取 IM 模块 CSS 变量
 */
export function getImStyleVars(): Record<string, string> {
  return imStyleVars;
}

/**
 * 获取暗黑模式主题配置（未来扩展）
 */
export function getDarkThemeConfig(): ThemeConfig {
  return {
    common: {
      ...commonThemeVars,
      bodyColor: '#141414',
      cardColor: '#1f1f1f',
      modalColor: '#1f1f1f',
      popoverColor: '#1f1f1f',
      tableColor: '#1f1f1f',
      tableHeaderColor: '#262626',
      tableColorHover: '#303030',
      tableColorStriped: '#262626',
    },
  };
}
