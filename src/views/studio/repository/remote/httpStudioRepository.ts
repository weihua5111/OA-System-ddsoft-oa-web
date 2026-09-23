/**
 * StudioRepository 的 HTTP 实现（默认导出为 studioRepository）。
 *
 * 20260920-chenweihua: 协作上线后默认走 HTTP。
 *
 * 20260916-chenweihua: 本文件承担三件容易出错的事，集中在这里做，业务代码就不必重复处理：
 *
 * 1. **数字还原**：后端打开了 `write-numbers-as-strings`，所有数字字段回来都是字符串。
 *    见 `../types.ts` 头部说明。
 * 2. **关闭重复提交拦截**：项目的请求拦截器对 POST/PUT 会缓存上一次的 url + 序列化后的 body，
 *    5 秒内重复即抛「数据正在处理，请勿重复提交」。而自动保存恰恰会连续发出多个 PUT，
 *    且拦截器为了做这个判重，需要对每次请求体做一次 **JSON.stringify** ——
 *    页面快照是 MB 级，白白序列化一遍没有意义。两个理由指向同一个做法：写请求显式带
 *    `repeatSubmit: false`。
 * 3. **revision 回传**：保存接口返回新版本号，需要用它覆盖本地值（否则第二次保存必报冲突）。
 *    这里直接把它还原成 number 返回，调用方不必再解析一次字符串。
 *
 * 导出的是一个普通对象而不是 class 实例：这些方法本身没有状态，
 * 写成 class 会被 `class-methods-use-this` 拦下，也无端多出一层实例语义。
 */

import { request } from '@/service/request';
import type {
  Flag,
  StudioCanvasCreate,
  StudioCanvasOrderItem,
  StudioCanvasRecord,
  StudioCanvasUpdate,
  StudioFolderCreate,
  StudioFolderRecord,
  StudioFolderUpdate,
  StudioPageCreate,
  StudioPageOrderItem,
  StudioPageRecord,
  StudioPageSave,
  StudioProjectCreate,
  StudioProjectPageResult,
  StudioProjectQuery,
  StudioProjectRecord,
  StudioProjectUpdate,
  StudioRepository,
  StudioPreviewBundle
} from '../types';
import { asCreatedId, asPathId } from './asCreatedId';

export { asCreatedId } from './asCreatedId';

/** 扁平请求结果：拦截器已把 R<T> 解包，`error` 非空即失败 */
type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

/** 接口前缀，与后端 `@RequestMapping("/studio/...")` 一致，**不带** Api 前缀 */
const BASE = '/studio';

/**
 * 写请求统一关闭重复提交拦截
 *
 * 除了避免「数据正在处理」误报，还顺带省掉拦截器对请求体的整份 JSON.stringify。
 */
const WRITE_HEADERS = { repeatSubmit: false, 'Cache-Control': 'no-cache' } as const;

/**
 * 把任意值还原成 number
 *
 * 后端所有数字都是字符串，这里统一转换；转换不出有限数时用兜底值，
 * 避免 `NaN` 流进坐标计算，把整块画布渲染成空白。
 */
function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** 解包响应并返回业务数据 */
async function unwrap<T>(result: FlatResult<T>): Promise<T> {
  const { data, error } = await result;
  if (error) {
    throw error;
  }
  return data as T;
}

/** 只关心成败、不关心返回体的写操作（删除 / 收藏 / 排序） */
async function invoke(result: FlatResult<unknown>): Promise<void> {
  const { error } = await result;
  if (error) {
    throw error;
  }
}

/** 归一化项目记录的所有数字字段 */
function normalizeProject(raw: unknown): StudioProjectRecord {
  const source = raw as StudioProjectRecord;
  return {
    ...source,
    canvasWidth: toNumber(source.canvasWidth),
    canvasHeight: toNumber(source.canvasHeight),
    revision: toNumber(source.revision),
    starred: (source.starred ?? '0') as Flag,
    status: (source.status ?? '0') as Flag,
    libraryJson: source.libraryJson ?? null
  };
}

/** 归一化页面记录的所有数字字段 */
function normalizePage(raw: unknown): StudioPageRecord {
  const source = raw as StudioPageRecord & { canvasId?: string | number | null };
  const canvasRaw = source.canvasId;
  return {
    ...source,
    canvasId: canvasRaw === undefined || canvasRaw === null || canvasRaw === '' ? null : String(canvasRaw),
    sortOrder: toNumber(source.sortOrder),
    width: toNumber(source.width),
    height: toNumber(source.height),
    revision: toNumber(source.revision)
  };
}

/** 归一化画布记录 */
function normalizeCanvas(raw: unknown): StudioCanvasRecord {
  const source = raw as StudioCanvasRecord & { folderId?: string | number | null; deletedAt?: string | null };
  const folderRaw = source.folderId;
  return {
    ...source,
    id: String(source.id),
    projectId: String(source.projectId),
    folderId: folderRaw === undefined || folderRaw === null || folderRaw === '' ? null : String(folderRaw),
    sortOrder: toNumber(source.sortOrder),
    width: toNumber(source.width),
    height: toNumber(source.height),
    revision: toNumber(source.revision),
    deletedAt: source.deletedAt ?? null
  };
}

