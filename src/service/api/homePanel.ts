/**
 * 首页面板 API
 * @description 首页面板模板管理接口
 */
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';

/** 面板项 */
export interface PanelItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
  label: string;
}

/** 首页面板 */
export interface HomePanel {
  id: number;
  panelCode: string;
  panelName: string;
  panelConfig: PanelItem[];
  isDefault: string;
  userId: string;
  userName?: string;
  remark?: string;
  createTime?: string;
}

/** 保存面板请求 */
export interface SavePanelRequest {
  id?: number;
  panelCode: string;
  panelName: string;
  panelConfig?: string;
  isDefault?: string;
  remark?: string;
}

/**
 * 获取所有首页模板列表
 */
export function getHomePanelList(): Promise<FlatResponseData<unknown, HomePanel[]>> {
  return request<HomePanel[]>({
    url: '/fe/home/panel/list',
    method: 'get'
  });
}

/**
 * 获取指定模板详情(按ID)
 */
export function getHomePanelById(id: number): Promise<FlatResponseData<unknown, HomePanel>> {
  return request<HomePanel>({
    url: `/fe/home/panel/detail/${id}`,
    method: 'get'
  });
}

/**
 * 获取指定模板详情(按代码)
 */
export function getHomePanelByCode(panelCode: string): Promise<FlatResponseData<unknown, HomePanel>> {
  return request<HomePanel>({
    url: `/fe/home/panel/detail/code/${panelCode}`,
    method: 'get'
  });
}

/**
 * 保存首页模板
 */
export function saveHomePanel(data: SavePanelRequest): Promise<FlatResponseData<unknown, HomePanel>> {
  return request<HomePanel>({
    url: '/fe/home/panel',
    method: 'post',
    data
  });
}

/**
 * 删除首页模板
 */
export function delHomePanel(id: number): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: `/fe/home/panel/${id}`,
    method: 'delete'
  });
}

/**
 * 获取用户首页模板
 */
export function getUserHomePanel(): Promise<FlatResponseData<unknown, HomePanel>> {
  return request<HomePanel>({
    url: '/fe/home/panel/user',
    method: 'get'
  });
}
