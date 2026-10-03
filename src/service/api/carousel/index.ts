/**
 * 轮播图管理 API - 社区版
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 轮播图实体 */
export interface CarouselItem {
  id?: number;
  title?: string;
  imageUrl?: string;
  linkUrl?: string;
  linkType?: 'internal' | 'external';
  target?: '_self' | '_blank';
  location?: string;
  position?: number;
  startTime?: string;
  endTime?: string;
  isPublish?: string;
  clickCount?: number;
  sortOrder?: number;
  remark?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 轮播图查询参数 */
export interface CarouselQuery {
  keyword?: string;
  location?: string;
  isPublish?: string;
  pageNum?: number;
  pageSize?: number;
}

// ==================== 轮播图 API ====================

/** 获取轮播图列表 */
export function fetchCarouselList(params?: CarouselQuery) {
  return request<{ rows: CarouselItem[]; total: number }>({
    url: '/community/oa/carousel/list',
    method: 'get',
    params
  });
}

/** 获取轮播图详情 */
export function fetchCarouselDetail(id: number) {
  return request<CarouselItem>({ url: `/community/oa/carousel/${id}`, method: 'get' });
}

/** 新增轮播图 */
export function addCarousel(data: CarouselItem) {
  return request<void>({ url: '/community/oa/carousel', method: 'post', data });
}

/** 修改轮播图 */
export function updateCarousel(data: CarouselItem) {
  return request<void>({ url: '/community/oa/carousel', method: 'put', data });
}

/** 删除轮播图 */
export function deleteCarousel(id: number) {
  return request<void>({ url: `/community/oa/carousel/${id}`, method: 'delete' });
}

/** 修改轮播图状态 */
export function changeCarouselStatus(id: number, isPublish: string) {
  return request<void>({ url: `/community/oa/carousel/${id}/status`, method: 'put', params: { isPublish } });
}

/** ========== 轮播图其他 API ========== */

/** 获取已发布的轮播图列表（供前端使用） */
export function fetchPublishedCarousels(location?: string) {
  return request<CarouselItem[]>({ url: '/community/oa/carousel/published', method: 'get', params: { location } });
}

/** 记录轮播图点击 */
export function recordCarouselClick(id: number) {
  return request<void>({ url: `/community/oa/carousel/${id}/click`, method: 'post' });
}

/** 批量删除轮播图 */
export function batchDeleteCarousels(ids: number[]) {
  return request<void>({ url: '/community/oa/carousel/batch', method: 'delete', data: ids });
}

/** 批量修改轮播图状态 */
export function batchChangeCarouselStatus(ids: number[], isPublish: string) {
  return request<void>({ url: '/community/oa/carousel/batch/status', method: 'put', data: { ids, isPublish } });
}

/** 排序轮播图 */
export function sortCarousels(ids: number[]) {
  return request<void>({ url: '/community/oa/carousel/sort', method: 'put', data: ids });
}

/** 获取轮播图位置列表 */
export function fetchCarouselLocations() {
  return request<{ value: string; label: string }[]>({ url: '/community/oa/carousel/locations', method: 'get' });
}
