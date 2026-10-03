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

/** 文件库完整信息 */
export interface FileLibraryFullInfo {
  library: FileLibraryItem;
  dirs: FileLibraryFileItem[];
  tabFiles: Record<string, { list: FileLibraryFileItem[]; total: number; pageNo: number }>;
}

/** 文件完整性检查结果 */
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

// ✅ 20261003-陈伟华：清理审计第 10 项确认的死函数（全仓库 0 调用方）：
// 删除 fetchGetFileChildLevelInfo / fetchGetLibraryList / fetchGetAllLibraries /
// fetchGetLibraryDetailById / fetchCreateLibrary / fetchUpdateLibrary / fetchDeleteLibrary /
// fetchGenerateCover / fetchBatchGenerateCoversNew / fetchRecordDownload / fetchSearchInLibrary /
// fetchGetFileTree / FileTreeNode——其中 library-manager/cover/logs/tree 同名同 URL 函数
// 在 file.ts 已有唯一实现，此处为历史重复定义；fetchBatchGenerateCovers 由 detail/index.vue
// 从 file.ts 正确导入（file-library 从未导出该名称）。保留函数均有实际调用方，功能不受影响。

// ✅ 20261002-陈伟华：P0-3/P1-5 修复——本节 Admin 路径前后缀全面对齐后端真实路由：
// - 完整性检查相关（fetchCheckFileIntegrity / batchDeleteMissingFiles / regenerateSystemFile /
//   rebuildHistoricalExcelFileById / forceRebuildHistoricalExcelFileById / rebuild-by-fileId /
//   resetFlowRebuiltSet 等 7 处）：后端 FileIntegrityController 类级路由为 /admin/file_integrity_check，
//   原 /admin/file_manager/* 全部 404；
// - 文件库相关（haoFileManagerSetting/*、getLibraryFullInfo、getFileChildLevelInfoById 等 8 处）：
//   后端 AdminFileLibrarySettingController 类级路由为 /admin/file_library，原 /admin/file_manager/* 全部 404。

/** 获取文件库列表 (Admin路径) */
export function fetchGetFileLibraryList(params?: { pageNum?: number; pageSize?: number; libraryName?: string }) {
  return request<{ rows: FileLibraryItem[]; total: number }>({
    url: '/admin/file_library/haoFileManagerSetting/list',
    method: 'get',
    params
  });
}

/** 获取文件库信息 (Admin路径) */
export function fetchGetFileLibraryDetail(haoFileManagerId: string | number) {
  return request<FileLibraryItem>({
    url: '/admin/file_library/haoFileManagerSetting/queryByhaoFileManagerId',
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
    url: '/admin/file_library/getLibraryFullInfo',
    method: 'post',
    params
  });
}

/** 创建/更新文件库 (Admin路径) */
export function fetchSaveFileLibrary(params: Partial<FileLibraryItem> & { haoFileManagerId: string | number }) {
  return request<boolean>({
    url: '/admin/file_library/haoFileManagerSetting/add',
    method: 'post',
    data: params
  });
}

/** 删除文件库 (Admin路径) */
export function fetchDeleteFileLibrary(haoFileManagerId: string | number) {
  return request<boolean>({
    url: `/admin/file_library/haoFileManagerSetting/${haoFileManagerId}`,
    method: 'delete'
  });
}

/** 获取子文件夹里的文件列表 */
export function fetchGetFileChildLevelFileInfo(params: {
  fileId: string | number;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ data: FileLibraryFileItem[]; pageNo: number; totalCount: number }>({
    url: '/admin/file_library/getFileChildLevelFileInfoById',
    method: 'get',
    params
  });
}

/** 文件库内搜索 (Admin路径) */
export function fetchSearchFileLibrary(params: { haoFileManagerId: string | number; fileName: string }) {
  return request<FileLibraryFileItem[]>({
    url: '/admin/file_library/seleteFileChildLevelFileInfoByIdAndName',
    method: 'get',
    params
  });
}

/** ✅ 20260604-100%对齐：检查文件完整性 (Admin路径) */
export function fetchCheckFileIntegrity(params: { parentPath?: string }) {
  return request<FileIntegrityResult>({
    url: '/admin/file_integrity_check/checkFileIntegrity',
    method: 'get',
    params
  });
}

/** ✅ 20260604-100%对齐：批量删除缺失文件记录 (Admin路径)
 * 旧系统参数：data: [fileId1, fileId2, ...] - 直接传数组
 */
export function fetchBatchDeleteMissingFiles(fileIds: (string | number)[]) {
  return request<{ successCount: number }>({
    url: '/admin/file_integrity_check/batchDeleteMissingFiles',
    method: 'post',
    data: fileIds
  });
}

/** ✅ 20260604-100%对齐：重新生成系统文件 (Admin路径)
 * 旧系统参数：POST /admin/file_integrity_check/regenerateSystemFile?fileId=xxx
 */
export function fetchRegenerateFile(fileId: string | number) {
  return request<{ success: boolean }>({
    url: '/admin/file_integrity_check/regenerateSystemFile',
    method: 'post',
    params: { fileId }
  });
}

/** ✅ 20260604-100%对齐：重建历史Excel文件 (Admin路径)
 * 旧系统参数：POST /admin/file_integrity_check/rebuildHistoricalExcelFileById?fileId=xxx
 */
export function fetchRebuildHistoricalData(fileId: string | number) {
  return request<{ successCount: number }>({
    url: '/admin/file_integrity_check/rebuildHistoricalExcelFileById',
    method: 'post',
    params: { fileId }
  });
}

/** ✅ 20260604-100%对齐：强制重建历史Excel文件 (Admin路径)
 * 旧系统参数：POST /admin/file_integrity_check/forceRebuildHistoricalExcelFileById
 * 旧系统参数格式：data: { fileId: xxx }
 */
export function fetchForceRebuildHistoricalData(params: { fileId: string | number }) {
  return request<{ successCount: number }>({
    url: '/admin/file_integrity_check/forceRebuildHistoricalExcelFileById',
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
    params
  });
}

/** ✅ 20260604-100%对齐：通过文件ID重建历史数据
 * 用于存在文件的批量操作
 */
export function fetchRebuildHistoricalDataByFileId(fileId: string | number) {
  return request<{ success: boolean; successCount?: number; message?: string }>({
    url: '/admin/file_integrity_check/rebuild-by-fileId',
    method: 'post',
    data: { fileId }
  });
}

/** ✅ 20260604-100%对齐：重置流程重建记录
 * 用于新检查开始时重置，避免重复调用flowsvc
 */
export function fetchResetFlowRebuiltSet() {
  return request<{ success: boolean }>({
    url: '/admin/file_integrity_check/resetFlowRebuiltSet',
    method: 'post'
  });
}
