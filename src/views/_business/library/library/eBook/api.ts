/**
 * 电子书模块 API
 * @author chenweihua
 * @version 1.0.0
 */

import { request } from '@/service/request';

// ============================================================
// 类型定义
// ============================================================

/** 电子书基本信息 */
export interface EBook {
  id: string | number;
  title: string;
  subTitle?: string;
  columnId?: string | number;
  columnName?: string;
  classId?: string | number;
  className?: string;
  coverPath?: string;
  url?: string;
  content?: string;
  readCount?: number;
  favoriteCount?: number;
  rating?: number;
  createBy?: {
    id?: string | number;
    name?: string;
  };
  createTime?: string;
  fileList?: EBookFile[];
}

export interface EBookFile {
  id?: string | number;
  fileName: string;
  filePath: string;
}

export interface EBookQuery {
  title?: string;
  columnId?: string | number;
  classId?: string | number;
  pageNo?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
}

export interface EBookListResp {
  records: EBook[];
  total: number;
  pageNo: number;
  pageSize: number;
}

export interface EBookFormData {
  id?: string | number;
  title: string;
  subTitle?: string;
  columnId?: string | number;
  classId?: string | number;
  coverPath?: string;
  url?: string;
  content?: string;
  fileList?: { fileName: string; filePath: string }[];
  publicFlag?: number;
}

// ============================================================
// API 函数
// ============================================================

/** 获取电子书列表 */
export function fetchEBookList(params?: EBookQuery) {
  return request<EBookListResp>({
    url: '/ebook/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 12,
      ...params
    }
  });
}

/** 获取电子书详情 */
export function fetchEBookDetail(id: string | number) {
  return request<EBook>({
    url: `/ebook/detail/${id}`,
    method: 'get'
  });
}

/** 获取电子书表单数据（用于编辑） */
export function fetchEBookForm(id: string | number) {
  return request<EBook>({
    url: `/ebook/form/${id}`,
    method: 'get'
  });
}

/** 保存电子书（新增/编辑） */
export function fetchEBookSave(data: EBookFormData) {
  return request<string | number>({
    url: '/ebook/save',
    method: 'post',
    data
  });
}

/** 删除电子书 */
export function fetchEBookDelete(id: string | number) {
  return request<void>({
    url: `/ebook/delete/${id}`,
    method: 'delete'
  });
}

/** 获取栏目列表 */
export function fetchEBookColumnList(moduleId?: string | number) {
  return request<{ id: string | number; name: string }[]>({
    url: '/ebook/column/list',
    method: 'get',
    params: { moduleId: moduleId || 6 }
  });
}

/** 获取分类列表 */
export function fetchEBookClassList(columnId: string | number) {
  return request<{ id: string | number; name: string }[]>({
    url: '/ebook/class/list',
    method: 'get',
    params: { columnId }
  });
}

/** 阅读电子书（增加阅读数） */
export function fetchEBookRead(id: string | number) {
  return request<void>({
    url: `/ebook/read/${id}`,
    method: 'post'
  });
}

/** 收藏电子书 */
export function fetchEBookFavorite(id: string | number) {
  return request<void>({
    url: `/ebook/favorite/${id}`,
    method: 'post'
  });
}

/** 取消收藏电子书 */
export function fetchEBookUnfavorite(id: string | number) {
  return request<void>({
    url: `/ebook/unfavorite/${id}`,
    method: 'post'
  });
}

/** 评分电子书 */
export function fetchEBookRate(id: string | number, rating: number) {
  return request<void>({
    url: `/ebook/rate/${id}`,
    method: 'post',
    params: { rating }
  });
}
