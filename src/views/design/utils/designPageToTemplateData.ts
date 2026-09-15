/**
 * 2026-09-15 chenweihua：把 getDesignPage / 库表行还原成与编辑器 Template 同形的预览数据
 * 硬约束：预览内容 = 已保存内容，字段不得写死或丢失
 */
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';

function parseMaybeJson<T = any>(raw: unknown, fallback: T): T {
  if (raw == null || raw === '') return fallback;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** 工作区底色（编辑器可见的画布色） */
export function resolveWorkspaceBackground(objects: any[] | undefined, fallback = '#ffffff'): string {
  const ws = Array.isArray(objects) ? objects.find(o => o && o.id === WorkSpaceDrawType) : null;
  const fill = ws?.fill;
  if (typeof fill === 'string' && fill && fill !== 'transparent' && fill !== 'rgba(255,255,255,0)') {
    return fill;
  }
  return fallback;
}

/**
 * SysDesignPageVo / getDesignData 单页 → 预览用 templateData
 */
export function designPageRecordToTemplateData(page: any, displayParam?: string): Record<string, any> {
  const objects = parseMaybeJson<any[]>(page?.objects, []);
  const extra = parseMaybeJson<Record<string, any>>(page?.extraJson, {});

  const pageEvents = Array.isArray(page?.pageEvents)
    ? page.pageEvents
    : Array.isArray(extra?.pageEvents)
      ? extra.pageEvents
      : [];

  const previewDisplayMode =
    displayParam === 'autoScale' ||
    page?.previewDisplayMode === 'autoScale' ||
    extra?.previewDisplayMode === 'autoScale'
      ? 'autoScale'
      : 'original';

  let background =
    (typeof page?.background === 'string' && page.background) ||
    (typeof extra?.background === 'string' && extra.background) ||
    '';
  if (!background || background === 'rgba(255,255,255,0)') {
    background = resolveWorkspaceBackground(objects, 'rgba(255,255,255,0)');
  }

  return {
    id: page?.id,
    name: page?.name,
    version: page?.version || '6.0.0-beta12',
    objects: Array.isArray(objects) ? objects : [],
    background,
    backgroundImage: page?.backgroundImage,
    width: Number(page?.width) || 1920,
    height: Number(page?.height) || 1080,
    zoom: page?.zoom != null ? Number(page.zoom) : 1,
    clip: page?.clip,
    pageEvents,
    previewDisplayMode,
    gridSettings: extra?.gridSettings
  };
}

const CACHE_PREFIX = 'design_preview_page:';

/** 落库成功后写入本机缓存，刷新预览时与库双保险 */
export function writeSavedPreviewCache(pageId: string, templateData: Record<string, any>) {
  const id = String(pageId || '').trim();
  if (!id) return;
  try {
    localStorage.setItem(CACHE_PREFIX + id, JSON.stringify({ ts: Date.now(), templateData }));
  } catch (e) {
    console.warn('[previewCache] 写入失败', e);
  }
}

export function readSavedPreviewCache(pageId: string): Record<string, any> | null {
  const id = String(pageId || '').trim();
  if (!id) return null;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + id);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.templateData || null;
  } catch {
    return null;
  }
}

/**
 * 仅取「刚点预览」写入的新鲜缓存（默认 90s），避免旧缓存盖住已落库的最新稿
 */
export function readFreshSavedPreviewCache(pageId: string, maxAgeMs = 90_000): Record<string, any> | null {
  const id = String(pageId || '').trim();
  if (!id) return null;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + id);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const ts = Number(parsed?.ts) || 0;
    if (!ts || Date.now() - ts > maxAgeMs) return null;
    return parsed?.templateData || null;
  } catch {
    return null;
  }
}
