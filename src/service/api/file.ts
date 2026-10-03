/**
 * 文件管理系统 API
 * 对接前端后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 更新日期：2026-04-28
 */
import { request } from '@/service/request';
import type {
  FileItem,
  FileLogItem,
  FolderFileData,
  RecycleFileItem,
  RootFileData,
  ShareResponseData
} from '@/types/api/file';

// ============================================================================
// 基础文件管理 API (/admin/* 兼容路径)
// ============================================================================

/** 获取根目录文件信息 */
export function fetchGetRoot() {
  return request<RootFileData>({
    url: '/admin/file_manager/',
    method: 'get',
    params: { _t: Date.now() }
  });
}

/** 根据ID获取文件夹、文件信息 */
export function fetchGetFileInfoById(params: { fileId: string | number }) {
  return request<FolderFileData>({
    url: '/admin/file_manager/getFileInfoById',
    method: 'get',
    params: { ...params, _t: Date.now() }
  });
}

/** 文件重命名 */
export function fetchRename(params: { fileId: string | number; newName: string }) {
  return request({
    url: '/admin/file_manager/rename',
    method: 'post',
    data: params,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
  });
}

/** 创建新文件夹 */
export function fetchCreateFile(params: { name: string; parentId?: string | number; parentPath?: string }) {
  return request({
    url: '/admin/file_manager/createFile',
    method: 'post',
    data: params
  });
}

/** 文件/文件夹粘贴（复制/移动） */
export function fetchPaste(params: {
  copyOrMoveSourcePath: string[];
  copyOrMoveDescPath: string;
  fileOperType: 'copy' | 'move';
}) {
  return request({
    url: '/admin/file_manager/paste',
    method: 'post',
    data: params
  });
}

/** 文件/文件夹彻底删除（转入回收站） */
export function fetchDel(params: { path: string[] }) {
  return request({
    url: '/admin/file_manager_del/delToRecycle',
    method: 'post',
    data: params
  });
}

/** 文件下载 */
export function fetchDownload(params: { path: string }) {
  return request({
    url: '/admin/file_upload/download',
    method: 'get',
    responseType: 'blob',
    params
  });
}

// ============================================================================
// 回收站 API
// ============================================================================

/** 获取回收站文件列表 */
export function fetchGetRecycleList() {
  return request<RecycleFileItem[]>({
    url: '/admin/file_manager_del/getRecycleList',
    method: 'get'
  });
}

/** 恢复回收站文件 */
export function fetchRestoreRecycle(params: { fileId: (string | number)[] }) {
  return request({
    url: '/admin/file_manager_del/restoreRecycle',
    method: 'post',
    data: params
  });
}

/** 从回收站彻底删除文件 */
export function fetchDeleteRecycle(params: { fileId: (string | number)[] }) {
  return request({
    url: '/admin/file_manager_del/deleteRecycle',
    method: 'post',
    data: params
  });
}

// ============================================================================
// 分享 API
// ============================================================================

/** 获取我分享的文件 */
export function fetchGetMeShareFile() {
  return request<ShareResponseData>({
    url: '/admin/file_manager/private/getMeShareFile',
    method: 'get'
  });
}

/** 获取分享给我的文件 */
export function fetchGetToMeShare() {
  return request<ShareResponseData>({
    url: '/admin/file_manager/private/getToMeShare',
    method: 'get'
  });
}

/** 清除分享给我的文件未读标记 */
export function fetchReadShareDir(params: { shareId: string | number }) {
  return request({
    url: '/admin/file_manager/private/readShareDir',
    method: 'get',
    params
  });
}

/** 把文件分享给其他用户 */
export function fetchShareToUser(params: {
  fileId: string | number;
  users: (string | number)[];
  pcAccessUrl?: string;
  appAccessUrl?: string;
}) {
  return request({
    url: '/admin/file_manager/private/shareToUser',
    method: 'post',
    data: params,
    headers: { 'Content-Type': 'application/json' }
  });
}

