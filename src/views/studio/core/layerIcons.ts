/**
 * 图层树类型图标（文档 11 P1-T26-11 / §7.5 7.26）。
 * UnoCSS 类名必须字面量完整出现，禁止拼接。20260922-chenweihua
 */

import type { ComponentType } from '../types';

const LAYER_TYPE_ICONS: Record<ComponentType, string> = {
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

/** 单测：登记表覆盖全部 ComponentType */
export function layerTypeIconEntries(): Readonly<Record<ComponentType, string>> {
  return LAYER_TYPE_ICONS;
}
