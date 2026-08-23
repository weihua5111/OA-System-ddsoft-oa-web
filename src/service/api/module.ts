import { request } from '@/service/request';

export interface VideoParams {
  pageNum?: number;
  pageSize?: number;
  columnId?: string;
  classId?: string;
}

export interface Video {
  id: string;
  articleTitle: string;
  subtitle: string;
  content: string;
  coverFileList: { name: string; url: string }[];
  videoFileList: { name: string; url: string }[];
  onlineVideo: string;
  videoType: string;
  columnId: string;
  classId: string;
  articleLabel: string[];
  power: string;
  createTime: string;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 获取视频列表 */
export function fetchGetVideoList(params?: VideoParams) {
  return request<PageResult<Video>>({
    url: '/module/video/list',
    method: 'get',
    params
  });
}

/** 获取视频详情 */
export function fetchGetVideoDetail(id: string) {
  return request<Video>({
    url: `/module/video/${id}`,
    method: 'get'
  });
}

/** 保存视频 */
export function fetchSaveVideo(data: Partial<Video>) {
  return request<boolean>({
    url: '/module/video',
    method: 'post',
    data
  });
}

/** 更新视频 */
export function fetchUpdateVideo(data: Partial<Video>) {
  return request<boolean>({
    url: '/module/video',
    method: 'put',
    data
  });
}

/** 删除视频 */
export function fetchDeleteVideo(id: string) {
  return request<boolean>({
    url: `/module/video/${id}`,
    method: 'delete'
  });
}

/** 获取栏目列表 */
export function fetchGetColumnList(params: { moduleId: number }) {
  return request<{ id: string; name: string }[]>({
    url: '/module/column/list',
    method: 'get',
    params
  });
}

/** 获取栏目类型列表 */
export function fetchGetClassList(params: { columnId: string }) {
  return request<{ id: string; name: string }[]>({
    url: '/module/class/list',
    method: 'get',
    params
  });
}
