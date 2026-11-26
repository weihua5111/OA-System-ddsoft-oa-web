/**
 * 在线表单模块 API
 * @description 提供在线表单的 CRUD、版本管理、分享、评论等功能
 */
import { request } from '@/service/request';
import { assertUploadableFile } from '@/utils/upload-guard';
import type {
  BatchExportParams,
  ExcelExportParams,
  ExcelImportResult,
  ExportHistoryQuery,
  ExportHistoryRecord,
  ExportSetting,
  OnlineForm,
  OnlineFormComment,
  OnlineFormContent,
  OnlineFormCreate,
  OnlineFormQuery,
  OnlineFormShare,
  OnlineFormUpdate,
  OnlineFormVersion
} from './types';

// ============================================================
// 表单 CRUD
// ============================================================

/** 查询表单列表 */
export function fetchOnlineFormList(params?: OnlineFormQuery) {
  return request<OnlineForm[]>({
    url: '/fe/onlineform/list',
    method: 'post',
    data: params
  });
}

/** 获取表单详情 */
export function fetchOnlineFormDetail(id: string) {
  return request<OnlineForm>({
    url: `/fe/onlineform/${id}`,
    method: 'get'
  });
}

/** 创建表单 */
export function createOnlineForm(data: OnlineFormCreate) {
  return request<OnlineForm>({
    url: '/fe/onlineform',
    method: 'post',
    data
  });
}

/** 更新表单 */
export function updateOnlineForm(data: OnlineFormUpdate) {
  return request<OnlineForm>({
    url: `/fe/onlineform/${data.id}`,
    method: 'put',
    data
  });
}

/** 删除表单 */
export function deleteOnlineForm(id: string) {
  return request<void>({
    url: `/fe/onlineform/${id}`,
    method: 'delete'
  });
}

/** 批量删除表单 */
export function deleteOnlineFormBatch(ids: string[]) {
  return request<void>({
    url: '/fe/onlineform/deleteBatch',
    method: 'post',
    data: ids
  });
}

/** 增加查看次数 */
export function addOnlineFormViewCount(id: string) {
  return request<void>({
    url: `/fe/onlineform/${id}/view`,
    method: 'get'
  });
}

// ============================================================
// 收藏与订阅
// ============================================================

/** 收藏表单 */
export function collectOnlineForm(id: string) {
  return request<void>({
    url: `/fe/onlineform/${id}/collect`,
    method: 'post'
  });
}

/** 取消收藏 */
export function uncollectOnlineForm(id: string) {
  return request<void>({
    url: `/fe/onlineform/${id}/collect`,
    method: 'delete'
  });
}

/** 获取收藏用户列表 */
export function fetchOnlineFormCollectUsers(id: string) {
  return request<OnlineForm[]>({
    url: `/fe/onlineform/${id}/collect/list`,
    method: 'get'
  });
}

/** 订阅表单 */
export function subscribeOnlineForm(id: string) {
  return request<void>({
    url: `/fe/onlineform/${id}/subscribe`,
    method: 'post'
  });
}

/** 取消订阅 */
export function unsubscribeOnlineForm(id: string) {
  return request<void>({
    url: `/fe/onlineform/${id}/subscribe`,
    method: 'delete'
  });
}

/** 获取用户权限 */
export function fetchOnlineFormPermission(id: string) {
  return request<OnlineForm>({
    url: `/fe/onlineform/${id}/permission`,
    method: 'get'
  });
}

// ============================================================
// 表单内容
// ============================================================

/** 获取表单内容 */
export function fetchOnlineFormContent(id: string) {
  return request<OnlineFormContent>({
    url: `/fe/onlineform/content/${id}`,
    method: 'get'
  });
}

/** 获取用户表单内容 */
export function fetchUserOnlineFormContent(id: string, userId: number) {
  return request<OnlineFormContent>({
    url: `/fe/onlineform/content/${id}/user`,
    method: 'get',
    params: { userId }
  });
}

/** 保存表单内容（自动保存） */
export function saveOnlineFormContent(data: { formId: string; content: string; userId?: number }) {
  return request<void>({
    url: '/fe/onlineform/content/save',
    method: 'post',
    data
  });
}

/** 保存表单内容（按钮触发） */
export function saveOnlineFormContentButton(data: { formId: string; content: string; userId?: number }) {
  return request<void>({
    url: '/fe/onlineform/content/save/button',
    method: 'post',
    data
  });
}

// ============================================================
// 版本管理
// ============================================================

/** 获取版本列表 */
export function fetchOnlineFormVersionList(formId: string) {
  return request<OnlineFormVersion[]>({
    url: `/fe/onlineform/version/${formId}`,
    method: 'get'
  });
}

/** 保存版本 */
export function saveOnlineFormVersion(data: { formId: string; versionName?: string; content: string }) {
  return request<void>({
    url: '/fe/onlineform/version/save',
    method: 'post',
    data
  });
}

// ============================================================
// 分享管理
// ============================================================

/** 获取分享链接 */
export function fetchOnlineFormShareUrls(formId: string) {
  return request<Record<string, string>>({
    url: `/fe/onlineform/${formId}/share/url`,
    method: 'get'
  });
}

