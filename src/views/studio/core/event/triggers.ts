/**
 * 触发器目录与能力面（文档 34 §4 / §9.2 / E1-T4）。
 *
 * 意图：面板与校验只问本模块「有哪些触发器、节点能不能挂事件」；
 * 运行时不依赖本文件。白板类节点一律无事件组。
 * 20260923-chenweihua
 */

import type { ComponentEventConfig, EventTrigger, NodeEventTrigger, PageEventTrigger } from '../../types/event';

/** 页面触发器固定表（§4.1） */
export const PAGE_TRIGGERS: readonly PageEventTrigger[] = [
  'pageLoad',
  'pageShow',
  'pageReady',
  'pageHide',
  'pageUnload'
] as const;

/**
 * 组件触发器固定表（§4.2）。
 * 顺序即面板默认展示顺序；二期预留项同样列出，实现层再按能力开关。
 */
export const NODE_TRIGGERS: readonly NodeEventTrigger[] = [
  'click',
  'doubleClick',
  'contextMenu',
  'press',
  'release',
  'longPress',
  'hoverEnter',
  'hoverLeave',
  'hover',
  'mouseMove',
  'swipeLeft',
  'swipeRight',
  'swipeUp',
  'swipeDown',
  'keyDown',
  'keyUp',
  'focus',
  'blur',
  'change',
  'input',
  'submit',
  'shake',
  'load',
  'delay',
  'scroll',
  'move',
  'rotate',
  'resize',
  'scrollIntoView',
  'visibilityChange',
  'custom'
] as const;

/** 面板分组：交互 / 悬停 / 滑动 / 键盘 / 表单 / 几何 / 其它 */
export type TriggerGroupId = 'page' | 'pointer' | 'hover' | 'swipe' | 'keyboard' | 'form' | 'geometry' | 'misc';

export const TRIGGER_GROUPS: ReadonlyArray<{
  id: TriggerGroupId;
  label: string;
  triggers: readonly EventTrigger[];
}> = [
  { id: 'page', label: '页面', triggers: PAGE_TRIGGERS },
  {
    id: 'pointer',
    label: '指针',
    triggers: ['click', 'doubleClick', 'contextMenu', 'press', 'release', 'longPress']
  },
  {
    id: 'hover',
    label: '悬停',
    triggers: ['hoverEnter', 'hoverLeave', 'hover', 'mouseMove']
  },
  {
    id: 'swipe',
    label: '滑动',
    triggers: ['swipeLeft', 'swipeRight', 'swipeUp', 'swipeDown']
  },
  {
    id: 'keyboard',
    label: '键盘',
    triggers: ['keyDown', 'keyUp']
  },
  {
    id: 'form',
    label: '表单',
    triggers: ['focus', 'blur', 'change', 'input', 'submit']
  },
  {
    id: 'geometry',
    label: '几何与可见',
    triggers: ['move', 'rotate', 'resize', 'scrollIntoView', 'visibilityChange']
  },
  {
    id: 'misc',
    label: '其它',
    triggers: ['shake', 'load', 'delay', 'scroll', 'custom']
  }
];

/** 触发器中文标签（面板下拉） */
export const TRIGGER_LABELS: Readonly<Record<EventTrigger, string>> = {
  pageLoad: '页面加载',
  pageShow: '页面显示',
  pageReady: '页面就绪',
  pageHide: '页面隐藏',
  pageUnload: '页面卸载',
  click: '单击',
  doubleClick: '双击',
  contextMenu: '右键',
  press: '按下',
  release: '松开',
  longPress: '长按',
  hoverEnter: '悬停进入',
  hoverLeave: '悬停离开',
  hover: '悬停中',
  mouseMove: '指针移动',
  swipeLeft: '左滑',
  swipeRight: '右滑',
  swipeUp: '上滑',
  swipeDown: '下滑',
  keyDown: '键按下',
  keyUp: '键松开',
  focus: '获得焦点',
  blur: '失去焦点',
  change: '值变化',
  input: '输入中',
  submit: '提交',
  shake: '摇一摇',
  load: '资源加载完成',
  delay: '延时',
  scroll: '滚动',
  move: '移动时',
  rotate: '旋转时',
  resize: '缩放时',
  scrollIntoView: '进入视口',
  visibilityChange: '可见性变化',
  custom: '自定义'
};

/**
 * 触发器图标 class（UnoCSS lucide；面板下拉用）。
 * 意图：与图 2 图标风格对齐，集中维护避免面板散落魔法字符串。
 * 20260923-chenweihua
 */
