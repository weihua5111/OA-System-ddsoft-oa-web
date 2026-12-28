/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * Naive UI 常用 B1 组件的类型全集、分组与枚举常量。
 *
 * 约束：
 *   1. 本文件是 B1 组件清单的唯一真源（28 类），渲染器/物料/属性面板/单测均从这里取；
 *   2. 只描述纯数据，不引入 Vue 组件或函数引用（Catalog 导出要求可序列化）；
 *   3. 枚举值与 Naive UI props 取值保持一致（small/medium/large 等）。
 */

/** B1 新增的 28 个 ComponentType（顺序即面板/文档约定顺序） */
export const BASIC_UI_TYPES = [
  // 展示 / 反馈
  'pagination',
  'breadcrumb',
  'descriptions',
  'empty',
  'result',
  'skeleton',
  'alert',
  'statistic',
  'list',
  'pageHeader',
  'popconfirm',
  'spin',
  'tooltip',
  // 表单 / 输入
  'inputNumber',
  'colorPicker',
  'time',
  'dateRange',
  'autoComplete',
  'dynamicInput',
  'dynamicTags',
  // 布局 / 导航
  'dropdown',
  'segmented',
  'grid',
  'space',
  'flex',
  'split',
  // 代码 / 文档展示
  'codeBlock',
  'markdown'
] as const;

export type BasicUiType = (typeof BASIC_UI_TYPES)[number];

export const BASIC_UI_TYPE_SET: ReadonlySet<string> = new Set(BASIC_UI_TYPES);

/** 判定节点类型是否属于 B1 组件（供 DomNode 渲染分支使用） */
export function isBasicUiType(value: unknown): value is BasicUiType {
  return typeof value === 'string' && BASIC_UI_TYPE_SET.has(value);
}

export type BasicUiGroup = 'display' | 'form' | 'layout';

/** 类型 → 分组（对应素材分类 category：display / form / layout） */
export const BASIC_UI_GROUP: Readonly<Record<BasicUiType, BasicUiGroup>> = {
  pagination: 'display',
  breadcrumb: 'display',
  descriptions: 'display',
  empty: 'display',
  result: 'display',
  skeleton: 'display',
  alert: 'display',
  statistic: 'display',
  list: 'display',
  pageHeader: 'display',
  popconfirm: 'display',
  spin: 'display',
  tooltip: 'display',
  inputNumber: 'form',
  colorPicker: 'form',
  time: 'form',
  dateRange: 'form',
  autoComplete: 'form',
  dynamicInput: 'form',
  dynamicTags: 'form',
  dropdown: 'layout',
  segmented: 'layout',
  grid: 'layout',
  space: 'layout',
  flex: 'layout',
  split: 'layout',
  codeBlock: 'display',
  markdown: 'display'
};

/** 分组 → 类型列表（渲染器按分组分发到子组件） */
export const BASIC_UI_GROUP_TYPES: Readonly<Record<BasicUiGroup, readonly BasicUiType[]>> = {
  display: BASIC_UI_TYPES.filter(type => BASIC_UI_GROUP[type] === 'display'),
  form: BASIC_UI_TYPES.filter(type => BASIC_UI_GROUP[type] === 'form'),
  layout: BASIC_UI_TYPES.filter(type => BASIC_UI_GROUP[type] === 'layout')
};

/** 类型 → 中文名（属性面板标题与图层面板兜底） */
export const BASIC_UI_LABELS: Readonly<Record<BasicUiType, string>> = {
  pagination: '分页',
  breadcrumb: '面包屑',
  descriptions: '描述列表',
  empty: '空状态',
  result: '结果页',
  skeleton: '骨架屏',
  alert: '警告提示',
  statistic: '统计数值',
  list: '列表',
  pageHeader: '页头',
  popconfirm: '气泡确认框',
  spin: '加载中',
  tooltip: '文字提示',
  inputNumber: '数字输入框',
  colorPicker: '颜色选择器',
  time: '时间选择',
  dateRange: '日期范围',
  autoComplete: '自动完成',
  dynamicInput: '动态输入',
  dynamicTags: '动态标签',
  dropdown: '下拉菜单',
  segmented: '分段控制器',
  grid: '栅格',
  space: '间距',
  flex: '弹性布局',
  split: '分割面板',
  codeBlock: '代码块',
  markdown: 'Markdown'
};

export const UI_CONTROL_SIZES = ['small', 'medium', 'large'] as const;
export type UiControlSize = (typeof UI_CONTROL_SIZES)[number];

