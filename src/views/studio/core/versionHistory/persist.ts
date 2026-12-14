/**
 * 版本历史：后台 studio_version 主存储 + 本地 localStorage 草稿兜底（文档 35 §2.7 / §4.3）。
 *
 * - 后台通时「列表以上台为主」：listMergedVersionEntries 拉后台全量（跨设备可见，
 *   文档 35 + 20261001 跨设备全量增强），本地仅按 backendId 对齐补完整快照，
 *   并把无 backendId 的本地草稿合入；后台不可达 / 草稿模式回退本地最近 5 条；
 * - 本地保留最近 5 条作为离线兜底（VERSION_MAX=5），后台维护全量（服务端 30 条上限）；
 * - pushVersion 保存时本地立即可用，上推改为 2s 防抖合并（文档 35 §7 4.3）：
 *   窗口内连续保存只触发一次 syncLocalVersions 批量补推（并发上限 2），成功回填 backendId；
 * - 启动/切项目由 document store 触发 syncLocalVersions，把无 backendId 的
 *   本地积压条目补推上后台 —— 以 backendId 为幂等标记，重启/多端不产生重复版本；
 * - 多实例缓存一致性：本模块不设共享缓存，合并列表每次实时拉后台，不存在
 *   多实例缓存不一致问题；后端偏好缓存的一致性取舍见 StudioPreferenceApplicationService。
 * - 后台不可达一律静默降级，本地快照不受影响（恢复/对比永不依赖网络）。
 *
 * 对齐 miro store.js 版本段。
 * 20260919-chenweihua / 20260930-chenweihua / 20261001-chenweihua
 */

import { cloneValue } from '../historySnapshot';
import { nextId } from '../id';
import { STUDIO_LS_PREFIX } from '../../route';
import { studioVersionHttp } from '../../repository/remote/studioVersionHttp';
import type { StudioVersionMeta } from '../../repository/remote/studioVersionHttp';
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
/** 版本历史上推防抖窗口（ms）：文档 35 §7 4.3 要求版本历史 2s 防抖合并 */
export const VERSION_SYNC_DEBOUNCE_MS = 2_000;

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
  /** 快照节点总数（真实统计）；旧数据缺失时由上推路径回退解码计算。20261001-chenweihua */
  nodeCount?: number;
}

type VersionBucket = Record<string, VersionEntry[]>;

/**
 * 整桶缓存。20261214-chenweihua（优化清单 C2）
 *
 * 每次自动保存原先都「JSON.parse 整桶 → 改一个项目 → JSON.stringify 整桶」，
 * 桶里每个项目最多 5 条快照、每条快照是一次整档序列化，解析/Stringify 的成本随
 * 项目数与快照体积线性增长，而这一串动作全在自动保存的同步路径上。
 *
 * 现在：① 解析结果按 localStorage 原文缓存，原文没变（没有别的标签页写过）就复用；
 *      ② 写回时按项目复用已序列化片段，未改动的项目不再重新序列化它的整页快照。
 * 落盘格式与读取语义完全不变，仍是 `{ [projectId]: VersionEntry[] }` 单键。
 */
let bucketCache: { raw: string; store: VersionBucket } | null = null;
/** projectId → 该项目数组已序列化的 JSON 片段 */
const projectFragments = new Map<string, string>();

function readStore(): VersionBucket {
  let text = '';
  try {
    text = localStorage.getItem(LS_VERSIONS) ?? '';
  } catch {
    text = '';
  }
  if (bucketCache && bucketCache.raw === text) return bucketCache.store;
  projectFragments.clear();
  if (!text) {
    bucketCache = { raw: text, store: {} };
    return bucketCache.store;
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    const store = parsed && typeof parsed === 'object' ? (parsed as VersionBucket) : {};
    bucketCache = { raw: text, store };
    return store;
  } catch {
    bucketCache = { raw: text, store: {} };
    return bucketCache.store;
  }
}

/** 按项目拼装整桶 JSON：未改动的项目直接复用上次的片段，不重新序列化 */
function serializeBucket(store: VersionBucket): string {
  const parts: string[] = [];
  for (const key of Object.keys(store)) {
    let fragment = projectFragments.get(key);
    if (fragment === undefined) {
      fragment = JSON.stringify(store[key] ?? []);
      projectFragments.set(key, fragment);
    }
    parts.push(`${JSON.stringify(key)}:${fragment}`);
  }
  return `{${parts.join(',')}}`;
}

