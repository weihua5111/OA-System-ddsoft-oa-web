/**
 * Studio 图片上传（文档 11 P1-T26-15 / §7.13 15.7）。
 * 复用统一附件 uploadFile(..., filemanager)，禁止再滚 dataURL 进文档。
 * 20260922-chenweihua
 */

import { uploadFile } from '@/service/api/system/personal-setting';
import { resolveImStaticUrl } from '@/views/_business/im/im/utils/media-url';
import { readImageSrc } from './read';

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
 * 存盘用相对 fileHref，避免把 /dev-api 写进文档。20260922-chenweihua
 */
export function resolveStudioMediaUrl(src: string): string {
  const text = src.trim();
  if (!text) return '';
  if (/^https?:\/\//i.test(text) || text.startsWith('data:')) return text;
  return resolveImStaticUrl(text) || text;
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

  let info: unknown;
  try {
    info = await uploadFile(file, 'filemanager');
  } catch {
    throw new StudioImageUploadFailure('upload');
  }

  const href =
    info && typeof info === 'object' && 'fileHref' in info && typeof (info as { fileHref: unknown }).fileHref === 'string'
      ? (info as { fileHref: string }).fileHref.trim()
      : '';
  if (!href) throw new StudioImageUploadFailure('invalid');

  const bare = href.replace(/^\/(dev-api|prod-api|test-api|api)(?=\/)/, '');
  const src = readImageSrc(bare);
  if (!src) throw new StudioImageUploadFailure('invalid');
  return src;
}