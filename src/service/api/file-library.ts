/**
 * 文件库管理 API
 * 对接前端后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 更新日期：2026-04-28
 */
import { request } from '@/service/request';

// ============================================================================
// 类型定义
// ============================================================================

/** 文件库列表项 */
export interface FileLibraryItem {
  id: string | number;
  haoFileManagerId: string | number;
  libraryName: string;
  libraryCategory: string;
  cover?: string;
  coverUrl?: string;
  title?: string;
  color?: string;
  fontSize?: string;
  backgroundImageUrl?: string;
  layout?: string;
  tabNum?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
}

/** 文件库文件项 */
export interface FileLibraryFileItem {
  id: string | number;
  fileShowName: string;
  fileSize: number;
  fileType: string;
  fileHref: string;
  libraryThumbnailPath?: string;
  createTime?: string;
}

/** 文件库完整信息*/
export interface FileLibraryFullInfo {
  library: FileLibraryItem;
  dirs: FileLibraryFileItem[];
  tabFiles: Record<string, { list: FileLibraryFileItem[]; total: number; pageNo: number }>;
}

/** 文件完整性检查结果*/
export interface FileIntegrityResult {
  totalCount: number;
  existingCount: number;
  missingCount: number;
  checkPath: string;
  existingFiles: FileIntegrityFile[];
  missingFiles: FileIntegrityFile[];
}

/** 完整性检查文件项 */
export interface FileIntegrityFile {
  id: string | number;
  fileName: string;
  parentPath: string;
  fileSize: number;
  lastModified: string;
  createDate: string;
  canRegenerate: boolean;
  fileHref?: string;
}

// ============================================================================
// Admin 路径 API (兼容旧版)
// ============================================================================

/** 获取文件库列表 (Admin路径) */
export function fetchGetFileLibraryList(params?: {
  pageNum?: number;
  pageSize?: number;
  libraryName?: string;
}) {
  return request<{ rows: FileLibraryItem[]; total: number }>({
    url: '/admin/file_manager/haoFileManagerSetting/list',
    method: 'get',
    params
  });
}

/** 获取文件库信息 (Admin路径) */
export function fetchGetFileLibraryDetail(haoFileManagerId: string | number) {
  return request<FileLibraryItem>({
    url: '/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId',
    method: 'get',
    params: { haoFileManagerId }
  });
}

/** 获取文件库完整信息 (Admin路径) */
export function fetchGetFileLibraryFullInfo(params: {
  haoFileManagerId: string | number;
  tabPageSize?: number;
  needCovers?: boolean;
}) {
  return request<FileLibraryFullInfo>({
    url: '/admin/file_manager/getLibraryFullInfo',
    method: 'post',
    params
  });
}

/** 创建/更新文件库 (Admin路径) */
export function fetchSaveFileLibrary(params: Partial<FileLibraryItem> & { haoFileManagerId: string | number }) {
  return request<boolean>({
    url: '/admin/file_manager/haoFileManagerSetting/add',
    method: 'post',
    data: params
  });
}

/** 删除文件库 (Admin路径) */
export function fetchDeleteFileLibrary(haoFileManagerId: string | number) {
  return request<boolean>({
    url: `/admin/file_manager/haoFileManagerSetting/${haoFileManagerId}`,
    method: 'delete'
  });
}

/** 获取子文件夹列表 */
export function fetchGetFileChildLevelInfo(fileId: string | number) {
  return request<FileLibraryFileItem[]>({
    url: '/admin/file_manager/getFileChildLevelInfoById',
    method: 'get',
    params: { fileId }
  });
}

/** 获取子文件夹里的文件列表 */
export function fetchGetFileChildLevelFileInfo(params: {
  fileId: string | number;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ data: FileLibraryFileItem[]; pageNo: number; totalCount: number }>({
    url: '/admin/file_manager/getFileChildLevelFileInfoById',
    method: 'get',
    params
  });
}

/** 文件库内搜索 (Admin路径) */
export function fetchSearchFileLibrary(params: {
  haoFileManagerId: string | number;
  fileName: string;
}) {
  return request<FileLibraryFileItem[]>({
    url: '/admin/file_manager/seleteFileChildLevelFileInfoByIdAndName',
    method: 'get',
    params
  });
}

/** ✅ 20260604-100%对齐：检查文件完整性 (Admin路径) */
export function fetchCheckFileIntegrity(params: { parentPath?: string }) {
  return request<FileIntegrityResult>({
    url: '/admin/file_manager/checkFileIntegrity',
    method: 'get',
    params
  });
}

/** ✅ 20260604-100%对齐：批量删除缺失文件记录 (Admin路径)
 * 旧系统参数：data: [fileId1, fileId2, ...] - 直接传数组
 */
export function fetchBatchDeleteMissingFiles(fileIds: (string | number)[]) {
  return request<{ successCount: number }>({
    url: '/admin/file_manager/batchDeleteMissingFiles',
    method: 'post',
    data: fileIds
  });
}

/** ✅ 20260604-100%对齐：重新生成系统文件 (Admin路径)
 * 旧系统参数：POST /admin/file_manager/regenerateSystemFile?fileId=xxx
 */
export function fetchRegenerateFile(fileId: string | number) {
  return request<{ success: boolean }>({
    url: '/admin/file_manager/regenerateSystemFile',
    method: 'post',
    params: { fileId }
  });
}

