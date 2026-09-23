/**
 * 版本历史：独立 localStorage，按项目分桶，上限 30，超配额降到 6。
 * 对齐 miro store.js 版本段。
 * 20260919-chenweihua
 */

import { cloneValue } from '../historySnapshot';
import { nextId } from '../id';
import { STUDIO_LS_PREFIX } from '../../route';
import type { CanvasBackground, CommentPin, ComponentSchema, Guide, StudioPage, ViewState } from '../../types';

export const LS_VERSIONS = `${STUDIO_LS_PREFIX}versions.v1`;
export const VERSION_MAX = 30;
export const VERSION_OVERFLOW = 6;
/** 自动打点最短间隔（ms），与 miro 3 分钟一致 */
export const AUTO_VERSION_GAP_MS = 3 * 60_000;
/** 版本显示名上限（与面板 maxlength 对齐）。20260923-chenweihua */
export const VERSION_LABEL_MAX = 40;

export interface PageVersionSlice {
  id: string;
  components: ComponentSchema[];
  comments: CommentPin[];
  guides: Guide[];
  background: CanvasBackground | null;
  view: ViewState;
}

export interface VersionEntry {
  id: string;
  at: number;
  label: string;
  /** 序列化后的 pages 内容；比对象省一份内存对比 */
  data: string;
  by: string;
}

type VersionBucket = Record<string, VersionEntry[]>;

function readStore(): VersionBucket {
  try {
    const raw = localStorage.getItem(LS_VERSIONS);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as VersionBucket) : {};
  } catch {
    return {};
  }
}

function writeStore(store: VersionBucket): void {
  try {
    localStorage.setItem(LS_VERSIONS, JSON.stringify(store));
  } catch {
    for (const key of Object.keys(store)) {
      store[key] = (store[key] || []).slice(-VERSION_OVERFLOW);
    }
    try {
      localStorage.setItem(LS_VERSIONS, JSON.stringify(store));
    } catch {
      /* 仍失败则丢弃本次写入 */
    }
  }
}

export function capturePageSlices(pages: readonly StudioPage[]): PageVersionSlice[] {
  return pages.map(page => ({
    id: page.id,
    components: cloneValue(page.components),
    comments: cloneValue(page.comments ?? []),
    guides: cloneValue(page.guides ?? []),
    background: page.background === null ? null : cloneValue(page.background),
    view: { ...page.view }
  }));
}

export function encodeVersionData(slices: PageVersionSlice[]): string {
  return JSON.stringify(slices);
}

export function decodeVersionData(data: string): PageVersionSlice[] | null {
  try {
    const parsed = JSON.parse(data) as unknown;
    return Array.isArray(parsed) ? (parsed as PageVersionSlice[]) : null;
  } catch {
    return null;
  }
}

/** 新→旧。 */
export function listVersions(projectId: string): VersionEntry[] {
  if (!projectId) return [];
  const arr = readStore()[projectId] || [];
  return arr.slice().reverse();
}

/**
 * 内容相对上一版无变化则返回 null。
 * 返回写入后的条目。
 */
export function pushVersion(
  projectId: string,
  pages: readonly StudioPage[],
  label: string,
  by = '我'
): VersionEntry | null {
  if (!projectId) return null;
  const data = encodeVersionData(capturePageSlices(pages));
  const store = readStore();
  const arr = (store[projectId] ||= []);
  const last = arr[arr.length - 1];
  if (last && last.data === data) return null;
  const entry: VersionEntry = {
    id: nextId('ver'),
    at: Date.now(),
    label: label.trim().slice(0, VERSION_LABEL_MAX) || '手动保存',
    data,
    by
  };
  arr.push(entry);
  while (arr.length > VERSION_MAX) arr.shift();
  writeStore(store);
  return entry;
}

export function findVersion(projectId: string, versionId: string): VersionEntry | null {
  const arr = readStore()[projectId] || [];
  return arr.find(item => item.id === versionId) ?? null;
}

/**
 * 重命名版本标签（12.24）。空串 / 超长截断后仍空 → 失败不写库。
 * 返回更新后的条目；找不到或不变更返回 null。20260923-chenweihua
 */
export function renameVersion(
  projectId: string,
  versionId: string,
  label: string
): VersionEntry | null {
  if (!projectId || !versionId) return null;
  const next = label.trim().slice(0, VERSION_LABEL_MAX);
  if (!next) return null;
  const store = readStore();
  const arr = store[projectId];
  if (!arr?.length) return null;
  const entry = arr.find(item => item.id === versionId);
  if (!entry) return null;
  if (entry.label === next) return entry;
  entry.label = next;
  writeStore(store);
  return entry;
}

/**
 * 删除单条版本（12.24）。不存在返回 false。
 * 20260923-chenweihua
 */
export function deleteVersion(projectId: string, versionId: string): boolean {
  if (!projectId || !versionId) return false;
  const store = readStore();
  const arr = store[projectId];
  if (!arr?.length) return false;
  const index = arr.findIndex(item => item.id === versionId);
  if (index < 0) return false;
  arr.splice(index, 1);
  if (arr.length === 0) delete store[projectId];
  writeStore(store);
  return true;
}

/** 3 分钟内已有自动点则跳过。手动保存不走这里。 */
export function shouldAutoVersion(projectId: string, now = Date.now()): boolean {
  const arr = readStore()[projectId] || [];
  const last = arr[arr.length - 1];
  if (!last) return true;
  return now - last.at >= AUTO_VERSION_GAP_MS;
}
