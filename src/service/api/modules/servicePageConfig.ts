import { request } from '@/service/request';

/**
 * 服务页配置 DTO。
 * 当前只保留页面基础信息 + configJson，保存即生效。
 */
export interface ServicePageConfigDTO {
  id?: string;
  pageKey: string;
  pageName: string;
  /** 页面完整配置 JSON */
  configJson?: string;
  remark?: string;
  updateTime?: string;
}

export interface ServicePageConfigPayload {
  id?: string;
  pageKey: string;
  pageName: string;
  configJson: string;
  remark?: string;
}

const BASE_URL = '/system/servicePageConfig';

/** 按 pageKey 获取配置 */
export function fetchServicePageConfigByPageKey(pageKey: string) {
  return request<ServicePageConfigDTO>({
    url: `${BASE_URL}/pageKey/${pageKey}`,
    method: 'get'
  });
}

/** 保存配置（新建或更新），返回主键 */
export function saveServicePageConfig(data: ServicePageConfigPayload) {
  return request<string>({
    url: `${BASE_URL}/save`,
    method: 'post',
    data
  });
}

/** 分页列表 */
export function fetchServicePageConfigList(params: {
  pageKey?: string;
  pageName?: string;
  pageNum?: number;
  pageSize?: number;
}) {
  return request<{ rows: ServicePageConfigDTO[]; total: number }>({
    url: `${BASE_URL}/list`,
    method: 'get',
    params
  });
}

/** 按主键获取 */
export function fetchServicePageConfigById(id: string) {
  return request<ServicePageConfigDTO>({
    url: `${BASE_URL}/${id}`,
    method: 'get'
  });
}

/** 删除 */
export function deleteServicePageConfig(id: string) {
  return request<void>({
    url: `${BASE_URL}/${id}`,
    method: 'delete'
  });
}

export default {
  fetchServicePageConfigByPageKey,
  saveServicePageConfig,
  fetchServicePageConfigList,
  fetchServicePageConfigById,
  deleteServicePageConfig
};