// ============================================================================
// 权限管理 API
// ============================================================================

/** 设置用户文件权限 */
export function fetchOperation(params: Record<string, any>) {
  return request({
    url: '/admin/file_auth_manager/operation',
    method: 'post',
    data: params
  });
}

/** 批量设置用户文件权限 */
export function fetchBatchOperation(params: Record<string, any>) {
  return request({
    url: '/admin/file_auth_manager/batchOperation',
    method: 'post',
    data: params
  });
}

/** 获取文件权限信息 */
export function fetchGetFileInfo(params: { fileId: string | number }) {
  return request({
    url: '/admin/file_auth_manager/getFileInfo',
    method: 'get',
    params
  });
}

// ============================================================================
// 日志 API
// ============================================================================

/** 查看日志文件 */
export function fetchFindLog(params: { fileId: string | number; pageSize?: number; pageNo?: number; type?: number }) {
  return request<{ data: FileLogItem[] }>({
    url: '/admin/file_manager_log/getFileLog',
    method: 'get',
    params
  });
}

/** 获取文件及层级日志 */
export function fetchGetFolderLog(params: { fileId: string | number }) {
  return request({
    url: '/admin/file_manager_log/getFolderLog',
    method: 'get',
    params
  });
}

/** 获取文件树形文件及目录 */
export function fetchGetTreeCatalog(params: Record<string, any>) {
  return request({
    url: '/admin/file_manager/getTreeCatalog',
    method: 'post',
    data: params
  });
}

/** 文件下载日志 (修复路径) */
export function fetchAddLogByFileId(params: { fileId: string | number }) {
  return request({
    url: '/admin/file_manager_log/addLogByFileId',
    method: 'get',
    params
  });
}

// ============================================================================
// 最近访问、收藏、常用文件 API
// ============================================================================

/** 获取最近文件 */
export function fetchGetFileUserRecently() {
  return request<FileItem[]>({
    url: '/admin/file_manager/getFileUserRecently',
    method: 'get'
  });
}

/** 添加最近使用的文件 */
export function fetchAddFileUserRecently(params: { fileId: string | number }) {
  return request({
    url: '/admin/file_manager/addFileUserRecently',
    method: 'get',
    params
  });
}

/** 获取常用的文件 */
export function fetchGetFileInCommonUse() {
  return request<FileItem[]>({
    url: '/admin/file_manager/getFileInCommonUse',
    method: 'get'
  });
}

/** 添加常用的文件 */
export function fetchAddFileInCommonUse(params: { fileId: string | number; type: number }) {
  return request({
    url: '/admin/file_manager/addFileInCommonUse',
    method: 'get',
    params
  });
}

/** 获取收藏的文件 */
export function fetchGetFileInCollect() {
  return request<FileItem[]>({
    url: '/admin/file_manager/getFileInCollect',
    method: 'get'
  });
}

/** 添加收藏的文件 */
export function fetchAddFileInCollect(params: { fileId: string | number; type: number }) {
  return request({
    url: '/admin/file_manager/addFileInCollect',
    method: 'get',
    params
  });
}

// ============================================================================
// 文档模板 API
// ============================================================================

/** 创建新文件文档类型文件 */
export function fetchCreateFileDoc(params: {
  fileName: string;
  parentPath?: string;
  fileType: string;
  type?: string;
  ueditorTemplateContent?: string;
}) {
  return request({
    url: '/admin/file_manager/createFileDoc',
    method: 'post',
    data: params
  });
}

/** 修改ueditor文档类型文件 */
export function fetchUpdateFileTemplate(params: {
  fileName: string;
  id: string | number;
  ueditorTemplateContent: string;
}) {
  return request({
    url: '/admin/file_manager/updateFileTemplate',
    method: 'post',
    data: params
  });
}

// ============================================================================
// 文件库管理 API
// ============================================================================

