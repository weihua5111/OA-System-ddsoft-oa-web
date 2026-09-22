/**
 * 预览快照内存缓存：同 projectId+revision 多端复用，少打全量拉。
 * 高并发只读路径；不做持久化、不跨用户共享（本地进程内）。
 *
 * 20260922-chenweihua（P1-T27-01）
 * 依赖：无
 * 被依赖：usePreviewSession
 * 约束：仅缓存「已组装可 load 的文档」；写路径永不写此表。
 */

import type { StudioDocument } from '../types';
import type { CanvasRevisionMap, PageRevisionMap } from '../stores';
import { PREVIEW_BUDGET } from './previewBudget';

export interface PreviewSnapshot {
  document: StudioDocument;
  pageRevisions: PageRevisionMap;
  canvasRevisions: CanvasRevisionMap;
  projectRevision: number;
  /** 入缓存时刻（ms） */
  cachedAt: number;
}

const MAX_ENTRIES = PREVIEW_BUDGET.snapshotCacheEntries;
const store = new Map<string, PreviewSnapshot>();

function keyOf(projectId: string, projectRevision: number): string {
  return `${projectId}@${projectRevision}`;
}

/** 写入；深拷贝，避免与 store 共享引用被写脏 */
export function putPreviewSnapshot(projectId: string, snap: Omit<PreviewSnapshot, 'cachedAt'>): void {
  const key = keyOf(projectId, snap.projectRevision);
  store.set(key, {
    document: structuredClone(snap.document),
    pageRevisions: { ...snap.pageRevisions },
    canvasRevisions: { ...snap.canvasRevisions },
    projectRevision: snap.projectRevision,
    cachedAt: Date.now()
  });
  if (store.size <= MAX_ENTRIES) return;
  let oldestKey: string | null = null;
  let oldestAt = Infinity;
  for (const [k, v] of store) {
    if (v.cachedAt < oldestAt) {
      oldestAt = v.cachedAt;
      oldestKey = k;
    }
  }
  if (oldestKey) store.delete(oldestKey);
}

/** 读缓存；返回深拷贝，调用方可安全 load */
export function getPreviewSnapshot(projectId: string, projectRevision: number): PreviewSnapshot | null {
  const hit = store.get(keyOf(projectId, projectRevision));
  if (!hit) return null;
  return {
    document: structuredClone(hit.document),
    pageRevisions: { ...hit.pageRevisions },
    canvasRevisions: { ...hit.canvasRevisions },
    projectRevision: hit.projectRevision,
    cachedAt: hit.cachedAt
  };
}

/** 按 projectId 取「任意最新 revision」缓存的深拷贝 */
export function getLatestPreviewSnapshot(projectId: string): PreviewSnapshot | null {
  let best: PreviewSnapshot | null = null;
  for (const [key, snap] of store) {
    if (!key.startsWith(`${projectId}@`)) continue;
    if (!best || snap.projectRevision > best.projectRevision) best = snap;
  }
  if (!best) return null;
  return getPreviewSnapshot(projectId, best.projectRevision);
}

/** 单测 / 登出清场 */
export function clearPreviewSnapshots(): void {
  store.clear();
}

/** 当前条目数（单测） */
export function previewSnapshotSize(): number {
  return store.size;
}
