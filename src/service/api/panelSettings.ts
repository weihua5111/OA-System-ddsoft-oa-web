/**
 * 面板设置 API
 * 前端参考 trunk/src/api/setting.ts
 * 功能：面板配置设置管理
 */
import { request } from '../request';

export interface PanelSetting {
  id: string;
  name: string;
  type: string;
  typeName?: string;
  userName?: string;
  createDate?: string;
  parameter?: string;
  nameSwitch?: number;
}

export interface PanelSettingQuery {
  pageNo?: number;
  pageSize?: number;
}

export interface PanelSettingResponse {
  code: number;
  msg: string;
  data: PanelSetting[];
  totalCount?: number;
}

export type PanelType = 
  | 'appPanel'        // 应用面板
  | 'apptodoPanel'    // 应用待办面板
  | 'columnPanel'     // 栏目面板
  | 'dataPanel'       // 动态数据面板
  | 'avatarPanel'     // 头像面板
  | 'atlasPanel'      // 图集面板
  | 'calendarPanel'   // 日历面板
  | 'messagePanel'    // 消息面板
  | 'composePanel';  // 组合面板

export const PANEL_TYPE_OPTIONS = [
  { label: '应用面板', value: 'appPanel' },
  { label: '应用待办面板', value: 'apptodoPanel' },
  { label: '栏目面板', value: 'columnPanel' },
  { label: '动态数据面板', value: 'dataPanel' },
  { label: '头像面板', value: 'avatarPanel' },
  { label: '图集面板', value: 'atlasPanel' },
  { label: '日历面板', value: 'calendarPanel' },
  { label: '消息面板', value: 'messagePanel' },
  { label: '组合面板', value: 'composePanel' }
];

export const PANEL_TYPE_MAP: Record<PanelType, string> = {
  appPanel: '应用面板',
  apptodoPanel: '应用待办面板',
  columnPanel: '栏目面板',
  dataPanel: '动态数据面板',
  avatarPanel: '头像面板',
  atlasPanel: '图集面板',
  calendarPanel: '日历面板',
  messagePanel: '消息面板',
  composePanel: '组合面板'
};

/**
 * 获取面板设置列表
 */
export function getSettingList(params: PanelSettingQuery): Promise<PanelSettingResponse> {
  return request.get('/oa/panel/settings', { params });
}

/**
 * 获取面板设置详情
 */
export function getSettingDetail(id: string): Promise<any> {
  return request.get(`/oa/panel/settings/${id}`);
}

/**
 * 创建面板设置
 */
export function createSetting(data: Partial<PanelSetting>): Promise<any> {
  return request.post('/oa/panel/settings', data);
}

/**
 * 更新面板设置
 */
export function updateSetting(id: string, data: Partial<PanelSetting>): Promise<any> {
  return request.put(`/oa/panel/settings/${id}`, data);
}

/**
 * 删除面板设置
 */
export function deleteSetting(id: string): Promise<any> {
  return request.delete(`/oa/panel/settings/${id}`);
}

/**
 * 保存面板设置（通用）
 */
export function saveSetting(data: Partial<PanelSetting>): Promise<any> {
  if (data.id) {
    return request.put(`/oa/panel/settings/${data.id}`, data);
  }
  return request.post('/oa/panel/settings', data);
}