/** 保存分享 */
export function saveOnlineFormShare(data: OnlineFormShare) {
  return request<OnlineFormShare>({
    url: '/fe/onlineform/share/save',
    method: 'post',
    data
  });
}

/** 获取分享列表 */
export function fetchOnlineFormShareList(formId: string) {
  return request<OnlineFormShare[]>({
    url: `/fe/onlineform/share/list/${formId}`,
    method: 'get'
  });
}

/** 取消分享 */
export function deleteOnlineFormShare(shareId: string) {
  return request<void>({
    url: '/fe/onlineform/share/delete',
    method: 'post',
    params: { shareId }
  });
}

// ============================================================
// 评论管理
// ============================================================

/** 获取评论列表 */
export function fetchOnlineFormCommentList(formId: string) {
  return request<OnlineFormComment[]>({
    url: `/fe/onlineform/comment/${formId}`,
    method: 'get'
  });
}

/** 添加评论 */
export function addOnlineFormComment(data: { formId: string; content: string; parentId?: string }) {
  return request<OnlineFormComment>({
    url: '/fe/onlineform/comment/add',
    method: 'post',
    data
  });
}

/** 删除评论 */
export function deleteOnlineFormComment(id: string) {
  return request<void>({
    url: '/fe/onlineform/comment/delete',
    method: 'post',
    params: { id }
  });
}

/** 点赞评论 */
export function likeOnlineFormComment(id: string) {
  return request<void>({
    url: `/fe/onlineform/comment/like/${id}`,
    method: 'get'
  });
}

// ============================================================
// Excel 导入导出
// ============================================================

/** 上传并导入Excel */
export function importOnlineFormExcel(file: File) {
  // 20261126-chenweihua：上传前拦截可执行/脚本类文件
  assertUploadableFile(file);
  const formData = new FormData();
  formData.append('file', file);
  return request<ExcelImportResult>({
    url: '/fe/onlineform/excel/import',
    method: 'post',
    data: formData
  });
}

/** 获取Excel的Sheet列表 */
export function fetchOnlineFormExcelSheets(filePath: string) {
  return request<string[]>({
    url: '/fe/onlineform/excel/sheets',
    method: 'get',
    params: { filePath }
  });
}

/** 导出Excel */
export function exportOnlineFormExcel(data: ExcelExportParams) {
  return request<{ filePath: string; fileName: string }>({
    url: '/fe/onlineform/excel/export',
    method: 'post',
    data
  });
}

/** 下载Excel */
export function downloadOnlineFormExcel(filePath: string, fileName?: string) {
  return request<Blob>({
    url: '/fe/onlineform/excel/download',
    method: 'get',
    params: { filePath, fileName },
    responseType: 'blob'
  });
}

/** 批量导入 */
export function batchImportOnlineFormExcel(filePath: string, startSheet: number = 0) {
  return request<Record<string, unknown>[]>({
    url: '/fe/onlineform/excel/batch-import',
    method: 'post',
    params: { filePath, startSheet }
  });
}

// ============================================================
// 导出管理
// ============================================================

/** 查询导出历史记录 */
export function fetchExportHistory(params?: ExportHistoryQuery) {
  return request<ExportHistoryRecord[]>({
    url: '/fe/onlineform/export/history',
    method: 'get',
    params
  });
}

/** 删除导出历史记录 */
export function deleteExportHistory(id: string) {
  return request<void>({
    url: '/fe/onlineform/export/history/delete',
    method: 'post',
    params: { id }
  });
}

/** 批量删除导出历史记录 */
export function deleteExportHistoryBatch(ids: string[]) {
  return request<void>({
    url: '/fe/onlineform/export/history/deleteBatch',
    method: 'post',
    data: ids
  });
}

/** 获取导出配置 */
export function fetchExportSetting(formId: string) {
  return request<ExportSetting>({
    url: `/fe/onlineform/export/setting/${formId}`,
    method: 'get'
  });
}

/** 保存导出配置 */
export function saveExportSetting(data: ExportSetting) {
  return request<void>({
    url: '/fe/onlineform/export/setting/save',
    method: 'post',
    data
  });
}

/** 批量导出表单 */
export function batchExportOnlineForms(data: BatchExportParams) {
  return request<{ zipPath: string; fileName: string; fileCount: number }>({
    url: '/fe/onlineform/export/batch',
    method: 'post',
    data
  });
}

/** 下载批量导出文件 */
export function downloadBatchExport(zipPath: string, fileName?: string) {
  return request<Blob>({
    url: '/fe/onlineform/export/download-batch',
    method: 'get',
    params: { zipPath, fileName },
    responseType: 'blob'
  });
}

/** 获取导出数据（分页，大数据量时） */
export function fetchExportDataPaged(params: { formId: string; pageNo: number; pageSize: number; columns?: string[] }) {
  return request<{
    list: Record<string, unknown>[];
    total: number;
    pageNo: number;
    pageSize: number;
  }>({
    url: '/fe/onlineform/export/data/paged',
    method: 'get',
    params
  });
}
