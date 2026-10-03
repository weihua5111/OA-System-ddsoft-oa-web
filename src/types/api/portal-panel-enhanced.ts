/**
 * 门户面板类型定义
 * FlowEngine 门户模块
 * 生成时间：2026-04-20
 * 与后端 PortalPanelEntity 完全对应
 */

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
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
  delFlag: string;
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
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
  delFlag: string;
}

/** 面板项配置（用于布局中的单个面板实例） */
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
  refreshing?: boolean;
}

/** 首页面板数据 */
export interface HomePanelData {
  layout: PortalLayout | null;
  panels: PanelItem[];
  panelData: Record<string, unknown>;
  todoStatistics?: TodoStatistics;
  flowStatistics?: FlowStatistics;
  projectOverview?: ProjectOverview;
}

/** 布局信息 */
export interface PortalLayout {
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

/** 待办统计 */
export interface TodoStatistics {
  daiBanCount: number;
  zaiBanCount: number;
  daiYueCount: number;
  yiBanCount: number;
  monthAdd: number;
  normalCount: number;
  earlyWarningCount: number;
  timeoutCount: number;
  completionRate: number;
}

/** 流程统计 */
export interface FlowStatistics {
  pieData: PieChartItem[];
  histogramData: HistogramItem[];
  totalCount: number;
  pendingCount: number;
  completedCount: number;
  rejectedCount: number;
  withdrawnCount: number;
}

/** 饼图数据项 */
export interface PieChartItem {
  name: string;
  num: number;
}

/** 柱状图数据项 */
export interface HistogramItem {
  name: string;
  month: string;
  count: number;
}

/** 项目概览 */
export interface ProjectOverview {
  totalCount: number;
  inProgressCount: number;
  completedCount: number;
  overdueCount: number;
  projects: ProjectItem[];
  percentages: ProjectPercent[];
}

/** 项目项 */
export interface ProjectItem {
  id: string;
  name: string;
  leaderName: string;
  progress: number;
  status: string;
  deadline: string;
  updateTime: string;
}

/** 项目统计百分比 */
export interface ProjectPercent {
  name: string;
  count: number;
  percent: number;
}

/** 快捷方式 */
export interface PortalShortcut {
  id: string;
  userId: number;
  name: string;
  icon: string;
  url: string;
  shortcutType: string;
  externalApp: string;
  sortNo: number;
  status: string;
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
  delFlag: string;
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

/** 快捷方式保存DTO */
export interface PortalShortcutSaveDTO {
  id?: string;
  userId?: number;
  name: string;
  icon?: string;
  url: string;
  shortcutType?: string;
  externalApp?: string;
  sortNo?: number;
  status?: string;
}

/** 面板数据查询DTO */
export interface PanelDataQueryDTO {
  layoutId?: string;
  layoutType?: string;
  panelCodes?: string;
  userId?: number;
}

/** 用户信息配置 */
export interface UserInfoConfig {
  style: 'styleOne' | 'styleTwo' | 'styleThree';
  backgroundType: 1 | 2;
  backgroundColor?: string;
  backgroundImg?: string;
  fontColor?: string;
}

/** 预定见面面板编码 */
export const PANEL_CODES = {
  FLOW_TODO: 'flow_todo',
  FLOW_PIE: 'flow_pie',
  USER_INFO: 'user_info',
  PROJECT: 'project',
  EXCEL_DATA: 'excel_data',
  CUSTOM_LAYOUT: 'custom_layout',
  CHECKING_IN: 'checking_in',
  WEATHER: 'weather',
  CALENDAR: 'calendar',
  APP_CAROUSEL: 'app_carousel',
  TODO_LIST: 'todo_list',
  NOTICE: 'notice',
  QUICK_ENTRY: 'quick_entry',
  DUTY_MANAGEMENT: 'duty_management',
  MEAL: 'meal',
  DATA_CENTER: 'data_center',
  RANKING: 'ranking'
} as const;

/** 面板类型常量 */
export const PANEL_TYPES = {
  FLOW: 'flow',
  PROJECT: 'project',
  CUSTOM: 'custom',
  DATA: 'data'
} as const;

/** 布局类型常量 */
export const LAYOUT_TYPES = {
  HOME: 'home',
  PROJECT: 'project'
} as const;

/** 快捷方式类型常量 */
export const SHORTCUT_TYPES = {
  SYSTEM: 'system',
  CUSTOM: 'custom'
} as const;