export const TRIGGER_ICONS: Readonly<Record<EventTrigger, string>> = {
  pageLoad: 'i-lucide-file-down',
  pageShow: 'i-lucide-eye',
  pageReady: 'i-lucide-circle-check',
  pageHide: 'i-lucide-eye-off',
  pageUnload: 'i-lucide-file-x',
  click: 'i-lucide-mouse-pointer-click',
  doubleClick: 'i-lucide-mouse-pointer-2',
  contextMenu: 'i-lucide-square-menu',
  press: 'i-lucide-pointer',
  release: 'i-lucide-pointer-off',
  longPress: 'i-lucide-timer',
  hoverEnter: 'i-lucide-move-up-right',
  hoverLeave: 'i-lucide-move-down-left',
  hover: 'i-lucide-hand',
  mouseMove: 'i-lucide-move',
  swipeLeft: 'i-lucide-arrow-left',
  swipeRight: 'i-lucide-arrow-right',
  swipeUp: 'i-lucide-arrow-up',
  swipeDown: 'i-lucide-arrow-down',
  keyDown: 'i-lucide-keyboard',
  keyUp: 'i-lucide-keyboard-off',
  focus: 'i-lucide-focus',
  blur: 'i-lucide-circle-off',
  change: 'i-lucide-refresh-cw',
  input: 'i-lucide-text-cursor-input',
  submit: 'i-lucide-send',
  shake: 'i-lucide-smartphone',
  load: 'i-lucide-download',
  delay: 'i-lucide-hourglass',
  scroll: 'i-lucide-scroll-text',
  move: 'i-lucide-move-diagonal',
  rotate: 'i-lucide-rotate-cw',
  resize: 'i-lucide-scaling',
  scrollIntoView: 'i-lucide-scan-eye',
  visibilityChange: 'i-lucide-eye',
  custom: 'i-lucide-zap'
};

const PAGE_SET = new Set<string>(PAGE_TRIGGERS);
const NODE_SET = new Set<string>(NODE_TRIGGERS);

/** 白板类：事件组不出现（§9.2） */
const WHITEBOARD_TYPES = new Set(['sticky', 'pen', 'connector', 'comment']);

export function isPageTrigger(t: string): t is PageEventTrigger {
  return PAGE_SET.has(t);
}

export function isNodeTrigger(t: string): t is NodeEventTrigger {
  return NODE_SET.has(t);
}

export function isEventTrigger(t: string): t is EventTrigger {
  return PAGE_SET.has(t) || NODE_SET.has(t);
}

/**
 * 节点 type 是否属于白板（含流程图 shape*）。
 * 意图：与素材库白板类对齐，避免在便签/连接线等上挂交互。
 */
export function isWhiteboardEventExcluded(type: string): boolean {
  if (!type) return true;
  if (type.startsWith('shape')) return true;
  return WHITEBOARD_TYPES.has(type);
}

/**
 * 节点是否具备事件能力面（文档 34 §3.4 / §9.2）。
 * - 白板：false
 * - eventConfig 缺省（null/undefined）：默认面 = true
 * - 显式声明：至少一项 triggers/customEvents/actions/listen 非空才 true
 * - 纯 `{}`：等同缺省默认面
 * - `{ triggers: [] }` 等全空声明：作者关掉交互面 → false
 */
export function capabilityOf(
  node: { type: string } | null | undefined,
  eventConfig?: ComponentEventConfig | null
): boolean {
  if (!node) return false;
  if (isWhiteboardEventExcluded(node.type)) return false;
  if (eventConfig == null) return true;
  if (eventConfig.triggers?.length) return true;
  if (eventConfig.customEvents?.length) return true;
  if (eventConfig.actions?.length) return true;
  if (eventConfig.listen?.length) return true;
  return Object.keys(eventConfig).length === 0;
}

/**
 * 面板可选触发器列表。
 * 页面：固定 PAGE_TRIGGERS；节点：eventConfig.triggers 优先，否则 NODE_TRIGGERS。
 */
export function allowedTriggers(
  kind: 'page' | 'node',
  node?: { type: string } | null,
  eventConfig?: ComponentEventConfig | null
): EventTrigger[] {
  if (kind === 'page') return [...PAGE_TRIGGERS];
  if (!capabilityOf(node, eventConfig)) return [];
  if (eventConfig?.triggers?.length) {
    return eventConfig.triggers.filter(isNodeTrigger);
  }
  return [...NODE_TRIGGERS];
}

export function triggerLabel(t: EventTrigger): string {
  return TRIGGER_LABELS[t] ?? t;
}

export function triggerIcon(t: EventTrigger): string {
  return TRIGGER_ICONS[t] ?? 'i-lucide-zap';
}
