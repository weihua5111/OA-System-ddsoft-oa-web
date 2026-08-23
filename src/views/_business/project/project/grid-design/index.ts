/**
 * GridDesign 网格设计器模块
 * 
 * 模块说明：
 * 基于 Vue 3 + Naive UI + TypeScript 构建的网格布局设计器
 * 支持拖拽、调整大小、组件管理、布局保存等功能
 */

// 导出类型
export type {
  GridItemConfig,
  GridLayoutConfig,
  GridComponentOption,
  PanelSaveRequest,
  PanelDataResponse,
  ComponentMap,
  DragEvent,
  ResizeEvent,
  LayoutUpdateEvent,
  PanelTemplate,
  ComponentRegistrar,
  DesignerState,
  DesignerActions
} from './types';

// 导出 API
export {
  fetchGridPanelData,
  fetchPanelDataById,
  saveGridLayout,
  deleteGridPanel,
  fetchPanelList,
  copyGridLayout,
  renameGridPanel,
  fetchPanelTemplates,
  applyPanelTemplate,
  fetchUserLayout,
  saveUserLayout,
  serializeLayout,
  deserializeLayout
} from './api';

// 导出组件
export { AddGridModal, GridDesignBody } from './components';
