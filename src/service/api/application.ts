/**
 * 应用 API
 * @description 快捷应用、应用中心相关接口
 */
import { request } from '@/service/request';
import { getCachedDict } from '@/utils/dict-cache';

/** 应用项 */
export interface AppItem {
  id: string | number;
  appName?: string;
  name?: string;
  webIcon?: string;
  appIcon?: string;
  num?: number;
  url?: string;
  appUrl?: string;
  menuId?: string | number;
  quicklyId?: string | number;
}

// 采购平台配置 API

/** 采购平台列表项 */
export interface ProcurementPlatformItem {
  id?: string | number;
  name?: string;
  purchaseObj?: string;
  purchaseList?: string;
  purcloumCensusList?: string;
  createTime?: string;
  updateTime?: string;
}

/** 获取采购平台列表 */
export function getAllProcurementPlatform(params: { pageNo: number; pageSize: number }) {
  return request<{ code: number; data: ProcurementPlatformItem[]; totalCount: number; message: string }>({
    url: '/application/getAllProcurementPlatform',
    method: 'get',
    params
  });
}

/** 保存采购平台 */
export function addSysProcurementPlatform(data: {
  name?: string;
  purchaseObj?: string;
  purchaseList?: string;
  purcloumCensusList?: string;
  id?: string | number;
}) {
  return request<{ code: number; message: string }>({
    url: '/application/addSysProcurementPlatform',
    method: 'post',
    data
  });
}

/** 删除采购平台 */
export function deleteProcurementPlatform(id: string | number) {
  return request<{ code: number; message: string }>({
    url: '/application/deleteProcurementPlatform',
    method: 'delete',
    params: { id }
  });
}

/** 快捷应用配置 */
export interface QuickConfig {
  id?: string | number;
  name?: string;
  type?: number; // 0: 图片列表, 1: 轮播
  searchFor?: number; // 是否显示搜索 1: 显示
  img?: string;
  appList?: AppItem[] | string;
  appSize?: number; // 应用图标大小
}

/** 快捷应用详情响应 */
export interface QuickDetailResponse {
  id: string | number;
  name: string;
  type: number;
  searchFor: number;
  img: string;
  appList: AppItem[] | string;
  appSize?: number;
}

/**
 * 获取用户快捷应用列表
 * @param params - 请求参数 { type: 1 } type=1为快捷应用
 */
export function getUserApp(params: { type: number }): Promise<{ code: number; data: AppItem[]; message: string }> {
  return request<AppItem[]>({
    url: '/application/userApp',
    method: 'get',
    params
  });
}

/**
 * 获取快捷应用详情
 * @param params - 请求参数 { id }
 */
export function getQuicklyDetail(params: {
  id: string | number;
}): Promise<{ code: number; data: QuickDetailResponse; message: string }> {
  return request<QuickDetailResponse>({
    url: '/application/quicklyDetail',
    method: 'get',
    params
  });
}

/**
 * 获取应用详情
 * @param params - 请求参数 { id }
 */
export function getAppFindOne(params: {
  id: string | number;
}): Promise<{ code: number; data: AppItem; message: string }> {
  return request<AppItem>({
    url: '/application/findOne',
    method: 'get',
    params
  });
}

/**
 * 获取应用中心列表
 */
export function getAppList(): Promise<{ code: number; data: AppItem[]; message: string }> {
  return request<AppItem[]>({
    url: '/application/list',
    method: 'get'
  });
}

/**
 * 搜索应用
 * @param params - 请求参数 { keyword }
 */
export function searchApp(params: { keyword: string }): Promise<{ code: number; data: AppItem[]; message: string }> {
  return request<AppItem[]>({
    url: '/application/search',
    method: 'get',
    params
  });
}

/** 字典值选项项 */
export interface DictValueItem {
  id: string | number;
  name: string;
  code?: string;
}

/**
 * 获取字典子项列表值
 * @param params - 请求参数 { value: 字典标识 }
 */
export function getSubclassListValue(params: {
  value: string;
}): Promise<{ code: number; data: DictValueItem[]; message: string }> {
  return getCachedDict('admin-dict-type', params.value, () =>
    request<DictValueItem[]>({
      url: '/admin/dict/data/type/',
      method: 'get',
      params
    })
  );
}

// 系统后台设置 API (对齐trunk: application.js)

/** 系统后台配置项类型 */
export interface SystemBackendItem {
  id?: string | number;
  name?: string;
  num?: number;
  isShow?: number;
  head?: string | { name: string; id: string | number; webIcon?: string; appNoun?: string };
  select?:
    | string
    | {
        appList: Array<{
          id: string | number;
          name: string;
          webIcon?: string;
          appNoun?: string;
          num?: number;
          appName?: string;
        }>;
        appName: string;
      };
}

/**
 * 获取系统后台配置列表 - 对齐trunk: applicationApi.getAppTypeList
 */
export function getAppTypeList(
  params: Record<string, unknown>
): Promise<{ code: number; data: SystemBackendItem[]; message: string }> {
  return request<SystemBackendItem[]>({
    url: '/application/getAppTypeList',
    method: 'get',
    params
  });
}

/**
 * 保存系统后台配置 - 对齐trunk: applicationApi.saveAppType
 */
export function saveAppType(data: {
  id?: string | number;
  name?: string;
  num?: number;
  isShow?: number;
  head?: string;
  select?: string;
}): Promise<{ code: number; message: string }> {
  return request<{ code: number; message: string }>({
    url: '/application/saveAppType',
    method: 'post',
    data
  });
}
