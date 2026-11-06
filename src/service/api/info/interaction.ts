/**
 * 信息平台 - 互动 API（点赞/收藏/阅读/公告）
 * 对应后端 InfoInteractionController（/fe/info-c/interact/*）
 */
import { request } from '@/service/request';
import type { InfoArticle, InfoClassCount, InfoColumnCount, InfoNotice, InfoNoticeSave, InfoPageResult } from './types';

/** 我的收藏（文章，按收藏时间倒序） */
export function fetchInfoCollections(pageNo = 1, pageSize = 20) {
  return request<InfoPageResult<InfoArticle>>({
    url: '/fe/info-c/interact/collections',
    method: 'get',
    params: { pageNo, pageSize }
  });
}

/**
 * 点赞/取消点赞（幂等切换）
 * 返回的是切换后的状态标志（1已赞 0已取消），不是点赞总数；
 * 且后端全局 Jackson 开了 write-numbers-as-strings，数值会以字符串下发，判等前必须 Number()。
 */
export function saveInfoLike(articleId: string) {
  return request<number>({
    url: `/fe/info-c/interact/like/${articleId}`,
    method: 'post'
  });
}

/**
 * 收藏/取消收藏（幂等切换）
 * 返回值口径同 {@link saveInfoLike}：1已收藏 0已取消。
 */
export function saveInfoCollect(articleId: string) {
  return request<number>({
    url: `/fe/info-c/interact/collect/${articleId}`,
    method: 'post'
  });
}

/** 上报阅读（进详情页时调用，幂等去重） */
export function saveInfoRead(articleId: string) {
  return request<boolean>({
    url: `/fe/info-c/interact/read/${articleId}`,
    method: 'post'
  });
}

/** 个人公告/消息列表 */
export function fetchInfoMyNotices() {
  return request<InfoNotice[]>({
    url: '/fe/info-c/interact/notices',
    method: 'get'
  });
}

/** 公告标记已读 */
export function saveInfoNoticeRead(id: string) {
  return request<void>({
    url: `/fe/info-c/interact/notice/read/${id}`,
    method: 'post'
  });
}

/** 发布全员公告 */
export function saveInfoNoticePublish(data: InfoNoticeSave) {
  return request<string>({
    url: '/fe/info-c/interact/notice/publish',
    method: 'post',
    data
  });
}

/**
 * 栏目角标数（各栏目文章总数 + 当前用户未读数）
 * 对齐旧系统 getInfoColumnNum
 * @param columnIds 栏目ID列表（逗号分隔）
 * @param videoFlag 视频标志（1仅视频 0仅图文，不传则不限）
 */
export function fetchInfoColumnCounts(columnIds: string, videoFlag?: string) {
  return request<InfoColumnCount[]>({
    url: '/fe/info-c/interact/column-counts',
    method: 'get',
    params: { columnIds, videoFlag }
  });
}

/**
 * 分类角标数（各分类文章总数 + 当前用户未读数）
 * 对齐旧系统 getInfoClassNum
 * @param classIds 分类ID列表（逗号分隔）
 * @param videoFlag 视频标志（1仅视频 0仅图文，不传则不限）
 */
export function fetchInfoClassCounts(classIds: string, videoFlag?: string) {
  return request<InfoClassCount[]>({
    url: '/fe/info-c/interact/class-counts',
    method: 'get',
    params: { classIds, videoFlag }
  });
}

// ============================================================
// 公告管理（后端 InfoManageController /fe/info-c/manage/notice/*）
// ============================================================

/** 公告管理分页条件：scope=broadcast 仅全员公告，personal 仅个人消息，不传不限 */
export interface InfoNoticePageQuery {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  type?: string;
  scope?: string;
}

/** 公告管理分页（全员公告带已读人数，个人消息带接收人姓名） */
export function fetchInfoNoticePage(query: InfoNoticePageQuery = {}) {
  return request<InfoPageResult<InfoNotice>>({
    url: '/fe/info-c/manage/notice/page',
    method: 'get',
    params: {
      pageNo: query.pageNo ?? 1,
      pageSize: query.pageSize ?? 20,
      keyword: query.keyword || undefined,
      type: query.type || undefined,
      scope: query.scope || undefined
    }
  });
}

/** 撤回公告（逻辑删除，接收人铃铛与未读数同批消失） */
export function saveInfoNoticeRevoke(id: string) {
  return request<void>({
    url: `/fe/info-c/manage/notice/delete/${id}`,
    method: 'post'
  });
}
