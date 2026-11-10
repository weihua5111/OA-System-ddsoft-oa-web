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

// ============================================================================
// Excel 筛选阅读 API
// 20261110-chenweihua：随「统一预览」收敛，从 views/_business/file-library/file-library/preview/
// file-preview-api.ts 迁入本文件——旧预览页（file-library_file-library_preview）已删除，
// 但「Excel 筛选阅读」是文件库列表的在读功能（DocumentPage.handleOpenXls），接口与页面无关，故保留。
// 注意：request 为 flat 模式，调用方拿到的是 { data, error, response }，
// data 才是后端信封 { code, message/msg, data }，故此处统一用 ApiEnvelope 描述。
// ============================================================================

/** Excel 筛选阅读接口的后端信封 */
type ApiEnvelope<T> = {
  code: string | number;
  message?: string;
  msg?: string;
  data?: T;
};

/** 用户 Excel 筛选规则数据 */
export interface XlsUserFilteringData {
  fileId: string | number;
  /** 原文件地址 */
  fileUrl: string;
  /** 文件名（后端可能不返回，取不到时用列表项名兜底） */
  fileName?: string;
  /** 用户已保存的筛选规则：URI 编码后的 JSON；为空表示未配置规则 */
  filteringRule?: string;
}

/**
 * 获取当前用户对指定文件的 Excel 筛选规则
 *
 * @param fileId 文件ID
 */
export function fetchUserFileFilteringRule(fileId: string | number) {
  return request<ApiEnvelope<XlsUserFilteringData>>({
    url: '/fe/file_manager/getUserFileFilteringRule',
    method: 'get',
    params: { fileId }
  });
}

/** 按筛选规则生成筛选后文件的入参 */
export interface CreateLinkFileParams {
  fileId: string | number;
  sheetName: string;
  startColumn: string;
  endColumn: string;
  openFileType: string;
  /** 列过滤条件：{ column, value } */
  filterList: Array<{ column?: string; cell?: string; value: string }>;
  /** 单元格取值条件：{ cell, value } */
  setValList: Array<{ column?: string; cell?: string; value: string }>;
}

/**
 * 按筛选规则生成一份「筛选后的新文件」并返回其访问地址
 *
 * 后端把 filterList（按列过滤）与 setValList（按单元格取值）应用到源表后产出一个临时文件，
 * 因此返回的 fileUrl 与原文件不同，可直接交给统一预览打开。
 */
export function fetchCreateLinkFile(data: CreateLinkFileParams) {
  return request<ApiEnvelope<{ fileId: string | number; fileUrl: string; fileName?: string }>>({
    url: '/fe/fileContentReading/createLinkFile',
    method: 'post',
    data
  });
}
