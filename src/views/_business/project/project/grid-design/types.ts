/**
 * 网格设计器类型定义
 * GridDesign 模块
 * 基于 Vue 3 + Naive UI + TypeScript
 */

import type { VNode } from 'vue';

/** 网格项配置 */
export interface GridItemConfig {
  /** 唯一标识 */
  i: string;
  /** X轴位置（列） */
  x: number;
  /** Y轴位置（行） */
  y: number;
  /** 宽度（列数） */
  w: number;
  /** 高度（行数） */
  h: number;
  /** 是否静态（不可拖拽/调整大小） */
  static?: boolean;
  /** 组件名称 */
  component: string;
  /** 组件配置数据 */
  config?: Record<string, unknown>;
  /** 最小宽度 */
  minW?: number;
  /** 最大宽度 */
  maxW?: number;
  /** 最小高度 */
  minH?: number;
  /** 最大高度 */
  maxH?: number;
  /** 是否锁定 */
  locked?: boolean;
}

/** 网格布局配置 */
export interface GridLayoutConfig {
  /** 网格ID */
  id?: string;
  /** 布局名称 */
  name: string;
  /** 布局类型 */
  type?: string;
  /** 网格项列表 */
  items: GridItemConfig[];
  /** 列数 */
  colNum: number;
  /** 行高 */
  rowHeight: number;
  /** 是否可拖拽 */
  isDraggable: boolean;
  /** 是否可调整大小 */
  isResizable: boolean;
  /** 是否垂直压缩 */
  verticalCompact: boolean;
  /** 是否使用CSS变换 */
  useCssTransforms: boolean;
  /** 边距 */
  margin: [number, number];
}

/** 可用组件选项 */
export interface GridComponentOption {
  /** 组件标签（显示名称） */
  label: string;
  /** 组件值（组件标识） */
  value: string;
  /** 组件描述 */
  description?: string;
  /** 组件图标 */
  icon?: string;
  /** 组件分组 */
  group?: string;
  /** 默认宽度 */
  defaultW?: number;
  /** 默认高度 */
  defaultH?: number;
}

/** 面板数据保存请求 */
export interface PanelSaveRequest {
  /** 面板ID */
  panelId?: string;
  /** 面板名称 */
  panelName: string;
  /** 面板数据（JSON字符串） */
  panelData: string;
  /** 布局类型 */
  layoutType?: string;
  /** 用户ID */
  userId?: number;
}

/** 面板数据响应 */
export interface PanelDataResponse {
  /** 面板ID */
  panelId?: string;
  /** 面板名称 */
  panelName?: string;
  /** 面板数据 */
  panelData?: GridItemConfig[];
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/** 组件映射配置 */
export interface ComponentMap {
  /** 组件名称 */
  [key: string]: {
    /** 组件路径 */
    path: string;
    /** 默认配置 */
    defaultConfig?: Record<string, unknown>;
  };
}

/** 拖拽事件参数 */
export interface DragEvent {
  /** 网格项配置 */
  item: GridItemConfig;
  /** 新的X位置 */
  newX: number;
  /** 新的Y位置 */
  newY: number;
  /** 旧的X位置 */
  oldX: number;
  /** 旧的Y位置 */
  oldY: number;
  /** 原始事件 */
  event: Event;
}

/** 调整大小事件参数 */
export interface ResizeEvent {
  /** 网格项配置 */
  item: GridItemConfig;
  /** 新的宽度 */
  newW: number;
  /** 新的高度 */
  newH: number;
  /** 旧的宽度 */
  oldW: number;
  /** 旧的宽度 */
  oldH: number;
  /** 原始事件 */
  event: Event;
}

/** 布局变化事件参数 */
export interface LayoutUpdateEvent {
  /** 布局列表 */
  layout: GridItemConfig[];
  /** 变化类型 */
  type: 'move' | 'resize' | 'add' | 'remove';
}

/** 预设面板模板 */
export interface PanelTemplate {
  /** 模板ID */
  id: string;
  /** 模板名称 */
  name: string;
  /** 模板描述 */
  description?: string;
  /** 模板预览图 */
  preview?: string;
  /** 布局配置 */
  layout: GridItemConfig[];
}

/** 组件注册器接口 */
export interface ComponentRegistrar {
  /** 注册组件 */
  register(name: string, component: unknown): void;
  /** 获取组件 */
  get(name: string): unknown;
  /** 是否存在 */
  has(name: string): boolean;
  /** 获取所有组件 */
  getAll(): Record<string, unknown>;
}

/** 设计器状态 */
export interface DesignerState {
  /** 当前布局 */
  layout: GridItemConfig[];
  /** 是否保存中 */
  saving: boolean;
  /** 是否加载中 */
  loading: boolean;
  /** 是否有未保存的更改 */
  isDirty: boolean;
  /** 当前选中项 */
  selectedItem: GridItemConfig | null;
  /** 当前面板ID */
  panelId: string | null;
  /** 当前面板名称 */
  panelName: string;
}

/** 设计器操作方法 */
export interface DesignerActions {
  /** 添加网格项 */
  addItem(item: Partial<GridItemConfig>): void;
  /** 移除网格项 */
  removeItem(index: number): void;
  /** 更新网格项 */
  updateItem(index: number, item: Partial<GridItemConfig>): void;
  /** 清空布局 */
  clearLayout(): void;
  /** 保存布局 */
  saveLayout(): Promise<void>;
  /** 加载布局 */
  loadLayout(panelId?: string): Promise<void>;
  /** 重置布局 */
  resetLayout(): void;
  /** 撤销 */
  undo(): void;
  /** 重做 */
  redo(): void;
}