/** 根据文件ID获取文件及属性 */
export function fetchGetByhaoFileManagerId(params: { haoFileManagerId: string | number }) {
  return request({
    url: '/admin/file_manager/haoFileManagerSetting/queryByhaoFileManagerId',
    method: 'get',
    params
  });
}

/** 根据文件ID新增/修改配置属性 */
export function fetchAddFileManagerSetting(params: Record<string, any>) {
  return request({
    url: '/admin/file_manager/haoFileManagerSetting/add',
    method: 'post',
    data: params
  });
}

/** 获取系统配置（在预览调用地址等） */
export function fetchGetSystemConfig() {
  return request({
    url: '/system/config/list',
    method: 'get'
  });
}

// ============================================================================
// 新版 /fe/* API (现代化路径)
// ============================================================================

/**
 * 文件操作 API (/fe/file/operation/*)
 * 新增：创建文档、复制文件等功能
 */

/** 创建 Office 文档 (Word/Excel/PPT) */
export interface CreateDocRequest {
  fileName: string;
  parentId?: string | number;
  fileType: 'docx' | 'xlsx' | 'pptx' | 'txt';
}

export function fetchCreateDoc(params: CreateDocRequest) {
  return request<{ id: number }>({
    url: '/fe/file/operation/create-doc',
    method: 'post',
    data: params
  });
}

/** 复制文件 */
export interface CopyFileRequest {
  sourceIds: (string | number)[];
  targetParentId: string | number;
}

export interface CopyFileResult {
  id: number;
  fileName: string;
  success: boolean;
  message?: string;
}

export function fetchCopyFile(params: CopyFileRequest) {
  return request<CopyFileResult[]>({
    url: '/fe/file/operation/copy',
    method: 'post',
    data: params
  });
}

/**
 * 用户记录 API (/fe/file/user-record/*)
 * 新增：常用文件等功能
 */

/** 获取常用文件列表 */
export function fetchGetCommonUseFiles(params?: { pageNo?: number; pageSize?: number }) {
  return request<{ records: FileItem[]; total: number }>({
    url: '/fe/file/user-record/common-use',
    method: 'get',
    params
  });
}

/** 切换常用文件状态 */
export function fetchToggleCommonUse(params: { fileId: string | number; action: 'add' | 'remove' }) {
  return request({
    url: '/fe/file/user-record/common-use/toggle',
    method: 'post',
    data: params
  });
}

/** 批量添加常用文件 */
export function fetchBatchAddCommonUse(params: { fileIds: (string | number)[] }) {
  return request({
    url: '/fe/file/user-record/common-use/batch-add',
    method: 'post',
    data: params
  });
}

/** 检查是否在常用列表 */
export function fetchCheckCommonUse(fileId: string | number) {
  return request<boolean>({
    url: '/fe/file/user-record/common-use/check',
    method: 'get',
    params: { fileId }
  });
}

/**
 * 分享 API (/fe/file/share/*)
 * 新增：分享给指定用户等功能
 */

/** 分享文件给指定用户 */
export interface ShareToUserRequest {
  fileId: string | number;
  userIds: (string | number)[];
  permission?: number;
}

export function fetchShareFileToUser(params: ShareToUserRequest) {
  return request({
    url: '/fe/file/share/to-user',
    method: 'post',
    data: params
  });
}

/** 获取分享的用户列表 */
export function fetchGetShareUsers(shareId: string | number) {
  return request<Array<{ userId: number; userName: string; permission: number }>>({
    url: '/fe/file/share/users',
    method: 'get',
    params: { shareId }
  });
}

/**
 * 封面生成 API (/fe/file/cover/*)
 * 新增：PDF封面生成功能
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
export function fetchBatchGenerateCovers(fileIds: (string | number)[]) {
  return request<Record<string, string>>({
    url: '/fe/file/cover/batch-generate',
    method: 'post',
    data: fileIds
  });
}

/**
 * 文库管理 API (/fe/file/library-manager/*)
 * 新增：文库 CRUD 功能
 */

