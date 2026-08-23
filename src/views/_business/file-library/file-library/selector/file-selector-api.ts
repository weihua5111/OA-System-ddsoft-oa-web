/**
 * 文件选择器 API
 * 从 trunk 的 Vue 2 + Ant Design Vue 迁移到 soybean-master 的 Vue 3 + Naive UI + TypeScript
 */
import { request } from '@/service/request';
import type {
  RootFileData,
  FolderFileData,
  ShareResponseData,
  FileItem
} from '@/types/api/file';
import type { FileSelectorProps } from './file-selector-types';

/** 获取根目录文件信息 */
export async function fetchGetRoot(params?: { pageNo?: number; pageSize?: number }) {
  return request<RootFileData>({
    url: '/admin/file_manager/',
    method: 'get',
    params: { _t: Date.now(), ...params }
  });
}

/** 根据ID获取文件夹/文件信息 */
export async function fetchGetFileInfoById(params: { fileId: string | number }) {
  return request<FolderFileData>({
    url: '/admin/file_manager/getFileInfoById',
    method: 'get',
    params: { ...params, _t: Date.now() }
  });
}

/** 获取我分享的文件 */
export async function fetchGetMeShareFile() {
  return request<ShareResponseData>({
    url: '/admin/file_manager/private/getMeShareFile',
    method: 'get'
  });
}

/** 获取分享给我的文件 */
export async function fetchGetToMeShare() {
  return request<ShareResponseData>({
    url: '/admin/file_manager/private/getToMeShare',
    method: 'get'
  });
}

/** 清除分享给我的文件未读标记 */
export async function fetchReadShareDir(params: { shareId: string | number }) {
  return request({
    url: '/admin/file_manager/private/readShareDir',
    method: 'get',
    params
  });
}

/** 搜索文件 */
export async function fetchSearchFile(params: { keyWord: string }) {
  return request<FileItem[]>({
    url: '/admin/file_manager/seleteFileChildLevelFileInfoByIdAndName',
    method: 'get',
    params
  });
}

/** 获取最近文件 */
export async function fetchGetFileUserRecently() {
  return request<FileItem[]>({
    url: '/admin/file_manager/getFileUserRecently',
    method: 'get'
  });
}

/** 获取常用的文件 */
export async function fetchGetFileInCommonUse() {
  return request<FileItem[]>({
    url: '/admin/file_manager/getFileInCommonUse',
    method: 'get'
  });
}

/** 获取收藏的文件 */
export async function fetchGetFileInCollect() {
  return request<FileItem[]>({
    url: '/admin/file_manager/getFileInCollect',
    method: 'get'
  });
}

/** 获取回收站文件列表 */
export async function fetchGetRecycleList() {
  return request<FileItem[]>({
    url: '/admin/file_manager_del/getRecycleList',
    method: 'get'
  });
}
