/**
 * 门户面板类型定义
 * FlowEngine 门户模块
 * 生成时间：2026-04-02
 */

/** 面板项配置 */
export interface PanelItem {
  instanceId: string;
  panelId: string;
  panelCode: string;
  panelName: string;
  componentPath: string;
  configJson: string;
  dataApi: string;
  span: number;
  height: number;
  x: number;
  y: number;
  sort: number;
  collapsed: boolean;
  refreshing: boolean;
}

/** 面板配置 */
export interface PortalPanel {
  id: string;
  panelCode: string;
  panelName: string;
  panelType: string;
  category: string;
  icon: string;
  description: string;
  configJson: string;
  dataApi: string;
  componentPath: string;
  sortNo: number;
  status: string;
  userConfigurable: string;
  defaultSpan: number;
  defaultHeight: number;
  createTime: string;
}

/** 用户布局 */
export interface PortalUserLayout {
  id: string;
  userId: number;
  layoutName: string;
  layoutType: string;
  layoutConfig: string;
  isDefault: string;
  status: string;
  sortNo: number;
  remark: string;
  createTime: string;
  updateTime: string;
}

/** 首页面板数据 */
export interface HomePanelData {
  layout: PortalUserLayout | null;
  panels: PanelItem[];
  panelData: Record<string, unknown>;
}

/** 面板保存DTO */
export interface PortalPanelSaveDTO {
  id?: string;
  panelCode: string;
  panelName: string;
  panelType?: string;
  category?: string;
  icon?: string;
  description?: string;
  configJson?: string;
  dataApi?: string;
  componentPath?: string;
  sortNo?: number;
  status?: string;
  userConfigurable?: string;
  defaultSpan?: number;
  defaultHeight?: number;
}

/** 用户布局保存DTO */
export interface PortalUserLayoutSaveDTO {
  id?: string;
  userId?: number;
  layoutName: string;
  layoutType?: string;
  layoutConfig: string;
  isDefault?: string;
  status?: string;
  sortNo?: number;
  remark?: string;
}

/** 面板数据查询DTO */
export interface PanelDataQueryDTO {
  layoutId?: string;
  layoutType?: string;
  panelCodes?: string;
  userId?: number;
}