/** 归一化文件夹记录（文档 17 C9） */
function normalizeFolder(raw: unknown): StudioFolderRecord {
  const source = raw as StudioFolderRecord;
  return {
    ...source,
    id: String(source.id),
    projectId: String(source.projectId),
    folderName: source.folderName ?? '文件夹',
    sortOrder: toNumber(source.sortOrder)
  };
}

/** 批量归一化（后端异常返回非数组时退化为空数组，避免调用方拿到 undefined 后到处判空） */
function normalizeList<T>(raw: unknown, normalizeOne: (item: unknown) => T): T[] {
  return Array.isArray(raw) ? raw.map(item => normalizeOne(item)) : [];
}

// ===================== 项目 =====================

async function listProjects(query: StudioProjectQuery): Promise<StudioProjectPageResult> {
  const raw = await unwrap<Record<string, unknown>>(
    request({
      url: `${BASE}/project/list`,
      method: 'get',
      params: query
    })
  );
  return {
    total: toNumber(raw?.total, 0),
    rows: normalizeList(raw?.rows, normalizeProject)
  };
}

async function getProject(id: string): Promise<StudioProjectRecord> {
  const pathId = asPathId(id, '项目');
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/project/${encodeURIComponent(pathId)}`,
      method: 'get'
    })
  );
  return normalizeProject(raw);
}

async function createProject(data: StudioProjectCreate): Promise<string> {
  const id = await unwrap<unknown>(
    request({
      url: `${BASE}/project`,
      method: 'post',
      headers: WRITE_HEADERS,
      data
    })
  );
  return asCreatedId(id);
}

async function updateProject(data: StudioProjectUpdate): Promise<number> {
  // libraryJson 随项目乐观锁一并落库（M10）；勿再剥掉，否则切回 HTTP 后组件库丢。
  // 20260919-chenweihua
  const revision = await unwrap<unknown>(
    request({
      url: `${BASE}/project`,
      method: 'put',
      headers: WRITE_HEADERS,
      data
    })
  );
  return toNumber(revision);
}

async function deleteProjects(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/project/${ids.join(',')}`,
      method: 'delete',
      headers: WRITE_HEADERS
    })
  );
}

/**
 * 切换收藏
 *
 * 后端单独开了 `/star/{id}` 而不是复用主更新接口：收藏是列表页的高频轻操作，
 * 走主更新接口要先取到 revision，既多一次请求，也容易和编辑器的保存互相打断。
 * 因此这里**不需要**传 revision —— 冲突提示不会出现在「点个收藏」上。
 */
async function toggleProjectStar(id: string, starred: Flag): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/project/star/${encodeURIComponent(id)}`,
      method: 'put',
      headers: WRITE_HEADERS,
      params: { starred }
    })
  );
}

async function countProjectPages(projectId: string): Promise<number> {
  const count = await unwrap<unknown>(
    request({
      url: `${BASE}/project/${encodeURIComponent(projectId)}/pageCount`,
      method: 'get'
    })
  );
  return toNumber(count);
}

/**
 * 预览冷路径一次拉齐。304 时返回 null（调用方走 L1）。
 * 20260923-chenweihua（P2-T29-02）
 */
async function getPreviewBundle(
  projectId: string,
  ifNoneMatch?: string | null
): Promise<StudioPreviewBundle | null> {
  const pathId = asPathId(projectId, '项目');
  const headers: Record<string, string> = {};
  if (ifNoneMatch) headers['If-None-Match'] = ifNoneMatch;
  const result = await request({
    url: `${BASE}/project/${encodeURIComponent(pathId)}/preview-bundle`,
    method: 'get',
    headers
  });
  const { data, error, response } = result as {
    data: unknown;
    error: unknown;
    response?: { status?: number; headers?: Record<string, string> };
  };
  if (response?.status === 304) return null;
  if (error) throw error;
  const raw = (data ?? {}) as {
    project?: unknown;
    pages?: unknown;
    canvases?: unknown;
    folders?: unknown;
  };
  const etagHeader = response?.headers?.etag ?? response?.headers?.ETag;
  return {
    project: normalizeProject(raw.project),
    pages: normalizeList(raw.pages, normalizePage),
    canvases: normalizeList(raw.canvases, normalizeCanvas),
    folders: normalizeList(raw.folders, normalizeFolder),
    etag: typeof etagHeader === 'string' ? etagHeader : undefined
  };
}

// ===================== 页面 =====================

async function listPages(projectId: string): Promise<StudioPageRecord[]> {
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/page/list/${encodeURIComponent(projectId)}`,
      method: 'get'
    })
  );
  return normalizeList(raw, normalizePage);
}

