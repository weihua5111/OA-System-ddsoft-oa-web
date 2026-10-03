/**
 * Office 在线预览 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 文件预览信息 */
export interface PreviewInfo {
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  previewUrl?: string;
  thumbnailUrl?: string;
  pageCount?: number;
  isConverted?: boolean;
  convertProgress?: number;
}

/** 预览转换参数 */
export interface ConvertParams {
  fileId: string;
  targetFormat: string;
  quality?: number;
  pageRange?: string;
}

/** ========== Office 预览 API ========== */

/**
 * 获取文件预览信息
 * @param fileId 文件ID
 */
export function fetchPreviewInfo(fileId: string) {
  return request<PreviewInfo>({
    url: `/office/preview/${fileId}/info`,
    method: 'get'
  });
}

/**
 * 获取预览URL
 * @param fileId 文件ID
 */
export function fetchPreviewUrl(fileId: string) {
  return request<{ url: string; token?: string }>({
    url: `/office/preview/${fileId}/url`,
    method: 'get'
  });
}

/**
 * 转换文件格式
 * @param params 转换参数
 */
export function convertOfficeFile(params: ConvertParams) {
  return request<{ taskId: string }>({
    url: '/office/preview/convert',
    method: 'post',
    data: params
  });
}

/**
 * 获取转换状态
 * @param taskId 任务ID
 */
export function fetchConvertStatus(taskId: string) {
  return request<{
    taskId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress?: number;
    outputUrl?: string;
    error?: string;
  }>({
    url: `/office/preview/convert/${taskId}/status`,
    method: 'get'
  });
}

/**
 * 取消转换任务
 * @param taskId 任务ID
 */
export function cancelConvertTask(taskId: string) {
  return request<void>({
    url: `/office/preview/convert/${taskId}/cancel`,
    method: 'delete'
  });
}

/** ========== Office 编辑 API ========== */

/**
 * 获取编辑URL
 * @param fileId 文件ID
 */
export function fetchEditUrl(fileId: string) {
  return request<{ url: string; token?: string; expiresIn?: number }>({
    url: `/office/edit/${fileId}/url`,
    method: 'get'
  });
}

/**
 * 保存Office文件
 * @param fileId 文件ID
 */
export function saveOfficeFile(fileId: string) {
  return request<void>({
    url: `/office/edit/${fileId}/save`,
    method: 'post'
  });
}

/**
 * 另存为Office文件
 * @param fileId 文件ID
 * @param data 保存参数
 */
export function saveAsOfficeFile(
  fileId: string,
  data: {
    fileName: string;
    folderId?: string;
  }
) {
  return request<{ fileId: string }>({
    url: `/office/edit/${fileId}/saveAs`,
    method: 'post',
    data
  });
}

/** ========== Office 协作 API ========== */

/**
 * 创建协作会话
 * @param fileId 文件ID
 */
export function createCollabSession(fileId: string) {
  return request<{
    sessionId: string;
    shareUrl: string;
    inviteUrl: string;
  }>({
    url: `/office/collab/${fileId}/session`,
    method: 'post'
  });
}

/**
 * 获取协作会话信息
 * @param sessionId 会话ID
 */
export function fetchCollabSessionInfo(sessionId: string) {
  return request<{
    sessionId: string;
    fileId: string;
    participants: Array<{
      userId: string;
      userName: string;
      avatar?: string;
      joinedAt: string;
      cursorPosition?: string;
    }>;
    createdAt: string;
    status: 'active' | 'closed';
  }>({
    url: `/office/collab/session/${sessionId}`,
    method: 'get'
  });
}

/**
 * 加入协作会话
 * @param sessionId 会话ID
 */
export function joinCollabSession(sessionId: string) {
  return request<{
    sessionId: string;
    fileId: string;
    shareUrl: string;
  }>({
    url: `/office/collab/session/${sessionId}/join`,
    method: 'post'
  });
}

/**
 * 离开协作会话
 * @param sessionId 会话ID
 */
export function leaveCollabSession(sessionId: string) {
  return request<void>({
    url: `/office/collab/session/${sessionId}/leave`,
    method: 'post'
  });
}

/**
 * 关闭协作会话
 * @param sessionId 会话ID
 */
export function closeCollabSession(sessionId: string) {
  return request<void>({
    url: `/office/collab/session/${sessionId}/close`,
    method: 'delete'
  });
}

/** ========== Office 签名 API ========== */

/**
 * 发起签名流程
 * @param fileId 文件ID
 * @param data 签名参数
 */
export function initiateSignature(
  fileId: string,
  data: {
    signers: Array<{
      name: string;
      email: string;
      order: number;
      required?: boolean;
    }>;
    message?: string;
    dueDate?: string;
  }
) {
  return request<{ signatureId: string }>({
    url: `/office/signature/${fileId}/initiate`,
    method: 'post',
    data
  });
}

/**
 * 获取签名状态
 * @param signatureId 签名ID
 */
export function fetchSignatureStatus(signatureId: string) {
  return request<{
    signatureId: string;
    fileId: string;
    status: 'pending' | 'sent' | 'viewed' | 'signed' | 'completed' | 'declined' | 'expired';
    signers: Array<{
      name: string;
      email: string;
      status: string;
      signedAt?: string;
    }>;
    createdAt: string;
    completedAt?: string;
  }>({
    url: `/office/signature/${signatureId}/status`,
    method: 'get'
  });
}

/**
 * 取消签名流程
 * @param signatureId 签名ID
 */
export function cancelSignature(signatureId: string) {
  return request<void>({
    url: `/office/signature/${signatureId}/cancel`,
    method: 'delete'
  });
}

/** ========== Office 工具 API ========== */

/**
 * 合并文件
 * @param data 合并参数
 */
export function mergeOfficeFiles(data: {
  fileIds: string[];
  outputName: string;
  format: 'pdf' | 'docx' | 'xlsx' | 'pptx';
}) {
  return request<{ taskId: string }>({
    url: '/office/tools/merge',
    method: 'post',
    data
  });
}

/**
 * 分割文件
 * @param data 分割参数
 */
export function splitOfficeFile(data: {
  fileId: string;
  startPage?: number;
  endPage?: number;
  splitPoints?: number[];
}) {
  return request<{ taskId: string }>({
    url: '/office/tools/split',
    method: 'post',
    data
  });
}

/**
 * 提取页面
 * @param data 提取参数
 */
export function extractOfficePages(data: { fileId: string; pages: number[] }) {
  return request<{ taskId: string }>({
    url: '/office/tools/extract',
    method: 'post',
    data
  });
}

/**
 * 获取任务状态
 * @param taskId 任务ID
 */
export function fetchOfficeTaskStatus(taskId: string) {
  return request<{
    taskId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress?: number;
    outputUrl?: string;
    error?: string;
  }>({
    url: `/office/tasks/${taskId}`,
    method: 'get'
  });
}
