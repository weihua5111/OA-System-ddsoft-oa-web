/**
 * 图层树类型图标（文档 11 P1-T26-11 / §7.5 7.26）。
 * UnoCSS 类名必须字面量完整出现，禁止拼接。20260922-chenweihua
 */

import type { ComponentType } from '../types';

/**
 * 仅登记有专属图标的组件类型；biz-* 等未登记类型由 layerTypeIcon 回退 FALLBACK。
 * 因此这里是 Partial 映射，而不是要求覆盖整个 ComponentType 联合。
 */
const LAYER_TYPE_ICONS: Partial<Record<ComponentType, string>> = {
  rect: 'i-lucide-square',
  ellipse: 'i-lucide-circle',
  line: 'i-lucide-minus',
  polygon: 'i-lucide-hexagon',
  star: 'i-lucide-star',
  text: 'i-lucide-type',
  button: 'i-lucide-mouse-pointer-click',
  input: 'i-lucide-text-cursor-input',
  textarea: 'i-lucide-align-left',
  select: 'i-lucide-chevrons-up-down',
  checkbox: 'i-lucide-square-check',
  radio: 'i-lucide-circle-dot',
  switch: 'i-lucide-toggle-right',
  slider: 'i-lucide-sliders-horizontal',
  rate: 'i-lucide-star',
  date: 'i-lucide-calendar',
  upload: 'i-lucide-upload',
  cascader: 'i-lucide-list-tree',
  treeSelect: 'i-lucide-git-branch',
  image: 'i-lucide-image',
  icon: 'i-lucide-smile',
  divider: 'i-lucide-separator-horizontal',
  avatar: 'i-lucide-circle-user',
  badge: 'i-lucide-badge',
  tag: 'i-lucide-tag',
  progress: 'i-lucide-loader',
  steps: 'i-lucide-list-ordered',
  timeline: 'i-lucide-history',
  notification: 'i-lucide-bell',
  tree: 'i-lucide-folder-tree',
  transfer: 'i-lucide-arrow-left-right',
  popover: 'i-lucide-message-circle',
  richText: 'i-lucide-file-type',
  chart: 'i-lucide-chart-line',
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用组件图层图标（字面量，供 UnoCSS 扫描）
  pagination: 'i-lucide-ellipsis',
  breadcrumb: 'i-lucide-route',
  descriptions: 'i-lucide-file-text',
  empty: 'i-lucide-inbox',
  result: 'i-lucide-circle-check',
  skeleton: 'i-lucide-loader',
  alert: 'i-lucide-triangle-alert',
  statistic: 'i-lucide-trending-up',
  list: 'i-lucide-list',
  pageHeader: 'i-lucide-layout-template',
  popconfirm: 'i-lucide-message-square',
  spin: 'i-lucide-refresh-cw',
  tooltip: 'i-lucide-info',
  inputNumber: 'i-lucide-hash',
  colorPicker: 'i-lucide-palette',
  time: 'i-lucide-clock',
  dateRange: 'i-lucide-calendar-range',
  autoComplete: 'i-lucide-search',
  dynamicInput: 'i-lucide-list-plus',
  dynamicTags: 'i-lucide-tags',
  dropdown: 'i-lucide-menu',
  segmented: 'i-lucide-gallery-horizontal',
  grid: 'i-lucide-layout-grid',
  space: 'i-lucide-rows-3',
  flex: 'i-lucide-columns-3',
  split: 'i-lucide-split-square-horizontal',
  codeBlock: 'i-lucide-code',
  markdown: 'i-lucide-file-code',
  // 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：Naive UI B2 缺件图层图标（字面量，供 UnoCSS 扫描）
  popselect: 'i-lucide-square-chevron-down',
  scrollbar: 'i-lucide-scroll-text',
  ellipsis: 'i-lucide-ellipsis',
  qrcode: 'i-lucide-qr-code',
  watermark: 'i-lucide-stamp',
  anchor: 'i-lucide-anchor',
  backTop: 'i-lucide-arrow-up-to-line',
  floatButton: 'i-lucide-circle-plus',
  affix: 'i-lucide-pin',
  mention: 'i-lucide-at-sign',
  inputOtp: 'i-lucide-key-round',
  menu: 'i-lucide-menu',
  carousel: 'i-lucide-images',
  table: 'i-lucide-table',
  frame: 'i-lucide-frame',
  group: 'i-lucide-group',
  scroll: 'i-lucide-box',
  modal: 'i-lucide-picture-in-picture',
  drawer: 'i-lucide-panel-right-open',
  tabs: 'i-lucide-folder',
  nav: 'i-lucide-menu',
  card: 'i-lucide-panel-top',
  collapse: 'i-lucide-chevrons-down-up',
  vector: 'i-lucide-pen-tool',
  sticky: 'i-lucide-sticky-note',
  pen: 'i-lucide-pencil',
  connector: 'i-lucide-spline',
  comment: 'i-lucide-message-square',
  shapeRect: 'i-lucide-square',
  shapeRound: 'i-lucide-rectangle-horizontal',
  shapeEllipse: 'i-lucide-circle',
  shapeTriangle: 'i-lucide-triangle',
  shapeDiamond: 'i-lucide-diamond',
  shapeHexagon: 'i-lucide-hexagon',
  shapePentagon: 'i-lucide-pentagon',
  shapeStar: 'i-lucide-star',
  shapeCross: 'i-lucide-plus',
  shapeArrow: 'i-lucide-move-right',
  shapeTerminator: 'i-lucide-circle-ellipsis',
  shapeParallelogram: 'i-lucide-square',
  shapeDocument: 'i-lucide-file-text',
  shapeDatabase: 'i-lucide-database',
  shapeCallout: 'i-lucide-message-circle',
  shapeCloud: 'i-lucide-cloud',
  // 20260929-chenweihua（D3-3.17 形状快速预设）：胶囊/心形图层图标
  shapeCapsule: 'i-lucide-pill',
  shapeHeart: 'i-lucide-heart',
  frameBoard: 'i-lucide-layout-template',
  textBoard: 'i-lucide-type'
};

const FALLBACK = 'i-lucide-box';

export function layerTypeIcon(type: ComponentType | string): string {
  return LAYER_TYPE_ICONS[type as ComponentType] ?? FALLBACK;
}

/** 单测：返回已登记的图标映射（未登记类型走 FALLBACK） */
export function layerTypeIconEntries(): Readonly<Partial<Record<ComponentType, string>>> {
  return LAYER_TYPE_ICONS;
}
