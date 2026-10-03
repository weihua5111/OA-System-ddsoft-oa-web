/**
 * Studio 图片上传（文档 11 P1-T26-15 / §7.13 15.7）。
 * 复用《20260812-统一附件上传使用指南》的 uploadFile；指南无 studio 模块 → `common`
 *（与 design 的 DESIGN_UPLOAD_MODULE 同口径）。禁止再滚 dataURL 进文档。
 * 20260922-chenweihua
 */

import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';
import { resolveImStaticUrl } from '@/views/_business/im/im/utils/media-url';
import { readImageSrc } from './read';

/** 指南：无专用业务模块时用 common；落盘 /common/yyyy-MM/… */
export const STUDIO_UPLOAD_MODULE = 'common';

/** 服务端上传单文件上限；超过拒传。 */
export const STUDIO_IMAGE_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;

const ACCEPT_MIME = /^image\/(png|jpe?g|gif|webp)$/i;

export type StudioImageUploadError = 'type' | 'size' | 'upload' | 'invalid';

export class StudioImageUploadFailure extends Error {
  readonly code: StudioImageUploadError;

  constructor(code: StudioImageUploadError, message?: string) {
    super(message ?? code);
    this.code = code;
    this.name = 'StudioImageUploadFailure';
  }
}

/**
 * 渲染用：相对附件路径补代理前缀；http(s)/dataURL 原样。
 * 存盘用相对 fileHref，避免把 /dev-api 写进文档（指南 §路径一致性）。
 * 20260922-chenweihua
 */
export function resolveStudioMediaUrl(src: string): string {
  const text = src.trim();
  if (!text) return '';
  if (/^https?:\/\//i.test(text) || text.startsWith('data:')) return text;
  return resolveImStaticUrl(text) || text;
}

/** 从 uploadFile 归一化结果取出 FileInfo（兼容数组 / 单对象）。 */
function pickFileInfo(uploaded: unknown): FileInfo | null {
  const raw = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  if (!raw || typeof raw !== 'object') return null;
  const href = (raw as { fileHref?: unknown }).fileHref;
  if (typeof href !== 'string' || !href.trim()) return null;
  return raw as FileInfo;
}

/** 指南：fileHref 无前导 / 时补上，再交给 readImageSrc 校验。 */
function normalizeFileHref(href: string): string {
  const trimmed = href.trim().replace(/^\/(dev-api|prod-api|test-api|api)(?=\/)/, '');
  if (!trimmed) return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/**
 * 校验并上传图片，返回可写入 props.src / sources 的相对地址。
 */
export async function uploadStudioImage(file: File): Promise<string> {
  if (!ACCEPT_MIME.test(file.type)) {
    throw new StudioImageUploadFailure('type');
  }
  if (file.size <= 0 || file.size > STUDIO_IMAGE_UPLOAD_MAX_BYTES) {
    throw new StudioImageUploadFailure('size');
  }

  let uploaded: unknown;
  try {
    uploaded = await uploadFile(file, STUDIO_UPLOAD_MODULE);
  } catch {
    throw new StudioImageUploadFailure('upload');
  }

  const info = pickFileInfo(uploaded);
  if (!info) throw new StudioImageUploadFailure('invalid');

  const src = readImageSrc(normalizeFileHref(info.fileHref));
  if (!src) throw new StudioImageUploadFailure('invalid');
  return src;
}
