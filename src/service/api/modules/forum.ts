/**
 * 论坛 API
 * 对应后端 forum 模块
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 论坛帖子 */
export interface ForumPost {
  id?: string;
  title?: string;
  content?: string;
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  categoryId?: string;
  categoryName?: string;
  tags?: string[];
  viewCount?: number;
  likeCount?: number;
  replyCount?: number;
  isTop?: boolean;
  isEssence?: boolean;
  status?: string;
  createTime?: string;
  updateTime?: string;
}

/** 论坛分类 */
export interface ForumCategory {
  id?: string;
  name?: string;
  description?: string;
  icon?: string;
  postCount?: number;
  sortOrder?: number;
}

/** 论坛公告 */
export interface ForumAnnouncement {
  id?: string;
  title?: string;
  content?: string;
  publishTime?: string;
}

/** 发帖请求 */
export interface ForumPostCreateDTO {
  title: string;
  content: string;
  categoryId?: string;
  tags?: string[];
}

/** 帖子查询参数 */
export interface ForumPostQuery {
  keyword?: string;
  categoryId?: string;
  pageNum?: number;
  pageSize?: number;
}

/** ========== 论坛帖子 API ========== */

/** 获取帖子列表 */
export function fetchForumPostList(params?: ForumPostQuery) {
  return request<{ data: ForumPost[]; totalCount: number }>({
    url: '/community/forum/post/list',
    method: 'post',
    data: params
  });
}

/** 获取帖子详情 */
export function fetchForumPostDetail(id: string) {
  return request<ForumPost>({
    url: `/community/forum/post/${id}`,
    method: 'get'
  });
}

/** 发布帖子 */
export function fetchForumPostCreate(data: ForumPostCreateDTO) {
  return request<string>({
    url: '/community/forum/post',
    method: 'post',
    data
  });
}

/** 更新帖子 */
export function fetchForumPostUpdate(id: string, data: Partial<ForumPostCreateDTO>) {
  return request<void>({
    url: `/community/forum/post/${id}`,
    method: 'put',
    data
  });
}

/** 删除帖子 */
export function fetchForumPostDelete(id: string) {
  return request<void>({
    url: `/community/forum/post/${id}`,
    method: 'delete'
  });
}

/** 点赞帖子 */
export function fetchForumPostLike(id: string) {
  return request<void>({
    url: `/community/forum/post/${id}/like`,
    method: 'post'
  });
}

/** ========== 论坛分类 API ========== */

/** 获取分类列表 */
export function fetchForumCategoryList() {
  return request<ForumCategory[]>({
    url: '/community/forum/category/list',
    method: 'get'
  });
}

/** ========== 论坛公告 API ========== */

/** 获取公告列表 */
export function fetchForumAnnouncementList() {
  return request<ForumAnnouncement[]>({
    url: '/community/forum/announcement/list',
    method: 'get'
  });
}

/** 获取公告详情 */
export function fetchForumAnnouncementDetail(id: string) {
  return request<ForumAnnouncement>({
    url: `/community/forum/announcement/${id}`,
    method: 'get'
  });
}
