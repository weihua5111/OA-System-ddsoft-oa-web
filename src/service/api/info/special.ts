/**
 * 信息平台 - 专题 API
 * 对应后端 InfoSpecialController（/fe/info-c/special/*）
 */
import { request } from '@/service/request';
import type { InfoPageResult, InfoSpecial, InfoSpecialSave } from './types';

/** 专题分页（pageNo/pageSize/status 过滤） */
export function fetchInfoSpecialPage(pageNo = 1, pageSize = 20, status?: string) {
  return request<InfoPageResult<InfoSpecial>>({
    url: '/fe/info-c/special/page',
    method: 'get',
    params: { pageNo, pageSize, status }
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
