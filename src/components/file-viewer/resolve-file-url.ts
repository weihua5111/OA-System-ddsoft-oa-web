/**
 * 部门统一文件预览 — URL 归一化
 *
 * 静态模块（/im、/filemanager…）走 Vite 直代到后端 ResourceHandler，禁止再拼 /api
 *（/api/im/... 会被后端当成 api/im 静态路径导致 404）。
 */
const STATIC_FILE_MODULES = [
  'filemanager',
  'im',
  'library',
  'personnel',
  'workflow',
  'avatar',
  'pdf',
  'cms',
  'common',
  'files',
  'upload',
  'carousel',
  'form',
  'onlineform',
  'community',
  'app',
  'wiki',
  'meeting',
  'oaproject',
  'ebook',
  'newscollect',
  'questionnaire',
  'vote',
  'home',
  'panel',
  'report',
  'attendance',
  'note'
] as const;

function isStaticModulePath(pathname: string): boolean {
  return STATIC_FILE_MODULES.some(m => pathname === `/${m}` || pathname.startsWith(`/${m}/`));
}

function stripMistakenApiPrefix(pathname: string): string {
  const m = pathname.match(/^\/(api|dev-api|prod-api|test-api)(\/.*)$/);
  if (!m) return pathname;
  const rest = m[2];
  return isStaticModulePath(rest) ? rest : pathname;
}

/**
 * 浏览器拉取用 URL（Flyfish / 图片 / 下载）。
 * 静态模块保持 `/im/...` 等形式，交由 Vite 模块代理。
 */
export function resolvePreviewFileUrl(fileHref: string | undefined | null): string {
  if (!fileHref) return '';
  let raw = String(fileHref).trim();
  if (!raw) return '';

  if (/^(https?:|blob:|data:)/i.test(raw)) {
    return raw;
  }

  raw = stripMistakenApiPrefix(raw.startsWith('/') ? raw : `/${raw}`);
  if (raw.startsWith('/api/') || raw.startsWith('/dev-api/') || raw.startsWith('/prod-api/')) {
    return raw;
  }

  if (isStaticModulePath(raw)) {
    return raw;
  }

  return raw.startsWith('/') ? raw : `/${raw}`;
}

/** @deprecated 使用 resolvePreviewFileUrl；保留别名兼容旧调用 */
export const resolveViewerFetchUrl = resolvePreviewFileUrl;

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

/** 从路径推断文件名 */
export function fileNameFromPath(path: string | undefined | null): string {
  if (!path) return '';
  try {
    const clean = String(path).split('?')[0].split('#')[0];
    const seg = clean.split('/').pop() || '';
    return decodeURIComponent(seg);
  } catch {
    const seg = String(path).split('/').pop() || '';
    return seg;
  }
}
