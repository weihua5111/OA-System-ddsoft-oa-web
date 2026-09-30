/**
 * 版本历史：独立 localStorage + 后台 studio_version 双写（文档 35 §2.7 / §4.3）。
 *
 * - 本地保留最近 5 条作为离线兜底（VERSION_MAX=5），后台维护全量（服务端 30 条上限）；
 * - pushVersion 保存时本地立即可用，同时异步 POST 到后台，成功回填 backendId；
 * - 启动/切项目由 document store 触发 syncLocalVersions，把无 backendId 的
 *   本地积压条目补推上后台 —— 以 backendId 为幂等标记，重启/多端不产生重复版本；
 * - 后台不可达一律静默降级，本地快照不受影响（恢复/对比永不依赖网络）。
 *
 * 对齐 miro store.js 版本段。
 * 20260919-chenweihua / 20260930-chenweihua
 */

import { cloneValue } from '../historySnapshot';
import { nextId } from '../id';
import { STUDIO_LS_PREFIX } from '../../route';
import { studioVersionHttp } from '../../repository/remote/studioVersionHttp';
import type { CanvasBackground, CommentPin, ComponentSchema, Guide, StudioPage, ViewState } from '../../types';

export const LS_VERSIONS = `${STUDIO_LS_PREFIX}versions.v1`;
/** 本地兜底上限：最近 5 条（后台保存全量，本地只做离线快照，文档 35 §4.3） */
export const VERSION_MAX = 5;
/**
 * 配额写失败时的最终保留数。
 * localStorage 写不下时无法回滚到完整桶，只能每项目收缩到最近几条再试；
 * 与 VERSION_MAX 保持一致，避免「正常 5 条、异常却只剩更少」的断层。
 */
export const VERSION_OVERFLOW = 5;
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
  /** 后台版本 ID（成功 POST 后回填）。存在即代表已同步，幂等标记 */
  backendId?: string;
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

/**
 * 单条版本上推后台：成功回填 backendId 落本地（幂等到下次 sync）。
 * 失败静默 —— 本地兜底仍在，下次 syncLocalVersions 会再试。
 * 内部重读最新 store 再回填，避免覆盖回填期间其它 pushVersion 的并发写入。
 */
async function pushEntryToBackend(projectId: string, entry: VersionEntry): Promise<void> {
  let backendId: string;
  try {
    backendId = await studioVersionHttp.createStudioVersion({
      projectId,
      pageId: null,
      versionLabel: entry.label,
      snapshot: entry.data,
      nodeCount: 0
    });
  } catch {
    return;
  }
  const latest = readStore();
  const arr = latest[projectId];
  const found = arr?.find(item => item.id === entry.id);
  if (!found || found.backendId) return;
  found.backendId = backendId;
  writeStore(latest);
}

/** 新→旧。 */
export function listVersions(projectId: string): VersionEntry[] {
  if (!projectId) return [];
  const arr = readStore()[projectId] || [];
  return arr.slice().reverse();
}

/**
 * 内容相对上一版无变化则返回 null。
 * 返回写入后的条目。本地即时完成，后台异步双写不阻塞调用方。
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
  void pushEntryToBackend(projectId, entry);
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
export function renameVersion(projectId: string, versionId: string, label: string): VersionEntry | null {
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

/**
 * 把本地尚未同步（无 backendId）的版本逐一补推上后台（文档 35 §4.3 联网自动同步）。
 * 逐条 try-catch：单条失败（如离线/快照超限）不阻断其余，返回成功条数供调用方判断。
 * 并发安全：回填前重读最新 store，只写 backendId 字段，不整体覆盖。
 */
export async function syncLocalVersions(projectId: string): Promise<number> {
  if (!projectId) return 0;
  const store = readStore();
  const arr = store[projectId];
  if (!arr?.length) return 0;
  const pending = arr.filter(item => !item.backendId);
  if (pending.length === 0) return 0;
  let synced = 0;
  for (const entry of pending) {
    try {
      const backendId = await studioVersionHttp.createStudioVersion({
        projectId,
        pageId: null,
        versionLabel: entry.label,
        snapshot: entry.data,
        nodeCount: 0
      });
      entry.backendId = backendId;
      synced += 1;
    } catch {
      /* 单条失败继续下一条；全部失败时静默，本地兜底仍在 */
    }
  }
  if (synced === 0) return 0;
  const latest = readStore();
  const target = latest[projectId] || [];
  for (const entry of pending) {
    if (!entry.backendId) continue;
    const found = target.find(item => item.id === entry.id);
    if (found) found.backendId = entry.backendId;
  }
  writeStore(latest);
  return synced;
}

/** 3 分钟内已有自动点则跳过。手动保存不走这里。 */
export function shouldAutoVersion(projectId: string, now = Date.now()): boolean {
  const arr = readStore()[projectId] || [];
  const last = arr[arr.length - 1];
  if (!last) return true;
  return now - last.at >= AUTO_VERSION_GAP_MS;
}
