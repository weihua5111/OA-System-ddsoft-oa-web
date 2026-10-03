/**
 * 信息平台 - 栏目/分类 API
 * 对应后端 InfoColumnController（/fe/info-c/column/*）
 */
import { request } from '@/service/request';
import type { InfoClass, InfoColumn } from './types';

/** 栏目树（答题：栏目 + 分类，门户左侧导航用） */
export function fetchInfoColumnTree() {
  return request<InfoColumn[]>({
    url: '/fe/info-c/column/tree',
    method: 'get'
  });
}

/** 分类下拉选项（发布文章选分类用） */
export function fetchInfoClassOptions() {
  return request<InfoClass[]>({
    url: '/fe/info-c/column/class-options',
    method: 'get'
  });
}

/** 保存栏目（无ID新增，有ID编辑） */
export function saveInfoColumn(data: Partial<InfoColumn>) {
  return request<string>({
    url: '/fe/info-c/column/save',
    method: 'post',
    data
  });
}

/** 删除栏目 */
export function deleteInfoColumn(id: string) {
  return request<void>({
    url: `/fe/info-c/column/delete/${id}`,
    method: 'post'
  });
}

/** 保存分类（无ID新增，有ID编辑） */
export function saveInfoClass(data: Partial<InfoClass>) {
  return request<string>({
    url: '/fe/info-c/column/class/save',
    method: 'post',
    data
  });
}

/** 删除分类 */
export function deleteInfoClass(id: string) {
  return request<void>({
    url: `/fe/info-c/column/class/delete/${id}`,
    method: 'post'
  });
}
