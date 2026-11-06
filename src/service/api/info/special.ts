/**
 * 信息平台 - 专题 API
 * 对应后端 InfoSpecialController（/fe/info-c/special/*）
 */
import { request } from '@/service/request';
import type { InfoPageResult, InfoSpecial, InfoSpecialSave } from './types';

/** 专题分页查询条件（keyword 按专题名称模糊匹配，status 为 1启用/0停用） */
export interface InfoSpecialPageQuery {
  pageNo?: number;
  pageSize?: number;
  status?: string;
  keyword?: string;
}

/** 专题分页（管理端，含停用） */
export function fetchInfoSpecialPage(query: InfoSpecialPageQuery = {}) {
  return request<InfoPageResult<InfoSpecial>>({
    url: '/fe/info-c/special/page',
    method: 'get',
    params: { pageNo: query.pageNo ?? 1, pageSize: query.pageSize ?? 20, status: query.status, keyword: query.keyword }
  });
}

/** 专题全量列表（门户展示用） */
export function fetchInfoSpecialList() {
  return request<InfoSpecial[]>({
    url: '/fe/info-c/special/list',
    method: 'get'
  });
}

/** 专题详情 */
export function fetchInfoSpecialDetail(id: string) {
  return request<InfoSpecial>({
    url: `/fe/info-c/special/detail/${id}`,
    method: 'get'
  });
}

/** 保存专题（无ID新增，有ID编辑） */
export function saveInfoSpecial(data: InfoSpecialSave) {
  return request<string>({
    url: '/fe/info-c/special/save',
    method: 'post',
    data
  });
}

/** 删除专题 */
export function deleteInfoSpecial(id: string) {
  return request<void>({
    url: `/fe/info-c/special/delete/${id}`,
    method: 'post'
  });
}

/** 启用/停用专题（status: 0停用 1启用） */
export function saveInfoSpecialStatus(id: string, status: string) {
  return request<void>({
    url: `/fe/info-c/special/status/${id}`,
    method: 'post',
    params: { status }
  });
}