async function getPage(id: string): Promise<StudioPageRecord> {
  const pathId = asPathId(id, '页面');
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/page/${encodeURIComponent(pathId)}`,
      method: 'get'
    })
  );
  return normalizePage(raw);
}

async function createPage(data: StudioPageCreate): Promise<string> {
  const id = await unwrap<unknown>(
    request({
      url: `${BASE}/page`,
      method: 'post',
      headers: WRITE_HEADERS,
      data
    })
  );
  return asCreatedId(id);
}

async function savePage(data: StudioPageSave): Promise<number> {
  const revision = await unwrap<unknown>(
    request({
      url: `${BASE}/page`,
      method: 'put',
      headers: WRITE_HEADERS,
      data
    })
  );
  return toNumber(revision);
}

async function updatePageOrder(orders: StudioPageOrderItem[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/page/order`,
      method: 'put',
      headers: WRITE_HEADERS,
      data: orders
    })
  );
}

async function deletePages(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/page/${ids.join(',')}`,
      method: 'delete',
      headers: WRITE_HEADERS
    })
  );
}

// ===================== 画布 =====================

async function listCanvases(projectId: string): Promise<StudioCanvasRecord[]> {
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/canvas/list/${encodeURIComponent(projectId)}`,
      method: 'get'
    })
  );
  return normalizeList(raw, normalizeCanvas);
}

async function listTrashCanvases(projectId: string): Promise<StudioCanvasRecord[]> {
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/canvas/trash/${encodeURIComponent(projectId)}`,
      method: 'get'
    })
  );
  return normalizeList(raw, normalizeCanvas);
}

async function getCanvas(id: string): Promise<StudioCanvasRecord> {
  const pathId = asPathId(id, '画布');
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/canvas/${encodeURIComponent(pathId)}`,
      method: 'get'
    })
  );
  return normalizeCanvas(raw);
}

async function createCanvas(data: StudioCanvasCreate): Promise<string> {
  const id = await unwrap<unknown>(
    request({
      url: `${BASE}/canvas`,
      method: 'post',
      headers: WRITE_HEADERS,
      data
    })
  );
  return asCreatedId(id);
}

async function updateCanvas(data: StudioCanvasUpdate): Promise<number> {
  const revision = await unwrap<unknown>(
    request({
      url: `${BASE}/canvas`,
      method: 'put',
      headers: WRITE_HEADERS,
      data
    })
  );
  return toNumber(revision);
}

async function updateCanvasOrder(orders: StudioCanvasOrderItem[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/order`,
      method: 'put',
      headers: WRITE_HEADERS,
      data: orders
    })
  );
}

async function deleteCanvases(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/${ids.join(',')}`,
      method: 'delete',
      headers: WRITE_HEADERS
    })
  );
}

async function restoreCanvases(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/restore/${ids.join(',')}`,
      method: 'put',
      headers: WRITE_HEADERS
    })
  );
}

async function purgeCanvases(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/purge/${ids.join(',')}`,
      method: 'delete',
      headers: WRITE_HEADERS
    })
  );
}

/** 画布移入/移出文件夹；folderId=null 回根 */
async function assignCanvasFolder(canvasId: string, folderId: string | null): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/folder`,
      method: 'put',
      headers: WRITE_HEADERS,
      data: { id: canvasId, folderId }
    })
  );
}

// ===================== 文件夹（文档 17 C9）=====================

async function listFolders(projectId: string): Promise<StudioFolderRecord[]> {
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/folder/list/${encodeURIComponent(projectId)}`,
      method: 'get'
    })
  );
  return normalizeList(raw, normalizeFolder);
}

async function getFolder(id: string): Promise<StudioFolderRecord> {
  const pathId = asPathId(id, '文件夹');
  const raw = await unwrap<unknown>(
    request({
      url: `${BASE}/folder/${encodeURIComponent(pathId)}`,
      method: 'get'
    })
  );
  return normalizeFolder(raw);
}

async function createFolder(data: StudioFolderCreate): Promise<string> {
  const id = await unwrap<unknown>(
    request({
      url: `${BASE}/folder`,
      method: 'post',
      headers: WRITE_HEADERS,
      data
    })
  );
  return asCreatedId(id);
}

async function updateFolder(data: StudioFolderUpdate): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/folder`,
      method: 'put',
      headers: WRITE_HEADERS,
      data
    })
  );
}

async function deleteFolders(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/folder/${ids.join(',')}`,
      method: 'delete',
      headers: WRITE_HEADERS
    })
  );
}

/** 全局唯一实例：仓储无状态，重复创建只会分散请求缓存的作用 */
export const studioRepository: StudioRepository = {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProjects,
  toggleProjectStar,
  countProjectPages,
  getPreviewBundle,
  listPages,
  getPage,
  createPage,
  savePage,
  updatePageOrder,
  deletePages,
  listCanvases,
  listTrashCanvases,
  getCanvas,
  createCanvas,
  updateCanvas,
  updateCanvasOrder,
  deleteCanvases,
  restoreCanvases,
  purgeCanvases,
  assignCanvasFolder,
  listFolders,
  getFolder,
  createFolder,
  updateFolder,
  deleteFolders
};
