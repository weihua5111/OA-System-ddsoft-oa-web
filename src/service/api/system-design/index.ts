/**
 * 系统设计 - 右键菜单功能配置模块
 * 右键菜单功能配置、页面设计器、组件拖拽配置等功能
 */
import type { AxiosResponse } from 'axios';
import { request } from '@/service/request';

export namespace SystemDesignApi {
  /** 系统设计页搜索参数 */
  export interface SearchParams {
    pageNum?: number;
    pageSize?: number;
    name?: string;
    code?: string;
    type?: number;
    status?: number;
  }

  /** 系统设计页 */
  export interface SystemDesign {
    id: number;
    name: string;
    code: string;
    type: number;
    description?: string;
    config?: Record<string, any>;
    status: number;
    createTime?: string;
    updateTime?: string;
  }

  /** 右键菜单项 */
  export interface ContextMenuItem {
    id?: number;
    name: string;
    code: string;
    icon?: string;
    action?: string;
    url?: string;
    orderNum?: number;
    children?: ContextMenuItem[];
  }

  /** 右键菜单配置 */
  export interface ContextMenuConfig {
    id?: number;
    name: string;
    code: string;
    description?: string;
    items: ContextMenuItem[];
    status: number;
  }

  /** 页面设计配置 */
  export interface PageDesign {
    id?: number;
    name: string;
    code: string;
    layout: 'single' | 'double' | 'triple' | 'custom';
    components: ComponentConfig[];
    styles: Record<string, any>;
  }

  /** 组件配置 */
  export interface ComponentConfig {
    id: string;
    type: string;
    name: string;
    props: Record<string, any>;
    style?: Record<string, any>;
    children?: ComponentConfig[];
  }
}

/** 获取系统设计列表 */
export function fetchGetSystemDesignList(params: SystemDesignApi.SearchParams) {
  return request.get<Api.PageResult<SystemDesignApi.SystemDesign>>('/system-design/list', {
    params
  });
}

/** 获取系统设计详情 */
export function fetchGetSystemDesignDetail(id: number) {
  return request.get<SystemDesignApi.SystemDesign>(`/system-design/${id}`);
}

/** 创建系统设计 */
export function fetchCreateSystemDesign(data: Partial<SystemDesignApi.SystemDesign>) {
  return request.post<SystemDesignApi.SystemDesign>('/system-design', data);
}

/** 更新系统设计 */
export function fetchUpdateSystemDesign(id: number, data: Partial<SystemDesignApi.SystemDesign>) {
  return request.put<SystemDesignApi.SystemDesign>(`/system-design/${id}`, data);
}

/** 删除系统设计 */
export function fetchDeleteSystemDesign(id: number) {
  return request.delete<void>(`/system-design/${id}`);
}

/** 批量删除系统设计 */
export function fetchBatchDeleteSystemDesign(ids: number[]) {
  return request.delete<void>('/system-design/batch', { data: { ids } });
}

/** 获取右键菜单列表 */
export function fetchGetContextMenuList(params: SystemDesignApi.SearchParams) {
  return request.get<Api.PageResult<SystemDesignApi.ContextMenuConfig>>('/system-design/context-menu/list', {
    params
  });
}

/** 获取右键菜单详情 */
export function fetchGetContextMenuDetail(id: number) {
  return request.get<SystemDesignApi.ContextMenuConfig>(`/system-design/context-menu/${id}`);
}

/** 创建右键菜单 */
export function fetchCreateContextMenu(data: Partial<SystemDesignApi.ContextMenuConfig>) {
  return request.post<SystemDesignApi.ContextMenuConfig>('/system-design/context-menu', data);
}

/** 更新右键菜单 */
export function fetchUpdateContextMenu(id: number, data: Partial<SystemDesignApi.ContextMenuConfig>) {
  return request.put<SystemDesignApi.ContextMenuConfig>(`/system-design/context-menu/${id}`, data);
}

/** 删除右键菜单 */
export function fetchDeleteContextMenu(id: number) {
  return request.delete<void>(`/system-design/context-menu/${id}`);
}

/** 批量删除右键菜单 */
export function fetchBatchDeleteContextMenu(ids: number[]) {
  return request.delete<void>('/system-design/context-menu/batch', { data: { ids } });
}

/** 获取页面设计列表 */
export function fetchGetPageDesignList(params: SystemDesignApi.SearchParams) {
  return request.get<Api.PageResult<SystemDesignApi.PageDesign>>('/system-design/page/list', {
    params
  });
}

/** 保存页面设计 */
export function fetchSavePageDesign(data: Partial<SystemDesignApi.PageDesign>) {
  return request.post<SystemDesignApi.PageDesign>('/system-design/page', data);
}

/** 预览页面设计 */
export function fetchPreviewPageDesign(id: number) {
  return request.get<string>(`/system-design/page/preview/${id}`);
}
