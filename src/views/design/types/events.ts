/**
 * 事件类型定义（元事件 + 页面事件）
 */

// ==================== 元素事件类型 ====================

/** 元素事件类型枚举 */
export type ElementEventType =
  | 'click' // 点击
  | 'dblclick' // 双击
  | 'mouseenter' // 鼠标移入
  | 'mouseleave' // 鼠标移出
  | 'mousedown' // 按下
  | 'mouseup' // 松开
  | 'contextmenu' // 右键
  | 'keydown' // 键盘
  | 'mounted' // 挂载时
  | 'unmounted'; // 卸载时

/** 元素事件类型选项 */
export const ELEMENT_EVENT_TYPE_OPTIONS: Array<{ value: ElementEventType; label: string; icon: string }> = [
  { value: 'click', label: '点击', icon: 'Pointer' },
  { value: 'dblclick', label: '双击', icon: 'Pointer' },
  { value: 'mouseenter', label: '鼠标移入', icon: 'Right' },
  { value: 'mouseleave', label: '鼠标移出', icon: 'Back' },
  { value: 'mousedown', label: '按下', icon: 'Download' },
  { value: 'mouseup', label: '松开', icon: 'Upload' },
  { value: 'contextmenu', label: '右键', icon: 'Menu' },
  { value: 'keydown', label: '键盘', icon: 'Keyboard' },
  { value: 'mounted', label: '挂载时', icon: 'CircleCheck' },
  { value: 'unmounted', label: '卸载时', icon: 'CircleClose' }
];

// ==================== 页面事件类型 ====================

/** 页面事件类型枚举 */
export type PageEventType =
  | 'mounted' // 挂载时
  | 'unmounted' // 卸载时
  | 'timer'; // 定时

/** 页面事件类型选项 */
export const PAGE_EVENT_TYPE_OPTIONS: Array<{ value: PageEventType; label: string; icon: string }> = [
  { value: 'mounted', label: '挂载时', icon: 'CircleCheck' },
  { value: 'unmounted', label: '卸载时', icon: 'CircleClose' },
  { value: 'timer', label: '定时', icon: 'Timer' }
];

/** 通用事件类型（兼容旧代码） */
export type EventType = ElementEventType | PageEventType;

/** 通用事件类型选项（兼容旧代码） */
export const EVENT_TYPE_OPTIONS = ELEMENT_EVENT_TYPE_OPTIONS;

// ==================== 行为类型 ====================

/** 行为类型枚举 */
export type ActionType =
  | 'openUrl' // 打开URL
  | 'executeApi' // 执行接口
  | 'goBack' // 返回来源页
  | 'refresh' // 刷新页面
  | 'showElement' // 显示元素
  | 'hideElement' // 隐藏元素
  | 'toggleElement' // 切换元素
  | 'changeColor'; // 改变颜色

/** 行为类型选项 */
export const ACTION_TYPE_OPTIONS: Array<{ value: ActionType; label: string; icon: string }> = [
  { value: 'openUrl', label: '打开URL', icon: 'Link' },
  { value: 'executeApi', label: '执行接口', icon: 'Connection' },
  { value: 'goBack', label: '返回来源页', icon: 'RefreshLeft' },
  { value: 'refresh', label: '刷新页面', icon: 'Refresh' },
  { value: 'showElement', label: '显示元素', icon: 'View' },
  { value: 'hideElement', label: '隐藏元素', icon: 'Hide' },
  { value: 'toggleElement', label: '切换元素', icon: 'Switch' },
  { value: 'changeColor', label: '改变颜色', icon: 'Brush' }
];

// ==================== 打开URL选项 ====================

/** 打开方式 */
export type OpenMode = 'modal' | 'newWindow' | 'currentWindow';

/** 打开方式选项 */
export const OPEN_MODE_OPTIONS: Array<{ value: OpenMode; label: string }> = [
  { value: 'newWindow', label: '新浏览器窗口' },
  { value: 'currentWindow', label: '当前窗口' },
  { value: 'modal', label: '模态窗口' }
];

/** 模态窗口大小类型 */
export type ModalSizeType = 'fullscreen' | 'custom';

/** 模态窗口大小选项 */
export const MODAL_SIZE_OPTIONS: Array<{ value: ModalSizeType; label: string }> = [
  { value: 'fullscreen', label: '全屏' },
  { value: 'custom', label: '自定义大小' }
];

/** 单位类型 */
export type SizeUnit = 'px' | '%';

