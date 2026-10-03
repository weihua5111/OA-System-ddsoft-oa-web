/**
 * 笔记模块 API
 * FlowEngine 社区 OA 模块
 */
import { request } from '@/service/request';
import type {
  NoteCategoryItem,
  NoteCommentItem,
  NoteDetail,
  NoteItem,
  NoteQuery,
  NoteSaveParams,
  NoteShareParams,
  NoteTagItem
} from '@/types/api/notes';

/** ========== 笔记（Note）API ========== */

/**
 * 获取笔记列表
 */
export function fetchNoteList(params?: NoteQuery) {
  return request<{ data: NoteItem[]; totalCount: number }>({
    url: '/community/oa/note/list',
    method: 'get',
    params
  });
}

/**
 * 获取笔记详情
 */
export function fetchNoteDetail(id: string) {
  return request<NoteDetail>({
    url: `/community/oa/note/${id}`,
    method: 'get'
  });
}

/**
 * 保存笔记（新增或更新）
 */
export function saveNote(data: NoteSaveParams) {
  return request<string>({
    url: '/community/oa/note',
    method: 'post',
    data
  });
}

/**
 * 删除笔记
 */
export function deleteNote(id: string) {
  return request<void>({
    url: `/community/oa/note/${id}`,
    method: 'delete'
  });
}

/**
 * 移动笔记到分类
 */
export function moveNoteToCategory(id: string, categoryId: string) {
  return request<void>({
    url: `/community/oa/note/${id}/move`,
    method: 'put',
    params: { categoryId }
  });
}

/**
 * 分享笔记
 */
export function shareNote(data: NoteShareParams) {
  return request<string>({
    url: '/community/oa/note/share',
    method: 'post',
    data
  });
}

/**
 * 获取笔记回收站列表
 */
export function fetchNoteRecycleBin() {
  return request<NoteItem[]>({
    url: '/community/oa/note/recycle-bin',
    method: 'get'
  });
}

/**
 * 恢复笔记
 */
export function restoreNote(id: string) {
  return request<void>({
    url: `/community/oa/note/${id}/restore`,
    method: 'put'
  });
}

/**
 * 彻底删除笔记
 */
export function permanentlyDeleteNote(id: string) {
  return request<void>({
    url: `/community/oa/note/${id}/permanent`,
    method: 'delete'
  });
}

/**
 * 清空回收站
 */
export function emptyRecycleBin() {
  return request<void>({
    url: '/community/oa/note/recycle-bin/empty',
    method: 'delete'
  });
}

/**
 * 收藏笔记
 */
export function favoriteNote(id: string) {
  return request<void>({
    url: `/community/oa/note/${id}/favorite`,
    method: 'post'
  });
}

/**
 * 取消收藏笔记
 */
export function unfavoriteNote(id: string) {
  return request<void>({
    url: `/community/oa/note/${id}/unfavorite`,
    method: 'delete'
  });
}

/**
 * 获取收藏笔记列表
 */
export function fetchFavoriteNotes() {
  return request<NoteItem[]>({
    url: '/community/oa/note/favorites',
    method: 'get'
  });
}

/** ========== 笔记标签（NoteTag）API ========== */

/**
 * 获取标签列表
 */
export function fetchTagList() {
  return request<NoteTagItem[]>({
    url: '/community/oa/note/tag/list',
    method: 'get'
  });
}

/**
 * 获取标签详情
 */
export function fetchTagDetail(id: string) {
  return request<NoteTagItem>({
    url: `/community/oa/note/tag/${id}`,
    method: 'get'
  });
}

/**
 * 保存标签（新增或更新）
 */
export function saveTag(data: { id?: string; name: string; color?: string }) {
  return request<string>({
    url: '/community/oa/note/tag',
    method: 'post',
    data
  });
}

/**
 * 删除标签
 */
export function deleteTag(id: string) {
  return request<void>({
    url: `/community/oa/note/tag/${id}`,
    method: 'delete'
  });
}

/**
 * 给笔记添加标签
 */
export function addTagToNote(noteId: string, tagId: string) {
  return request<void>({
    url: `/community/oa/note/${noteId}/tag/${tagId}`,
    method: 'post'
  });
}

/**
 * 移除笔记标签
 */
export function removeTagFromNote(noteId: string, tagId: string) {
  return request<void>({
    url: `/community/oa/note/${noteId}/tag/${tagId}`,
    method: 'delete'
  });
}

/** ========== 笔记分类（NoteCategory）API ========== */

/**
 * 获取分类列表
 */
export function fetchCategoryList() {
  return request<NoteCategoryItem[]>({
    url: '/community/oa/note/category/list',
    method: 'get'
  });
}

/**
 * 获取分类详情
 */
export function fetchCategoryDetail(id: string) {
  return request<NoteCategoryItem>({
    url: `/community/oa/note/category/${id}`,
    method: 'get'
  });
}

/**
 * 保存分类（新增或更新）
 */
export function saveCategory(data: { id?: string; name: string; parentId?: string; sortOrder?: number }) {
  return request<string>({
    url: '/community/oa/note/category',
    method: 'post',
    data
  });
}

/**
 * 删除分类
 */
export function deleteCategory(id: string) {
  return request<void>({
    url: `/community/oa/note/category/${id}`,
    method: 'delete'
  });
}

/**
 * 移动分类
 */
export function moveCategory(id: string, parentId: string) {
  return request<void>({
    url: `/community/oa/note/category/${id}/move`,
    method: 'put',
    params: { parentId }
  });
}

/** ========== 笔记评论（NoteComment）API ========== */

/**
 * 获取评论列表
 */
export function fetchCommentList(noteId: string) {
  return request<NoteCommentItem[]>({
    url: `/community/oa/note/${noteId}/comment/list`,
    method: 'get'
  });
}

/**
 * 添加评论
 */
export function addComment(data: { noteId: string; content: string; parentId?: string }) {
  return request<string>({
    url: '/community/oa/note/comment',
    method: 'post',
    data
  });
}

/**
 * 删除评论
 */
export function deleteComment(id: string) {
  return request<void>({
    url: `/community/oa/note/comment/${id}`,
    method: 'delete'
  });
}

/**
 * 点赞评论
 */
export function likeComment(id: string) {
  return request<void>({
    url: `/community/oa/note/comment/${id}/like`,
    method: 'post'
  });
}
