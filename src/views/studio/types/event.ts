/**
 * 事件系统类型真源（文档 34 §8）。
 *
 * 意图：页面事件与组件事件共用同一套触发器/动作；旧 T27-04 M 骨架字段可继续读。
 * 约束：数组元素保持普通对象，不进 reactive（与 ComponentSchema 同条红线）。
 * 20260923-chenweihua
 */

// —— 触发器 ——

/** 页面生命周期（§4.1） */
export type PageEventTrigger = 'pageLoad' | 'pageShow' | 'pageReady' | 'pageHide' | 'pageUnload';

/**
 * 组件交互触发器（§4.2）。
 * 含二期：submit / move / rotate / resize / scrollIntoView / visibilityChange。
 */
export type NodeEventTrigger =
  | 'click'
  | 'doubleClick'
  | 'contextMenu'
  | 'press'
  | 'release'
  | 'longPress'
  | 'hoverEnter'
  | 'hoverLeave'
  | 'hover'
  | 'mouseMove'
  | 'swipeLeft'
  | 'swipeRight'
  | 'swipeUp'
  | 'swipeDown'
  | 'keyDown'
  | 'keyUp'
  | 'focus'
  | 'blur'
  | 'change'
  | 'input'
  | 'submit'
  | 'shake'
  | 'load'
  | 'delay'
  | 'scroll'
  | 'move'
  | 'rotate'
  | 'resize'
  | 'scrollIntoView'
  | 'visibilityChange'
  | 'custom';

/** 事件触发器全集 */
export type EventTrigger = PageEventTrigger | NodeEventTrigger;

/** @deprecated 用 EventTrigger；保留别名以免旧 import 断裂 */
export type StudioEventTrigger = EventTrigger;

// —— 过渡 ——

export type EventTransitionType = 'instant' | 'dissolve' | 'slide' | 'scale' | 'smartAnimate';
export type EventEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'spring';

/** 过渡动画（§5.2）；挂在导航/浮层动作上 */
export interface EventTransition {
  type: EventTransitionType;
  durationMs: number;
  easing: EventEasing;
  direction?: 'left' | 'right' | 'top' | 'bottom';
  scaleFrom?: number;
}

// —— 动作 ——

/**
 * 动作类型。前 24 为核心（一期），后 6 为低代码追加（capability.lowcode，定义引用文档 10 §8.7）。
 */
export type EventActionType =
  | 'navigate'
  | 'back'
  | 'openUrl'
  | 'scrollTo'
  | 'openOverlay'
  | 'swapOverlay'
  | 'closeOverlay'
  | 'showHide'
  | 'changeVariant'
  | 'focus'
  | 'resize'
  | 'move'
  | 'rotate'
  | 'zOrder'
  | 'enableDisable'
  | 'setSelected'
  | 'setOpacity'
  | 'setText'
  | 'setImage'
  | 'setVariable'
  | 'setVariableMode'
  | 'conditional'
  | 'wait'
  | 'mediaPlay'
  | 'raiseEvent'
  | 'fetchData'
  | 'submitForm'
  | 'validateForm'
  | 'toast'
  | 'openDrawer'
  | 'refreshComponent';

/** @deprecated 用 EventActionType */
export type StudioEventActionType = EventActionType;

export type EventActionMode =
  'show' | 'hide' | 'toggle' | 'focus' | 'blur' | 'enable' | 'disable' | 'checked' | 'unchecked';

/** 条件分支一项（§7.1）：子句 AND/OR + 该分支动作 */
export interface EventConditionBranch {
  op?: 'and' | 'or';
  clauses: { expression: string }[];
  actions: EventAction[];
}

/** 一条动作（§5） */
export interface EventAction {
  /** 面板新建必填；T27-04 旧数据可缺 */
  id?: string;
  type: EventActionType;
  targetId?: string;
  url?: string;
  newWindow?: boolean;
  mode?: EventActionMode;
  /** resize/move/rotate/zOrder/setOpacity 等数值参数 */
  params?: Record<string, string | number | boolean>;
  variable?: { id: string; value: string | number | boolean; scope?: VariableScope };
  conditions?: EventConditionBranch[];
  eventName?: string;
  eventParams?: Record<string, string | number | boolean>;
  transition?: EventTransition;
  /**
   * 动作前延迟 ms；`wait` 动作也用此字段表示等待时长（兼容 T27-04）。
   */
  delayMs?: number;
}

/** @deprecated 用 EventAction */
export type StudioEventAction = EventAction;

/** 一条事件 = 一个触发器 + 一串动作（§3.1） */
export interface StudioEvent {
  id: string;
  trigger: EventTrigger;
  /** delay 毫秒 / keyDown 的 event.code / hover·longPress 时长 */
  triggerParam?: number | string;
  actions: EventAction[];
  /** 缺省视为 true（旧数据无此字段） */
  enabled?: boolean;
}

// —— 变量（运行期，区别于 Design Token）——

export type VariableScope = 'global' | 'page' | 'local';
export type VariableType = 'text' | 'number' | 'boolean' | 'color';

export interface VariableDef {
  id: string;
  name: string;
  type: VariableType;
  scope: VariableScope;
  /** 初始值；类型与 type 对应 */
  defaultValue: string | number | boolean;
}

/** 交互组件蓝图（§3.4）：缺省用默认面；白板为 undefined */
export interface ComponentEventConfig {
  triggers?: EventTrigger[];
  customEvents?: { name: string; params?: { key: string; type: VariableType }[] }[];
  actions?: EventActionType[];
  listen?: string[];
}
