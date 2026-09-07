/**
 * 文件预览 API 模块
 *
 * 提供文件预览相关的 API 调用
 */
import { request } from '@/service/request';
import type {
  FileInfo,
  FileAuth,
  FileDetailResponse,
  CollectResponse,
  ShareResponse
} from './file-preview-types';

/** ==================== 文件操作 API ==================== */

/**
 * 获取文件详情
 *
 * @description 根据文件ID获取文件的完整信息
 * @param fileId 文件ID
 */
export async function fetchFileDetail(fileId: string | number): Promise<FileDetailResponse> {
  return request<FileDetailResponse>({
    url: '/fe/file_manager/fileInfo',
    method: 'get',
    params: { fileId }
  });
}

/**
 * 获取文件信息（简化版）
 *
 * @description 根据文件ID获取文件基本信息
 */
export async function fetchGetFileInfoToById(params: { fileId: string | number }) {
  return request<{
    id: string | number;
    fileShowName: string;
    fileSize: number;
    fileType: string;
    fileHref: string;
    thumbnailPath?: string;
    libraryThumbnailPath?: string;
    createByName?: string;
    createDate?: string;
    origUrl?: string;
    collectType?: number;
    authRel?: FileAuth;
  }>({
    url: '/fe/file_manager/getFileInfoToById',
    method: 'get',
    params
  });
}

/**
 * 添加/取消收藏
 *
 * @param params.fileId 文件ID
 * @param params.type 1-收藏 2-取消收藏
 */
export async function fetchAddFileInCollect(params: { fileId: string | number; type: number }) {
  return request<CollectResponse>({
    url: '/fe/file_manager/addFileInCollect',
    method: 'get',
    params
  });
}

/**
 * 获取文件日志
 */
export async function fetchFindLog(params: {
  fileId: string | number;
  pageSize?: number;
  pageNo?: number;
  type?: number;
}) {
  return request<{
    code: string;
    message?: string;
    data?: Array<{
      id: string | number;
      fileId: string | number;
      operationType: string;
      operatorName: string;
      operationTime: string;
      description?: string;
    }>;
  }>({
    url: '/fe/file_manager/findLog',
    method: 'get',
    params
  });
}

/**
 * 添加文件日志
 */
export async function fetchAddLogByFileId(params: { fileId: string | number }) {
  return request({
    url: '/fe/file_manager/addLogByFileId',
    method: 'get',
    params
  });
}

/**
 * 分享文件给用户
 */
export async function fetchShareToUser(data: {
  fileId: string | number;
  users: (string | number)[];
  pcAccessUrl?: string;
  appAccessUrl?: string;
}) {
  return request<ShareResponse>({
    url: '/fe/file_manager/shareToUser',
    method: 'post',
    data
  });
}

/**
 * 验证 Token
 */
export async function fetchVerificationToken(params: { userAccessToken: string }) {
  return request<{
    code: string;
    message?: string;
  }>({
    url: '/fe/file_manager/verificationToken',
    method: 'get',
    params
  });
}

/** ==================== 预览 API ==================== */

/**
 * 获取文件预览URL（kkFileView）
 *
 * @description 通过kkFileView获取文件预览URL
 * @param fileId 文件ID
 */
export async function fetchFilePreviewUrl(fileId: string | number) {
  return request<{
    url: string;
    previewType: string;
    mode?: string;
    options?: {
      fileUrl?: string;
      reason?: string;
    };
    message?: string;
  }>({
    url: `/api/file/preview/${fileId}`,
    method: 'get'
  });
}

/**
 * 在线预览（iframe 方式）
 *
 * @description 获取在线预览的 iframe URL
 */
export async function fetchOnlinePreviewUrl(params: { url: string }) {
  return request<{ url: string }>({
    url: '/fe/file_manager/onlinePreview/onlinePreview',
    method: 'get',
    params
  });
}

