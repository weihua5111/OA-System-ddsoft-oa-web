/**
 * 动作目录：分组 / 显示名 / 未设置判定（文档 34 §5 / E4）。
 *
 * 意图：面板下拉与「未设置」告警只问本模块；执行器不依赖本文件。
 * 20260923-chenweihua
 */

import type { EventAction, EventActionType } from '../../types/event';

export type ActionGroupId = 'nav' | 'overlay' | 'state' | 'content' | 'data' | 'flow' | 'media' | 'comm' | 'lowcode';

/** 核心 25 + 低代码 6；顺序即下拉默认序 */
export const CORE_ACTION_TYPES: readonly EventActionType[] = [
  'navigate',
  'back',
  'openUrl',
  'scrollTo',
  'openOverlay',
  'swapOverlay',
  'closeOverlay',
  'showHide',
  'changeVariant',
  'focus',
  'resize',
  'move',
  'rotate',
  'zOrder',
  'setVariable',
  'setVariableMode',
  'conditional',
  'wait',
  'mediaPlay',
  'setText',
  'setImage',
  'enableDisable',
  'setSelected',
  'setOpacity',
  'raiseEvent'
] as const;

export const LOWCODE_ACTION_TYPES: readonly EventActionType[] = [
  'fetchData',
  'submitForm',
  'validateForm',
  'toast',
  'openDrawer',
  'refreshComponent'
] as const;

/**
 * 低代码动作中「预览壳已接线」的子集；其余面板标「未实现」。
 * toast 有 console 回落。20260923-chenweihua（审计 C6）
 */
export const LOWCODE_IMPLEMENTED: ReadonlySet<EventActionType> = new Set([
  'toast',
  'fetchData',
  'validateForm',
  'refreshComponent',
  'openDrawer'
]);

export function isLowcodeStub(type: EventActionType): boolean {
  return (LOWCODE_ACTION_TYPES as readonly EventActionType[]).includes(type) && !LOWCODE_IMPLEMENTED.has(type);
}

export const ACTION_LABELS: Readonly<Record<EventActionType, string>> = {
  navigate: '跳转页面',
  back: '返回来源页面',
  openUrl: '跳转超链接',
  scrollTo: '滚动到',
  openOverlay: '打开浮层',
  swapOverlay: '切换到浮层',
  closeOverlay: '关闭浮层',
  showHide: '显示/隐藏',
  changeVariant: '切换组件状态',
  focus: '聚焦/失焦',
  resize: '调整大小',
  move: '移动',
  rotate: '旋转',
  zOrder: '图层排序',
  setVariable: '设置变量值',
  setVariableMode: '设置变量模式',
  conditional: '条件判断',
  wait: '等待',
  mediaPlay: '播放/暂停',
  setText: '设置文本',
  setImage: '设置图像',
  enableDisable: '启用/禁用',
  setSelected: '勾选/选中',
  setOpacity: '设置透明度',
  raiseEvent: '发起自定义事件',
  fetchData: '请求数据',
  submitForm: '提交表单',
  validateForm: '校验表单',
  toast: '打开提示',
  openDrawer: '打开抽屉',
  refreshComponent: '刷新组件'
};

export const ACTION_GROUPS: ReadonlyArray<{
  id: ActionGroupId;
  label: string;
  actions: readonly EventActionType[];
}> = [
  { id: 'nav', label: '导航', actions: ['navigate', 'back', 'openUrl', 'scrollTo'] },
  { id: 'overlay', label: '浮层', actions: ['openOverlay', 'swapOverlay', 'closeOverlay'] },
  {
    id: 'state',
    label: '状态',
    actions: [
      'showHide',
      'changeVariant',
      'focus',
      'resize',
      'move',
      'rotate',
      'zOrder',
      'enableDisable',
      'setSelected',
      'setOpacity'
    ]
  },
  { id: 'content', label: '内容', actions: ['setText', 'setImage'] },
  { id: 'data', label: '数据', actions: ['setVariable', 'setVariableMode', 'conditional'] },
  { id: 'flow', label: '流程', actions: ['wait'] },
  { id: 'media', label: '媒体', actions: ['mediaPlay'] },
  { id: 'comm', label: '通信', actions: ['raiseEvent'] },
  { id: 'lowcode', label: '低代码', actions: LOWCODE_ACTION_TYPES }
];

export function actionLabel(t: EventActionType): string {
  const base = ACTION_LABELS[t] ?? t;
  return isLowcodeStub(t) ? `${base}（未实现）` : base;
}

/**
 * 动作必填参数是否缺失（面板「未设置」橙标）。
 * 无参动作（back / closeOverlay）恒完整。
 */
export function isActionIncomplete(action: EventAction): boolean {
  switch (action.type) {
    case 'back':
    case 'closeOverlay':
      return false;
    case 'navigate':
    case 'scrollTo':
    case 'openOverlay':
    case 'swapOverlay':
    case 'showHide':
    case 'changeVariant':
    case 'focus':
    case 'resize':
    case 'move':
    case 'rotate':
    case 'zOrder':
    case 'mediaPlay':
    case 'setText':
    case 'setImage':
    case 'enableDisable':
    case 'setSelected':
    case 'setOpacity':
    case 'openDrawer':
    case 'refreshComponent':
      return !action.targetId?.trim();
    case 'openUrl':
      return !action.url?.trim();
    case 'wait':
      return action.delayMs == null || !Number.isFinite(Number(action.delayMs));
    case 'setVariable':
      return !action.variable?.id?.trim() || action.variable.value === undefined;
    case 'setVariableMode':
      return (
        (typeof action.params?.modeId !== 'string' || !action.params.modeId.trim()) &&
        (typeof action.params?.mode !== 'string' || !action.params.mode.trim())
      );
    case 'conditional':
      return !action.conditions?.length;
    case 'raiseEvent':
      return !action.eventName?.trim();
    case 'toast':
      return typeof action.params?.message !== 'string' || !action.params.message.trim();
    case 'fetchData':
    case 'submitForm':
    case 'validateForm':
      return false;
    default:
      return false;
  }
}