export interface FileLibraryDTO {
  id?: string | number;
  libraryName: string;
  description?: string;
  coverUrl?: string;
  icon?: string;
  color?: string;
  libraryType?: string;
  sortOrder?: number;
  status?: string;
  remark?: string;
}

/** 获取文库列表 */
export function fetchGetLibraryList(params?: { pageNum?: number; pageSize?: number; libraryName?: string }) {
  return request<{ rows: FileLibraryDTO[]; total: number }>({
    url: '/fe/file/library-manager/list',
    method: 'get',
    params
  });
}

/** 获取所有文库（不分页） */
export function fetchGetAllLibraries() {
  return request<FileLibraryDTO[]>({
    url: '/fe/file/library-manager/all',
    method: 'get'
  });
}

/** 获取文库详情 */
export function fetchGetLibraryDetail(libraryId: string | number) {
  return request<FileLibraryDTO>({
    url: `/fe/file/library-manager/${libraryId}`,
    method: 'get'
  });
}

/** 创建文库 */
export function fetchCreateLibrary(params: FileLibraryDTO) {
  return request<{ id: number }>({
    url: '/fe/file/library-manager',
    method: 'post',
    data: params
  });
}

/** 更新文库 */
export function fetchUpdateLibrary(libraryId: string | number, params: Partial<FileLibraryDTO>) {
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
 * 日志 API (/fe/file/logs/*)
 * 新增：下载日志、文库搜索、树形目录等功能
 */

/** 记录下载日志并获取下载链接 */
export function fetchRecordDownload(params: { fileId: string | number; ip?: string; device?: string }) {
  return request<{ downloadUrl: string }>({
    url: '/fe/file/logs/download',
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
  return request<{ records: FileItem[]; total: number }>({
    url: '/fe/file/logs/library/search',
    method: 'get',
    params
  });
}

/** 获取文件树形目录 */
export interface FileTreeNode {
  id: number;
  fileName: string;
  fileType: string;
  children?: FileTreeNode[];
}

export function fetchGetFileTree(params?: { parentId?: string | number; recursive?: boolean }) {
  return request<FileTreeNode[]>({
    url: '/fe/file/logs/tree',
    method: 'post',
    data: params
  });
}

// ============================================================================
// 文件搜索 API
// ============================================================================

/**
 * 【对齐trunk trunk/src/views/file/FileSelectorList.vue:搜索功能】
 * 搜索文件
 * @param params.keyWord 搜索关键词
 * @returns 返回匹配的文件列表
 */
export function fetchSearchFile(params: { keyWord: string }) {
  return request<FileItem[]>({
    url: '/admin/file_manager/find',
    method: 'get',
    params
  });
}

// ============================================================================
// 其他功能 API
// ============================================================================

/**
 * 更新文件置顶状态
 * @param fileId 文件ID
 * @param isTop 是否置顶 (0=否, 1=是)
 */
export function fetchUpdateFileWeight(fileId: string | number, isTop: 0 | 1) {
  return request({
    url: '/admin/file_manager/updateFileWeight',
    method: 'get',
    params: { fileId, isTop }
  });
}

/**
 * 更新下载计数
 * @param fileId 文件ID
 */
export function fetchUpdateDownload(fileId: string | number) {
  return request<{ download: number }>({
    url: '/admin/file_manager/updateDownload',
    method: 'get',
    params: { fileId }
  });
}

/**
 * 迭代文件版本号
 * @param fileId 文件ID
 */
export function fetchIterationFileVersionNum(fileId: string | number) {
  return request<{ versionNum: number }>({
    url: '/admin/file_manager/iterationFileVersionNum',
    method: 'get',
    params: { fileId }
  });
}

/**
 * 智能预览文件 (返回文件流)
 * @param fileId 文件ID
 */
export function fetchSmartPreview(fileId: string | number) {
  return request<Blob>({
    url: '/admin/file_manager/smartPreview',
    method: 'get',
    params: { fileId },
    responseType: 'blob'
  });
}
