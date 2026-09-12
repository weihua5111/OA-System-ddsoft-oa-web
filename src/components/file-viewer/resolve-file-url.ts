/**
 * 部门统一文件预览 — URL 归一化
 *
 * 与 file-library 下载链路对齐：存储路径补 `/api` 前缀，便于鉴权代理访问。
 */
export function resolvePreviewFileUrl(fileHref: string | undefined | null): string {
  if (!fileHref) return '';
  const raw = String(fileHref).trim();
  if (!raw) return '';

  if (/^(https?:|blob:|data:)/i.test(raw)) {
    return raw;
  }

  const path = raw.startsWith('/') ? raw : `/${raw}`;
  if (path.startsWith('/api/') || path.startsWith('/dev-api/')) {
    return path;
  }

  // 后端 ResourceHandler 静态模块：前端经 /api 代理（与 file-library 下载一致）
  if (
    path.startsWith('/filemanager') ||
    path.startsWith('/im/') ||
    path.startsWith('/library') ||
    path.startsWith('/personnel') ||
    path.startsWith('/workflow') ||
    path.startsWith('/avatar') ||
    path.startsWith('/pdf') ||
    path.startsWith('/cms') ||
    path.startsWith('/common')
  ) {
    return `/api${path}`;
  }

  return path;
}

/** Office / PDF 等适合 Flyfish preset-office 的扩展名 */
const FLYFISH_OFFICE_EXTS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.et',
  '.ppt',
  '.pptx',
  '.txt',
  '.md',
  '.csv',
  '.rtf'
]);

export function isFlyfishOfficePreviewable(fileName: string | undefined | null): boolean {
  if (!fileName) return false;
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return false;
  return FLYFISH_OFFICE_EXTS.has(fileName.slice(idx).toLowerCase());
}

/** 是否允许在 kkFileView 失败后降级到 file-viewer（默认允许；设 N 关闭降级档） */
export function isFileViewerEnabled(): boolean {
  const flag = import.meta.env.VITE_FILE_VIEWER_ENABLED;
  return flag !== 'N' && flag !== 'false';
}