export const UI_EXTENDED_SIZES = ['small', 'medium', 'large', 'huge'] as const;
export type UiExtendedSize = (typeof UI_EXTENDED_SIZES)[number];

export const ALERT_TYPES = ['default', 'info', 'success', 'warning', 'error'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export const RESULT_STATUSES = ['info', 'success', 'warning', 'error', '404', '403', '500', '418'] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

export const TAG_TONES = ['default', 'primary', 'info', 'success', 'warning', 'error'] as const;
export type TagTone = (typeof TAG_TONES)[number];

export const UI_PLACEMENTS = ['top', 'bottom', 'left', 'right'] as const;
export type UiPlacement = (typeof UI_PLACEMENTS)[number];

export const SPACE_ALIGNS = ['start', 'center', 'end', 'stretch'] as const;
export const SPACE_JUSTIFIES = ['start', 'center', 'end', 'space-between', 'space-around'] as const;
export const SPLIT_DIRECTIONS = ['horizontal', 'vertical'] as const;
export const DESCRIPTIONS_LABEL_PLACEMENTS = ['left', 'top'] as const;

/* ==========================================================================
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：B2 剩余 Naive UI 缺件 13 类
 * 与 WP2 的 BASIC_UI_TYPES 分开存放，避免改动 WP2 既有断言与渲染入口。
 * ========================================================================== */

/** B2 新增的 13 个 ComponentType（顺序即素材/面板约定顺序） */
export const B2_UI_TYPES = [
  // 展示 / 反馈
  'popselect',
  'scrollbar',
  'ellipsis',
  'qrcode',
  'watermark',
  'anchor',
  'backTop',
  'floatButton',
  'affix',
  // 表单 / 输入
  'mention',
  'inputOtp',
  // 导航 / 其他
  'menu',
  'carousel'
] as const;

export type B2UiType = (typeof B2_UI_TYPES)[number];

export const B2_UI_TYPE_SET: ReadonlySet<string> = new Set(B2_UI_TYPES);

/** 判定节点类型是否属于 B2 组件（供 DomNode 渲染分支使用） */
export function isB2UiType(value: unknown): value is B2UiType {
  return typeof value === 'string' && B2_UI_TYPE_SET.has(value);
}

/** B2 复用既有素材分组：display / form / layout（不新增 MaterialCategory） */
export const B2_UI_GROUP: Readonly<Record<B2UiType, BasicUiGroup>> = {
  popselect: 'display',
  scrollbar: 'display',
  ellipsis: 'display',
  qrcode: 'display',
  watermark: 'display',
  anchor: 'display',
  backTop: 'display',
  floatButton: 'display',
  affix: 'display',
  mention: 'form',
  inputOtp: 'form',
  menu: 'layout',
  carousel: 'layout'
};

/** 分组 → 类型列表（B2 渲染器按分组分发到子组件） */
export const B2_UI_GROUP_TYPES: Readonly<Record<BasicUiGroup, readonly B2UiType[]>> = {
  display: B2_UI_TYPES.filter(type => B2_UI_GROUP[type] === 'display'),
  form: B2_UI_TYPES.filter(type => B2_UI_GROUP[type] === 'form'),
  layout: B2_UI_TYPES.filter(type => B2_UI_GROUP[type] === 'layout')
};

/** 类型 → 中文名（属性面板标题与图层面板兜底） */
export const B2_UI_LABELS: Readonly<Record<B2UiType, string>> = {
  popselect: '弹出选择',
  scrollbar: '滚动条',
  ellipsis: '文本省略',
  qrcode: '二维码',
  watermark: '水印',
  anchor: '锚点',
  backTop: '回到顶部',
  floatButton: '悬浮按钮',
  affix: '固钉',
  mention: '提及输入',
  inputOtp: '验证码输入',
  menu: '菜单',
  carousel: '轮播'
};

export const QRCODE_EC_LEVELS = ['L', 'M', 'Q', 'H'] as const;
export const QRCODE_RENDER_TYPES = ['svg', 'canvas'] as const;
export const ANCHOR_TYPES = ['block', 'rail'] as const;
export const CAROUSEL_EFFECTS = ['slide', 'fade'] as const;
export const MENU_MODES = ['vertical', 'horizontal'] as const;
export const AFFIX_MODES = ['top', 'bottom'] as const;
export const FLOAT_BUTTON_SHAPES = ['circle', 'square'] as const;
export const FLOAT_BUTTON_TYPES = ['default', 'primary'] as const;
export const FLOAT_BUTTON_PLACEMENTS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