/** 单位选项 */
export const SIZE_UNIT_OPTIONS: Array<{ value: SizeUnit; label: string }> = [
  { value: 'px', label: 'px' },
  { value: '%', label: '%' }
];

/** 打开URL行为选项 */
export interface OpenUrlAction {
  type: 'openUrl';
  url: string;
  openMode: OpenMode;
  modalConfig?: {
    sizeType: ModalSizeType;
    width?: number;
    widthUnit?: SizeUnit;
    height?: number;
    heightUnit?: SizeUnit;
  };
}

// ==================== 执行接口选项 ====================

/** HTTP 请求方法 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/** HTTP 方法选项 */
export const HTTP_METHOD_OPTIONS: Array<{ value: HttpMethod; label: string; color: string }> = [
  { value: 'GET', label: 'GET', color: '#67C23A' },
  { value: 'POST', label: 'POST', color: '#E6A23C' },
  { value: 'PUT', label: 'PUT', color: '#409EFF' },
  { value: 'DELETE', label: 'DELETE', color: '#F56C6C' },
  { value: 'PATCH', label: 'PATCH', color: '#909399' }
];

/** Body 类型 */
export type BodyType = 'none' | 'form-data' | 'x-www-form-urlencoded' | 'json' | 'raw';

/** Body 类型选项 */
export const BODY_TYPE_OPTIONS: Array<{ value: BodyType; label: string }> = [
  { value: 'none', label: 'none' },
  { value: 'form-data', label: 'form-data' },
  { value: 'x-www-form-urlencoded', label: 'x-www-form-urlencoded' },
  { value: 'json', label: 'JSON' },
  { value: 'raw', label: 'raw' }
];

/** 参数项 */
export interface ParamItem {
  id: string;
  key: string;
  value: string;
  description?: string;
  required?: boolean;
  enabled: boolean;
}

/** Header 项 */
export interface HeaderItem {
  id: string;
  key: string;
  value: string;
  description?: string;
  enabled: boolean;
}

/** 响应处理选项 */
export interface ResponseHandler {
  successCondition?: string;
  successActionId?: string;
  failActionId?: string;
  storeResponse?: {
    variableName: string;
    dataPath?: string;
  };
}

/** 执行接口行为选项 */
export interface ExecuteApiAction {
  type: 'executeApi';
  name?: string;
  url: string;
  method: HttpMethod;
  params?: ParamItem[];
  headers?: HeaderItem[];
  bodyType: BodyType;
  body?: {
    formData?: ParamItem[];
    urlencoded?: ParamItem[];
    json?: string;
    raw?: string;
  };
  timeout?: number;
  responseHandler?: ResponseHandler;
}

// ==================== 其他行为选项 ====================

/** 返回来源页行为为配置 */
export interface GoBackAction {
  type: 'goBack';
}

/** 刷新页面行为选项 */
export interface RefreshAction {
  type: 'refresh';
}

/** 显示元素行为选项 */
export interface ShowElementAction {
  type: 'showElement';
  targetElementId: string;
  targetElementName?: string;
}

/** 隐藏元素行为选项 */
export interface HideElementAction {
  type: 'hideElement';
  targetElementId: string;
  targetElementName?: string;
}

/** 切换元素行为选项 */
export interface ToggleElementAction {
  type: 'toggleElement';
  sourceElementId: string;
  sourceElementName?: string;
  targetElementId: string;
  targetElementName?: string;
}

/** 改变颜色行为选项 */
export interface ChangeColorAction {
  type: 'changeColor';
  targetElementId: string;
  targetElementName?: string;
  color: string; // 目标颜色
}

// ==================== 组合类型 ====================

/** 行为选项组合类型 */
export type ActionConfig =
  | OpenUrlAction
  | ExecuteApiAction
  | GoBackAction
  | RefreshAction
  | ShowElementAction
  | HideElementAction
  | ToggleElementAction
  | ChangeColorAction;

/** 元素事件选项 */
export interface EventConfig {
  id: string;
  eventType: EventType;
  keyboardKey?: string; // 键盘事件时的按键设置（支持组合键如Ctrl+S）
  actions: ActionConfig[];
  expanded?: boolean; // UI展开状态
}

/** 页面事件选项 */
export interface PageEventConfig {
  id: string;
  eventType: PageEventType;
  timerDelay?: number; // 定时事件的延迟时间（秒）
  actions: ActionConfig[];
  expanded?: boolean; // UI展开状态
}

