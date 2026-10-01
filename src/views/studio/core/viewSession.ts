/**
 * 视口本地缓存：刷新后还原平移/缩放。
 * 用 localStorage（F5 必留）；键带 projectId，避免跨项目串页。
 * 协作连上时整页 PUT 被跳过，本缓存是刷新还原的主路径。
 * 20260922-chenweihua
 */

import type { ViewState } from '../types/schema';

const PREFIX = 'studio.viewport.v1:';

function storageKey(projectId: string, pageId: string): string {
  return `${PREFIX}${projectId}:${pageId}`;
}

/** 合法视口；缺字段或非有限数则 null */
export function normalizeView(raw: unknown): ViewState | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as { x?: unknown; y?: unknown; zoom?: unknown };
  const x = typeof v.x === 'number' ? v.x : Number.NaN;
  const y = typeof v.y === 'number' ? v.y : Number.NaN;
  const zoom = typeof v.zoom === 'number' ? v.zoom : Number.NaN;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(zoom) || zoom <= 0) return null;
  return { x, y, zoom };
}

/** 松手写入；与 page.view 同步 */
export function writeViewSession(projectId: string, pageId: string, view: ViewState): void {
  if (!projectId || !pageId) return;
  try {
    localStorage.setItem(storageKey(String(projectId), String(pageId)), JSON.stringify(view));
  } catch {
    // 隐私模式 / 配额满：忽略
  }
}

/** 刷新恢复；无缓存或坏数据返回 null */
export function readViewSession(projectId: string, pageId: string): ViewState | null {
  if (!projectId || !pageId) return null;
  try {
    const raw = localStorage.getItem(storageKey(String(projectId), String(pageId)));
    if (!raw) return null;
    return normalizeView(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/**
 * 删除某页视口草稿。
 * 后台已确认收到最新视口后调用：草稿是离线兜底副本，后台最新后即冗余，应清除，
 * 否则下次恢复在线会把它再推一次（重复推无害，但属于不必要的脏数据）。
 * 2026-10-01 chenweihua
 */
export function removeViewSession(projectId: string, pageId: string): void {
  if (!projectId || !pageId) return;
  try {
    localStorage.removeItem(storageKey(String(projectId), String(pageId)));
  } catch {
    // 隐私模式等：忽略
  }
}

/**
 * 列出某项目的全部视口草稿（页 id + 视口），恢复在线后整体上推后台用。
 * localStorage 以 prefix 前缀区分项目，枚举所有键过滤即可，无则返回空数组。
 * 2026-10-01 chenweihua
 */
export function listViewSessions(projectId: string): Array<{ pageId: string; view: ViewState }> {
  if (!projectId) return [];
  try {
    const prefix = `${PREFIX}${String(projectId)}:`;
    const drafts: Array<{ pageId: string; view: ViewState }> = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const pageId = key.slice(prefix.length);
      if (!pageId) continue;
      const view = readViewSession(String(projectId), pageId);
      if (view) drafts.push({ pageId, view });
    }
    return drafts;
  } catch {
    return [];
  }
}

/** 松手后立刻 flush 的钩子（由 documentSession 注册） */
let persistHook: (() => void) | null = null;

export function setViewportPersistHook(hook: (() => void) | null): void {
  persistHook = hook;
}

export function notifyViewportPersisted(): void {
  persistHook?.();
}
