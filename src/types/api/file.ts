/**
 * 文件管理系统类型定义
 * 从 trunk 的 Vue 2 + Ant Design Vue 迁移到 soybean-master 的 Vue 3 + Naive UI + TypeScript
 */

import type { AxiosRequestConfig } from 'axios';

/** 文件类型枚举 */
export type FileType = 'dir' | 'file' | 'ueditorTemplate';

/** 文件权限信息 */
export interface FileAuthRel {
  readAuth: boolean;
  downAuth: boolean;
  editAuth: boolean;
  delAuth: boolean;
  createAuth: boolean;
  ownerAuth: boolean;
  loggerAuth: boolean;
}

/** 文件项 */
export interface FileItem {
  id: string | number;
  fileShowName: string;
  fileName: string;
  fileSize: number;
  fileType: FileType;
  fileHref: string;
  /** 原始路径 - 对齐trunk: origUrl字段 */
  origUrl?: string;
  fileNum?: string;
  thumbnailPath?: string;
  createDate: string;
  updateDate: string;
  authRel?: FileAuthRel;
  /** 收藏类型，-1=已收藏 */
  collectType?: number;
  /** 常用类型，-1=已加入常用 */
  commonUseType?: number;
  /** 是否已读（分给我的文件） */
  isRead?: boolean;
  /** 共享文件ID */
  shareFileId?: string;
}

/** 路径面包屑项 */
export interface PathCrumbItem {
  id: string | number;
  name: string;
  requestPath: string;
  searchResultCrumb?: boolean;
}

/** 根目录响应数据 */
export interface RootFileData {
  rootPath: string;
  rootId: string | number;
  fileDatas: FileItem[];
  authRel: FileAuthRel;
}

/** 文件夹内容响应数据 */
export interface FolderFileData {
  rootPath: string;
  fileDatas: FileItem[];
  authRel: FileAuthRel;
  allParents: FileItem[];
}

/** 共享文件项 */
export interface ShareFileItem {
  id: string | number;
  fileManager: FileItem;
  shareFileType: FileType;
  shareFileId?: string;
}

/** 共享响应数据 */
export interface ShareResponseData {
  fileDatas: ShareFileItem[];
  hasUnRead: string;
}

/** 回收站文件项 */
export interface RecycleFileItem {
  id: string | number;
  fileShowName: string;
  fileName: string;
  fileType: FileType;
  deleteDate: string;
}

/** 文件日志项 */
export interface FileLogItem {
  id: string | number;
  fileId: string | number;
  operationType: string;
  operationUser: string;
  operationDate: string;
  operationDetail?: string;
}

/** 权限用户项 */
export interface AuthUserItem {
  id: string | number;
  userName: string;
  nickName: string;
  readAuth?: boolean;
  downAuth?: boolean;
  editAuth?: boolean;
  delAuth?: boolean;
  createAuth?: boolean;
}

/** 上传进度项 */
export interface UploadProgressItem {
  name: string;
  progress: number;
  status: 'pending' | 'uploading' | 'success' | 'error';
}

/** 排序类型 */
export type SortType = '按修改时间' | '按创建时间' | '按名字' | '按名称';

/** 显示类型 */
export type ShowType = 'box' | 'list';

/** 左侧菜单Key */
export type LeftMenuKey = 0 | 2 | 3 | 4 | 5 | 6;

/** API 响应基类 */
export interface ApiResponse<T = any> {
  code: string | number;
  msg?: string;
  message?: string;
  data: T;
}

/** 请求配置扩展 */
export interface RequestConfig extends AxiosRequestConfig {
  isToken?: boolean;
  // 20261113-chenweihua：isEncrypt 已随接口加密链路退役删除（审计 E4）
  repeatSubmit?: boolean;
}

/** 文件上传参数 */
export interface FileUploadParams {
  file: File;
  parentId?: string | number;
  path?: string;
  type?: 'normal' | 'override';
}

/** 重命名参数 */
export interface RenameParams {
  fileId: string | number;
  newName: string;
}

/** 创建文件夹参数 */
export interface CreateFolderParams {
  name: string;
  parentId?: string | number;
  parentPath?: string;
}

/** 共享参数 */
export interface ShareParams {
  fileId: string | number;
  users: (string | number)[];
  pcAccessUrl?: string;
  appAccessUrl?: string;
}

/** 复制参数 */
export interface PasteParams {
  copyOrMoveSourcePath: string[];
  copyOrMoveDescPath: string;
  fileOperType: 'copy' | 'move';
}

/** 删除参数 */
export interface DeleteParams {
  path: string[];
}

/** 恢复回收站参数 */
export interface RestoreParams {
  fileId: (string | number)[];
}

/** 日志查询参数 */
export interface LogQueryParams {
  fileId: string | number;
  pageSize?: number;
  pageNo?: number;
  type?: number;
}
