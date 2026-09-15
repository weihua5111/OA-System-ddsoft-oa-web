/**
 * 2026-09-15 chenweihua：海报位图 / PDF / SVG 导出导入能力开关
 * 默认关闭（低代码路径）；JSON 导入导出始终可用。
 *
 * 人为开启：
 * - 工具面板开关
 * - localStorage：design:feature:posterAssets = 1
 * - URL：?designPoster=1
 */
export const POSTER_ASSETS_LS_KEY = 'design:feature:posterAssets';
export const POSTER_ASSETS_QUERY = 'designPoster';

/** 海报类导入扩展名（不含 json） */
export const POSTER_IMPORT_EXTS = '.pdf,.psd,.cdr,.ai,.svg,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.mp4' as const;

export const JSON_IMPORT_EXT = '.json' as const;

export function isPosterAssetsEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const q = new URLSearchParams(window.location.search).get(POSTER_ASSETS_QUERY);
    if (q === '1' || q === 'true') return true;
    if (q === '0' || q === 'false') return false;
    return window.localStorage.getItem(POSTER_ASSETS_LS_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPosterAssetsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(POSTER_ASSETS_LS_KEY, enabled ? '1' : '0');
}

/** 编辑器文件上传 accept：默认仅 JSON */
export function getDesignFileImportAccept(): string {
  return isPosterAssetsEnabled() ? `${POSTER_IMPORT_EXTS},${JSON_IMPORT_EXT}` : JSON_IMPORT_EXT;
}

export function isPosterImportSuffix(suffix: string): boolean {
  const s = `.${String(suffix || '')
    .toLowerCase()
    .replace(/^\./, '')}`;
  return POSTER_IMPORT_EXTS.split(',').includes(s);
}

export const POSTER_ASSETS_DISABLED_TIP =
  '海报/图片/PDF/SVG 能力默认关闭。可在左侧「工具」开启，或 URL 加 ?designPoster=1';
