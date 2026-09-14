import type { AxiosPromise } from 'axios';
import request from '@/views/design/utils/request';
import type { ExportData, ExportResult, UploadResult } from './types';

/** 20260914-chenweihua-设计器图片/视频走统一附件；指南无 design 模块，用 common */
export const DESIGN_UPLOAD_MODULE = 'common';

const DATA_URL_UPLOAD_MIN = 8192;

/**
 * 20260914-chenweihua-解析 PDF/AI 等仍走设计 parse 接口（返回模板 JSON，不是附件）
 */
export function uploadFile(file: File, type: string): AxiosPromise<UploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('type', type);
  return request({
    url: '/api/design/parse/file',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/**
 * 20260914-chenweihua-图片/视频上传到 /admin/file_upload/direct，返回可访问 URL
 */
export async function uploadDesignAsset(file: File): Promise<string> {
  const { uploadFile: uploadUnified } = await import('@/service/api/system/personal-setting');
  const { resolveImStaticUrl } = await import('@/views/_business/im/im/utils/media-url');
  const uploaded = await uploadUnified(file, DESIGN_UPLOAD_MODULE);
  const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  const href = info && typeof info === 'object' ? (info as { fileHref?: string }).fileHref : '';
  if (!href) {
    throw new Error('上传未返回文件路径');
  }
  return resolveImStaticUrl(href) || href;
}

function needsAssetUpload(src: string): boolean {
  if (!src) return false;
  if (src.startsWith('blob:')) return true;
  if (src.startsWith('data:image/svg+xml')) return false;
  if (src.startsWith('data:image') || src.startsWith('data:video') || src.startsWith('data:audio')) {
    return src.length > DATA_URL_UPLOAD_MIN;
  }
  return false;
}

async function srcToFile(src: string): Promise<File> {
  const res = await fetch(src);
  if (!res.ok) {
    throw new Error('无法读取本地图片');
  }
  const blob = await res.blob();
  const mime = blob.type || 'application/octet-stream';
  const ext = mime.split('/')[1]?.split(';')[0] || 'bin';
  return new File([blob], `design-${Date.now()}.${ext}`, { type: mime });
}

/**
 * 20260914-chenweihua-保存前把 blob/大 data URL 换成统一附件地址；失败则抛错阻断保存
 */
export async function materializeUnsafeMedia(node: unknown): Promise<void> {
  if (node == null) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      await materializeUnsafeMedia(item);
    }
    return;
  }
  if (typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (typeof val === 'string' && needsAssetUpload(val)) {
      const file = await srcToFile(val);
      obj[key] = await uploadDesignAsset(file);
    } else if (val && typeof val === 'object') {
      await materializeUnsafeMedia(val);
    }
  }
}

/**
 * 导出文件
 *
 * @param file
 */
export function exportFile(data: ExportData): AxiosPromise<ExportResult> {
  return request({
    url: '/api/design/export/file',
    method: 'post',
    data
  });
}