/** ✅ 20260604-100%对齐：重建历史Excel文件 (Admin路径)
 * 旧系统参数：POST /admin/file_manager/rebuildHistoricalExcelFileById?fileId=xxx
 */
export function fetchRebuildHistoricalData(fileId: string | number) {
  return request<{ successCount: number }>({
    url: '/admin/file_manager/rebuildHistoricalExcelFileById',
    method: 'post',
    params: { fileId }
  });
}

/** ✅ 20260604-100%对齐：强制重建历史Excel文件 (Admin路径)
 * 旧系统参数：POST /admin/file_manager/forceRebuildHistoricalExcelFileById
 * 旧系统参数格式：data: { fileId: xxx }
 */
export function fetchForceRebuildHistoricalData(params: { fileId: string | number }) {
  return request<{ successCount: number }>({
    url: '/admin/file_manager/forceRebuildHistoricalExcelFileById',
    method: 'post',
    data: params
  });
}

/** ✅ 20260604-100%对齐：通过origUrl调用flowsvc重建历史数据
 * 旧系统baseURL: '/flowhost', url: '/rebuild/historicalData/rebuildByOrigUrl'
 */
export function fetchRebuildHistoricalDataByOrigUrl(params: { origUrl: string; fileName?: string }) {
  return request<{ success: boolean; successCount?: number; message?: string }>({
    baseURL: '/flowhost',
    url: '/rebuild/historicalData/rebuildByOrigUrl',
    method: 'post',
    params: params
  });
}

/** ✅ 20260604-100%对齐：通过文件ID重建历史数据
 * 用于存在文件的批量操作
 */
export function fetchRebuildHistoricalDataByFileId(fileId: string | number) {
  return request<{ success: boolean; successCount?: number; message?: string }>({
    url: '/admin/file_manager/rebuild-by-fileId',
    method: 'post',
    data: { fileId }
  });
}

/** ✅ 20260604-100%对齐：重置流程重建记录
 * 用于新检查开始时重置，避免重复调用flowsvc
 */
export function fetchResetFlowRebuiltSet() {
  return request<{ success: boolean }>({
    url: '/admin/file_manager/resetFlowRebuiltSet',
    method: 'post'
  });
}

// ============================================================================
// 新版 /fe/* API (现代化路径)
// ============================================================================

/**
 * 文库管理 API (/fe/file/library-manager/*)
 */

/** 获取文库列表 */
export function fetchGetLibraryList(params?: { pageNum?: number; pageSize?: number; libraryName?: string }) {
  return request<{ rows: FileLibraryItem[]; total: number }>({
    url: '/fe/file/library-manager/list',
    method: 'get',
    params
  });
}

/** 获取所有文库（不分页） */
export function fetchGetAllLibraries() {
  return request<FileLibraryItem[]>({
    url: '/fe/file/library-manager/all',
    method: 'get'
  });
}

/** 获取文库详情 */
export function fetchGetLibraryDetailById(libraryId: string | number) {
  return request<FileLibraryItem>({
    url: `/fe/file/library-manager/${libraryId}`,
    method: 'get'
  });
}

/** 创建文库 */
export function fetchCreateLibrary(params: Partial<FileLibraryItem>) {
  return request<{ id: number }>({
    url: '/fe/file/library-manager',
    method: 'post',
    data: params
  });
}

/** 更新文库 */
export function fetchUpdateLibrary(libraryId: string | number, params: Partial<FileLibraryItem>) {
  return request({
    url: `/fe/file/library-manager/${libraryId}`,
    method: 'put',
    data: params
  });
}

/** 删除文库 */
export function fetchDeleteLibrary(libraryId: string | number) {
  return request({
    url: `/fe/file/library-manager/${libraryId}`,
    method: 'delete'
  });
}

/**
 * 封面生成 API (/fe/file/cover/*)
 */

/** 生成 PDF 封面 */
export function fetchGenerateCover(fileId: string | number) {
  return request<{ coverUrl: string }>({
    url: '/fe/file/cover/generate',
    method: 'post',
    params: { fileId }
  });
}

/** 批量生成 PDF 封面 */
export function fetchBatchGenerateCoversNew(fileIds: (string | number)[]) {
  return request<Record<string, string>>({
    url: '/fe/file/cover/batch-generate',
    method: 'post',
    data: fileIds
  });
}

/**
 * 日志 API (/fe/file/log/*)
 */

/** 记录下载日志并获取下载链接 */
export function fetchRecordDownload(params: { fileId: string | number; ip?: string; device?: string }) {
  return request<{ downloadUrl: string }>({
    url: '/fe/file/log/download',
    method: 'post',
    data: params
  });
}

/** 文库内搜索 */
export function fetchSearchInLibrary(params: {
  libraryId: string | number;
  keyword: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: FileLibraryFileItem[]; total: number }>({
    url: '/fe/file/library/search',
    method: 'get',
    params
  });
}

/**
 * 文件树 API (/fe/file/tree)
 */

/** 获取文件树形目录 */
export interface FileTreeNode {
  id: number;
  fileName: string;
  fileType: string;
  children?: FileTreeNode[];
}

export function fetchGetFileTree(params?: { parentId?: string | number; recursive?: boolean }) {
  return request<FileTreeNode[]>({
    url: '/fe/file/tree',
    method: 'post',
    data: params
  });
}