/** 桶里已不存在的项目，片段一并丢弃，避免缓存无限增长 */
function dropStaleFragments(store: VersionBucket): void {
  for (const key of [...projectFragments.keys()]) {
    if (!(key in store)) projectFragments.delete(key);
  }
}

/**
 * @param touched 本次写过内容的项目：它们的片段必须重新序列化，其余项目复用缓存
 */
function writeStore(store: VersionBucket, touched: readonly string[] = []): void {
  for (const projectId of touched) projectFragments.delete(projectId);
  dropStaleFragments(store);
  try {
    const text = serializeBucket(store);
    localStorage.setItem(LS_VERSIONS, text);
    bucketCache = { raw: text, store };
  } catch {
    for (const key of Object.keys(store)) {
      store[key] = (store[key] || []).slice(-VERSION_OVERFLOW);
    }
    projectFragments.clear();
    try {
      const text = serializeBucket(store);
      localStorage.setItem(LS_VERSIONS, text);
      bucketCache = { raw: text, store };
    } catch {
      /* 仍失败则丢弃本次写入；缓存作废，下次读走真实 localStorage */
      bucketCache = null;
      projectFragments.clear();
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
 * 版本历史上推防抖（文档 35 §7 4.3：版本历史 2s 防抖合并）。
 * pushVersion 不逐条即时 POST（会产生请求风暴），而是重置项目级定时器，
 * 2s 窗口结束只触发一次 syncLocalVersions 批量补推 —— 幂等（backendId 去重）且请求数收敛。
 * 按 projectId 独立计时，跨项目互不干扰。20260930-chenweihua
 */
const projectSyncTimers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleVersionSync(projectId: string): void {
  if (!projectId) return;
  const timer = projectSyncTimers.get(projectId);
  if (timer) clearTimeout(timer);
  projectSyncTimers.set(
    projectId,
    setTimeout(() => {
      projectSyncTimers.delete(projectId);
      void syncLocalVersions(projectId);
    }, VERSION_SYNC_DEBOUNCE_MS)
  );
}

/**
 * 立即冲刷某项目的防抖窗口并同步（页面切走/测试收尾用，语义 = 2s 到点）。
 * 返回本次补推成功条数；返回 0 表示无待同步或全部失败（幂等）。
 */
export async function flushVersionSync(projectId: string): Promise<number> {
  const timer = projectSyncTimers.get(projectId);
  if (timer) {
    clearTimeout(timer);
    projectSyncTimers.delete(projectId);
  }
  return syncLocalVersions(projectId);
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
  const slices = capturePageSlices(pages);
  const data = encodeVersionData(slices);
  const store = readStore();
  if (!store[projectId]) store[projectId] = [];
  const arr = store[projectId];
  const last = arr[arr.length - 1];
  if (last && last.data === data) return null;
  const entry: VersionEntry = {
    id: nextId('ver'),
    at: Date.now(),
    label: label.trim().slice(0, VERSION_LABEL_MAX) || '手动保存',
    data,
    by,
    /** 真实节点数：全部页组件求和，随上推写入后台 nodeCount 列。20261001-chenweihua */
    nodeCount: slices.reduce((total, slice) => total + slice.components.length, 0)
  };
  arr.push(entry);
  while (arr.length > VERSION_MAX) arr.shift();
  writeStore(store, [projectId]);
  // 本地即时返回；后台异步双写经 2s 防抖合并批量补推（文档 35 §7 4.3）
  scheduleVersionSync(projectId);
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
  writeStore(store, [projectId]);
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
  if (arr.length === 0) Reflect.deleteProperty(store, projectId);
  writeStore(store, [projectId]);
  return true;
}

/**
 * 旧版本记录（升级前数据无 nodeCount 字段）上推前的回退统计：解码后逐页组件求和。
 * 仅旧数据触发，量级为本地兜底 5 条，单次解码开销可接受。20261001-chenweihua
 */
function countNodesInData(data: string): number {
  const slices = decodeVersionData(data);
  if (!slices) return 0;
  return slices.reduce((total, slice) => total + slice.components.length, 0);
}

/** 批量上推并发上限：积压多条时不逐条串行等待，也不打爆后端。20261001-chenweihua */
const SYNC_CONCURRENCY_MAX = 2;

/**
 * 把本地尚未同步（无 backendId）的版本补推上后台（文档 35 §4.3 联网自动同步）。
 * 并发上限 2；单条失败（如离线/快照超限）不阻断其余，返回成功条数供调用方判断。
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
  let cursor = 0;
  /** 固定 2 个 worker 竞争推进 pending 游标，互不等待单条失败 */
  const worker = async (): Promise<void> => {
    while (cursor < pending.length) {
      const entry = pending[cursor];
      cursor += 1;
      try {
        // eslint-disable-next-line no-await-in-loop -- 版本逐个上推后端：失败要单独标记重试，不能并发后互相覆盖
        const backendId = await studioVersionHttp.createStudioVersion({
          projectId,
          pageId: null,
          versionLabel: entry.label,
          snapshot: entry.data,
          nodeCount: entry.nodeCount ?? countNodesInData(entry.data)
        });
        entry.backendId = backendId;
        synced += 1;
      } catch {
        /* 单条失败继续下一条；全部失败时静默，本地兜底仍在 */
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(SYNC_CONCURRENCY_MAX, pending.length) }, () => worker()));
  if (synced === 0) return 0;
  const latest = readStore();
  const target = latest[projectId] || [];
  for (const entry of pending) {
    if (!entry.backendId) continue;
    const found = target.find(item => item.id === entry.id);
    if (found) found.backendId = entry.backendId;
  }
  writeStore(latest, [projectId]);
  return synced;
}

/**
 * 后台版本元信息 → 面板条目。data 置空串：后台列表刻意不含 snapshot 大字段
 * （《StudioVersionRepositoryImpl》注释：一个快照可达数 MB），
 * 跨设备条目仅元信息可见，恢复/对比由面板按 data 为空禁用。20261001-chenweihua
 */
function backendMetaToEntry(meta: StudioVersionMeta): VersionEntry {
  return {
    id: meta.id,
    at: Date.parse(meta.createTime) || 0,
    label: meta.versionLabel?.trim() || '版本',
    data: '',
    by: meta.createBy || '我',
    backendId: meta.id,
    nodeCount: meta.nodeCount
  };
}

/**
 * 版本列表统一入口（文档 35 §4.3 + 20261001 跨设备全量增强，后台主存储）：
 * - 后台通时：后台全量列表为主（含其他设备创建的版本），本地已同步条目按 backendId
 *   对齐取本地（快照完整可恢复/对比），无 backendId 的本地草稿合入；
 * - 后台不可达：静默回退本地最近 5 条（离线兜底，恢复/对比能力不退）。
 * 返回新→旧。20261001-chenweihua / 20261002 去掉草稿模式分支
 */
export async function listMergedVersionEntries(projectId: string): Promise<VersionEntry[]> {
  if (!projectId) return [];
  const localEntries = listVersions(projectId);
  let metas: StudioVersionMeta[];
  try {
    metas = await studioVersionHttp.listStudioVersions(projectId);
  } catch {
    return localEntries;
  }
  const localByBackendId = new Map<string, VersionEntry>();
  for (const entry of localEntries) {
    if (entry.backendId) localByBackendId.set(entry.backendId, entry);
  }
  const merged: VersionEntry[] = [];
  const seen = new Set<string>();
  for (const meta of metas) {
    merged.push(localByBackendId.get(meta.id) ?? backendMetaToEntry(meta));
    seen.add(meta.id);
  }
  for (const entry of localEntries) {
    if (entry.backendId && seen.has(entry.backendId)) continue;
    merged.push(entry);
  }
  merged.sort((a, b) => b.at - a.at);
  return merged;
}

/** 3 分钟内已有自动点则跳过。手动保存不走这里。 */
export function shouldAutoVersion(projectId: string, now = Date.now()): boolean {
  const arr = readStore()[projectId] || [];
  const last = arr[arr.length - 1];
  if (!last) return true;
  return now - last.at >= AUTO_VERSION_GAP_MS;
}
