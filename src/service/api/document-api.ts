/**
 * 文件管理系统 API 扩展
 * 对接前端后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 补充 document 模块需要的 API
 */
import { request } from '@/service/request';
import type {
  FileAuthRel,
  FileItem,
  FileLogItem,
  FolderFileData,
  RecycleFileItem,
  RootFileData,
  ShareResponseData
} from '@/types/api/file';

/** 文件上传（直接上传） */
export function fetchFileUpload(formData: FormData) {
  return request<FileItem[]>({
    url: '/admin/file_upload/direct',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/** 获取文件详情（用于预览） */
export function fetchGetFileInfoToById(params: { fileId: string | number }) {
  return request<{
    id: string | number;
    fileShowName: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    fileHref: string;
    fileParentPath: string;
    thumbnailPath?: string;
    libraryThumbnailPath?: string;
    createByName: string;
    createDate: string;
    origUrl?: string;
    collectType?: number;
    authRel: FileAuthRel;
  }>({
    url: '/admin/file_manager/getFileInfoToById',
    method: 'get',
    params
  });
}

/** 文件预览（用于 PDF/Office 预览） */
export function fetchOnlinePreview(params: { fileId: string | number; pageRange?: string }) {
  return request<ArrayBuffer>({
    url: '/fe/file/office/preview',
    method: 'get',
    params,
    responseType: 'arraybuffer'
  });
}

/** 分享文件列表 */
export function fetchShareList() {
  return request<{
    fileDatas: Array<{
      id: string | number;
      fileManager: FileItem;
      shareFileType: string;
      fileShareId?: string;
    }>;
    hasUnRead: string;
  }>({
    url: '/admin/file_manager/private/getMeShareFile',
    method: 'get'
  });
}

/** 获取分享给我的文件 */
export function fetchSharedToMeList() {
  return request<{
    fileDatas: Array<{
      id: string | number;
      fileManager: FileItem;
      shareFileType: string;
      fileShareId?: string;
    }>;
    hasUnRead: string;
  }>({
    url: '/admin/file_manager/private/getToMeShare',
    method: 'get'
  });
}

/** 文件预览权限检查 */
export function fetchPreviewAccess(params: { fileId: string | number }) {
  return request<{
    hasAccess: boolean;
    message?: string;
  }>({
    url: '/admin/file_manager/checkPreviewAccess',
    method: 'get',
    params
  });
}