/**
 * PDF 在线预览
 *
 * @description 获取转换后的 PDF 文件
 */
export async function fetchPdfPreview(params: {
  fileId: string | number;
  /** 分页范围，格式如 "1-10" */
  pageRange?: string;
}) {
  return request<ArrayBuffer>({
    url: '/fe/file_manager/preview/onlinePreview',
    method: 'get',
    params,
    responseType: 'arraybuffer'
  });
}

/**
 * 文件下载
 *
 * @description 获取文件下载链接
 */
export function getFileDownloadUrl(fileHref: string, fileName?: string): string {
  const params = new URLSearchParams();
  if (fileHref) {
    params.append('path', fileHref);
  }
  const baseUrl = `/api/fe/file_manager/download${params.toString() ? '?' + params.toString() : ''}`;
  return baseUrl;
}

/**
 * 触发文件下载
 */
export function downloadFile(fileHref: string, fileName: string) {
  const url = getFileDownloadUrl(fileHref, fileName);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
}

/** ==================== OpenOffice API ==================== */

/**
 * OpenOffice 编辑器地址
 */
export const OPENOFFICE_EDITOR_URL = '/api/fe/OfficeEditor/open';

/**
 * 获取 OpenOffice 编辑地址
 */
export function getOpenOfficeEditorUrl(id: string, temp?: boolean): string {
  let url = `${OPENOFFICE_EDITOR_URL}?id=${id}`;
  if (temp) {
    url += '&t=1';
  }
  return url;
}

/** ==================== Excel筛选规则 API ==================== */

/**
 * Excel筛选规则 - 过滤条件
 */
export interface XlsFilterItem {
  filterMode: 'column' | 'cell';
  modeVal: string;
  fixedVal?: string;
  expression?: string;
  fileId?: string | number;
  sheetName?: string;
  cell?: string;
}

/**
 * Excel筛选规则 - 文件配置
 */
export interface XlsFilterFile {
  fileId: string | number;
  sheetName: string;
  startColumn: string;
  endColumn: string;
  openFileType: string;
}

/**
 * Excel筛选规则 - 完整规则
 */
export interface XlsFilteringRule {
  filter: XlsFilterItem[];
  file: XlsFilterFile;
}

/**
 * Excel筛选规则 - 用户规则响应
 */
export interface XlsUserFilteringResponse {
  code: string;
  message?: string;
  data?: {
    fileId: string | number;
    fileUrl: string;
    filteringRule?: string;
  };
}

/**
 * 获取用户Excel筛选规则
 *
 * @description 获取用户对指定文件的筛选规则配置
 * @param fileId 文件ID
 */
export async function fetchUserFileFilteringRule(fileId: string | number): Promise<XlsUserFilteringResponse> {
  return request<XlsUserFilteringResponse>({
    url: '/fe/file_manager/getUserFileFilteringRule',
    method: 'get',
    params: { fileId }
  });
}

/**
 * 创建筛选后的链接文件
 *
 * @description 根据筛选规则生成一个新的筛选后的文件链接
 */
export async function fetchCreateLinkFile(data: {
  fileId: string | number;
  sheetName: string;
  startColumn: string;
  endColumn: string;
  openFileType: string;
  filterList: Array<{ column?: string; cell?: string; value: string }>;
  setValList: Array<{ column?: string; cell?: string; value: string }>;
}) {
  return request<{
    code: string;
    message?: string;
    data?: {
      fileId: string | number;
      fileUrl: string;
    };
  }>({
    url: '/fe/fileContentReading/createLinkFile',
    method: 'post',
    data
  });
}

/**
 * 获取在线预览地址
 *
 * @description 组合预览URL并返回base64编码后的URL
 */
export function getOnlinePreviewUrl(previewSource: string, fileUrl: string): string {
  const encodedUrl = btoa(previewSource + fileUrl);
  return `/onlineFilePreview/onlinePreview?url=${encodeURIComponent(encodedUrl)}`;
}
