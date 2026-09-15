/**
 * 2026-09-15 chenweihua：设计页稳定预览地址（菜单可配；仅对已保存页有效）
 */
export function buildDesignPreviewPath(pageId: string): string {
  const id = String(pageId || '').trim();
  if (!id) return '/design/preview';
  return `/design/preview/${encodeURIComponent(id)}`;
}

/** 绝对 URL，供复制到剪贴板 / 外链菜单 */
export function buildDesignPreviewHref(
  pageId: string,
  origin = typeof window !== 'undefined' ? window.location.origin : ''
): string {
  return `${origin}${buildDesignPreviewPath(pageId)}`;
}
