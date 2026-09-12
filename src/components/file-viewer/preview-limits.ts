/**
 * 在线预览大小上限：后台配置优先，前端 env 兜底。
 * 超过则只提供下载，不走 kk / Flyfish（避免卡顿）。
 */

/** 默认 50MB，与后端 kkfileview.preview.max-file-size 对齐 */
const DEFAULT_MAX_BYTES = 50 * 1024 * 1024;

let backendMaxBytes: number | null = null;

function parseEnvMaxBytes(): number {
  const mb = Number(import.meta.env.VITE_FILE_PREVIEW_MAX_MB);
  if (Number.isFinite(mb) && mb > 0) return Math.floor(mb * 1024 * 1024);

  const bytes = Number(import.meta.env.VITE_FILE_PREVIEW_MAX_BYTES);
  if (Number.isFinite(bytes) && bytes > 0) return Math.floor(bytes);

  return DEFAULT_MAX_BYTES;
}

/** 当前生效的上限（字节）；≤0 表示不限制 */
export function getPreviewMaxFileBytes(): number {
  if (backendMaxBytes != null && backendMaxBytes > 0) return backendMaxBytes;
  return parseEnvMaxBytes();
}

/** 由 /file/preview/status/kk 同步后台阈值 */
export function applyBackendPreviewMaxFileSize(maxFileSize: unknown): void {
  const n = Number(maxFileSize);
  if (Number.isFinite(n) && n > 0) {
    backendMaxBytes = Math.floor(n);
  }
}

export function isFileTooLargeForOnlinePreview(fileSize: unknown): boolean {
  const size = Number(fileSize);
  const max = getPreviewMaxFileBytes();
  if (!Number.isFinite(size) || size <= 0) return false;
  if (!Number.isFinite(max) || max <= 0) return false;
  return size > max;
}

export function formatPreviewSizeLimit(): string {
  const max = getPreviewMaxFileBytes();
  if (max <= 0) return '';
  if (max < 1024 * 1024) return `${Math.round(max / 1024)}KB`;
  return `${Math.round(max / (1024 * 1024))}MB`;
}

export function tooLargePreviewMessage(fileSize?: number | null): string {
  const limit = formatPreviewSizeLimit();
  const sizeHint = fileSize && fileSize > 0 ? `（当前约 ${Math.round(fileSize / (1024 * 1024))}MB）` : '';
  return `文件过大${sizeHint}，超过在线预览限制（${limit}），请下载后查看`;
}