/** 元素的事件属性 */
export interface ElementEvents {
  events: EventConfig[];
}

/** 页面的事件属性 */
export interface PageEvents {
  events: PageEventConfig[];
}

// ==================== 工具函数 ====================

/** 生成唯一ID */
export const generateId = (): string => {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/** 创建空的元素事件选项 */
export const createEmptyEvent = (eventType: EventType): EventConfig => ({
  id: generateId(),
  eventType,
  actions: [],
  expanded: true
});

/** 创建空的页面事件选项 */
export const createEmptyPageEvent = (eventType: PageEventType): PageEventConfig => ({
  id: generateId(),
  eventType,
  timerDelay: eventType === 'timer' ? 3 : undefined,
  actions: [],
  expanded: true
});

/** 创建空的打开URL行为 */
export const createOpenUrlAction = (): OpenUrlAction => ({
  type: 'openUrl',
  url: '',
  openMode: 'newWindow'
});

/** 创建空的执行接口行为 */
export const createExecuteApiAction = (): ExecuteApiAction => ({
  type: 'executeApi',
  name: '',
  url: '',
  method: 'GET',
  bodyType: 'none',
  params: [],
  headers: []
});

/** 创建空的返回来源页行为 */
export const createGoBackAction = (): GoBackAction => ({
  type: 'goBack'
});

/** 创建空的刷新页面行为 */
export const createRefreshAction = (): RefreshAction => ({
  type: 'refresh'
});

/** 创建空的显示元素行为 */
export const createShowElementAction = (): ShowElementAction => ({
  type: 'showElement',
  targetElementId: ''
});

/** 创建空的隐藏元素行为 */
export const createHideElementAction = (): HideElementAction => ({
  type: 'hideElement',
  targetElementId: ''
});

/** 创建空的切换元素行为 */
export const createToggleElementAction = (): ToggleElementAction => ({
  type: 'toggleElement',
  sourceElementId: '',
  targetElementId: ''
});

/** 创建空的改变颜色行为 */
export const createChangeColorAction = (): ChangeColorAction => ({
  type: 'changeColor',
  targetElementId: '',
  color: '#ff0000'
});

/** 根据行为类型创建空行为 */
export const createEmptyAction = (actionType: ActionType): ActionConfig => {
  switch (actionType) {
    case 'openUrl':
      return createOpenUrlAction();
    case 'executeApi':
      return createExecuteApiAction();
    case 'goBack':
      return createGoBackAction();
    case 'refresh':
      return createRefreshAction();
    case 'showElement':
      return createShowElementAction();
    case 'hideElement':
      return createHideElementAction();
    case 'toggleElement':
      return createToggleElementAction();
    case 'changeColor':
      return createChangeColorAction();
  }
};

/** 创建空的参数项 */
export const createEmptyParamItem = (): ParamItem => ({
  id: generateId(),
  key: '',
  value: '',
  description: '',
  required: false,
  enabled: true
});

/** 创建空的Header项 */
export const createEmptyHeaderItem = (): HeaderItem => ({
  id: generateId(),
  key: '',
  value: '',
  description: '',
  enabled: true
});

/** 获取事件类型标签 */
export const getEventTypeLabel = (eventType: EventType | PageEventType): string => {
  const elementOption = ELEMENT_EVENT_TYPE_OPTIONS.find(o => o.value === eventType);
  if (elementOption) return elementOption.label;
  const pageOption = PAGE_EVENT_TYPE_OPTIONS.find(o => o.value === eventType);
  return pageOption?.label || eventType;
};

/** 获取行为类型标签 */
export const getActionTypeLabel = (actionType: ActionType): string => {
  const option = ACTION_TYPE_OPTIONS.find(o => o.value === actionType);
  return option?.label || actionType;
};

/** 获取行为描述 */
export const getActionDescription = (action: ActionConfig): string => {
  switch (action.type) {
    case 'openUrl':
      return action.url || '未设置URL';
    case 'executeApi':
      return action.name || action.url || '未设置接口';
    case 'goBack':
      return '返回来源页面';
    case 'refresh':
      return '刷新当前页面';
    case 'showElement':
      return action.targetElementName || '显示元素';
    case 'hideElement':
      return action.targetElementName || '隐藏元素';
    case 'toggleElement':
      return `${action.sourceElementName || '元素'} → ${action.targetElementName || '元素'}`;
    case 'changeColor':
      return `${action.targetElementName || '元素'} → ${action.color}`;
  }
};
