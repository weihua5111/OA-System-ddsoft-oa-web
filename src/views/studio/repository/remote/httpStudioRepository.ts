/**
 * Studio HTTP 仓储实现（读写入口 / 协作 API / 永久预览链路）
 *
 * 20261002-chenweihua：后端不可达时不再回退本地模拟实现，直接让请求失败并抛出错误。
 * 本地草稿模式已在
 * @author chenweihua
 */
import { request } from '@/service/request';
import { useAuthStore } from '@/store/modules/auth';
import type { R } from '@/types';
import { toMessage } from '../../studio/core/message';
import {
  type Flag,
  type StudioAssetRecord,
  type StudioCanvasCreate,
  type StudioCanvasOrderItem,
  type StudioCanvasRecord,
  type StudioCanvasUpdate,
  type StudioCommentPayload,
  type StudioCommentQuery,
  type StudioCommentRecord,
  type StudioComponentQuery,
  type StudioComponentRecord,
  type StudioComponentSetQuery,
  type StudioComponentSetRecord,
  type StudioFolderCreate,
  type StudioFolderRecord,
  type StudioFolderUpdate,
  type StudioPageCreate,
  type StudioPageOrderItem,
  type StudioPagePatch,
  type StudioPageRecord,
  type StudioPageSave,
  type StudioPreviewBundle,
  type StudioProjectCreate,
  type StudioProjectPageResult,
  type StudioProjectQuery,
  type StudioProjectRecord,
  type StudioProjectUpdate,
  type StudioRepository,
  type StudioSearchResult
} from '../types';
import {
  type NormalizeFn,
  normalizeCanvas,
  normalizeFolder,
  normalizePage,
  normalizeProject,
  toNumber
} from './wireNormalize';
import type { StudioLibraryAssetPayload } from './studioLibraryHttp';
import { studioAssetHttp } from './studioCollabHttp';
import type { StudioEventUpsertPayload, StudioVariableUpsertPayload } from './studioEventHttp';

const BASE = '/studio';
const WRITE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json'
};

/** 把字符串 id 转成后端能接受的 PathVariable（可含校验逻辑）。20260922-chenweihua */
function asPathId(id: string, label: string): string {
  if (!id || typeof id !== 'string' || id.trim().length === 0) {
    throw new Error(`${label}ID 不能为空`);
  }
  return id.trim();
}

function toCreatedId(value: unknown): string {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  if (typeof value === 'number' && value > 0) return String(value);
  if (Array.isArray(value) && value.length > 0) {
    const head = value[0];
    if (typeof head === 'string' && head.trim().length > 0) return head.trim();
  }
  return '';
}

/** 提取响应中的 data，空响应返回 undefined */
function unwrap<T>(result: { data?: T; error?: unknown }): T | undefined {
  if (result.error) throw result.error;
  return result.data;
}

/** 同 unwrap，但要求响应必须有 data */
function unwrapRequired<T>(result: { data?: T; error?: unknown }): T {
  const d = unwrap(result);
  if (d === undefined) throw new Error('响应数据为空');
  return d;
}

function asCreatedId(value: unknown): string {
  const s = toCreatedId(value);
  if (!s) throw new Error('后端返回的创建结果为空，无法获得新 ID');
  return s;
}

/** 把后端 R<T> 里的 data 中的单条记录转成前端类型 */
function normalize<T>(raw: unknown, fn: NormalizeFn<T>, label: string): T {
  const normalized = fn(raw);
  if (!normalized) {
    const preview = raw && typeof raw === 'object' ? JSON.stringify(raw).slice(0, 200) : String(raw);
    throw new Error(`${label} 归一化失败；原始数据: ${preview}`);
  }
  return normalized;
}

/** 把后端 R<T[]> 里的 data 中的列表批量归一化 */
function normalizeList<T>(raw: unknown, fn: NormalizeFn<T>, label = '列表项'): T[] {
  if (raw == null) return [];
  const arr = Array.isArray(raw) ? raw : [];
  return arr
    .map((item, index) => {
      try {
        return normalize(item, fn, `${label}[${index}]`);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.warn(`[httpStudioRepository] ${label}[${index}] 归一化跳过:`, e);
        return null;
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

function invoke(p: Promise<unknown>): Promise<void> {
  return p.then(() => {
    /* noop */
  });
}

// ===================== 项目 =====================

async function listProjects(query: StudioProjectQuery): Promise<StudioProjectPageResult> {
  const { data, error } = await request<R<StudioProjectPageResult>>({
    url: `${BASE}/project/list`,
    method: 'get',
    params: query
  });
  if (error) throw error;
  const raw = data?.data;
  if (!raw) throw new Error('项目列表响应为空');
  return {
    total: toNumber(raw.total),
    rows: normalizeList(raw.rows, normalizeProject, '项目记录')
  };
}

async function getProject(id: string): Promise<StudioProjectRecord> {
  const pathId = asPathId(id, '项目');
  const { data, error } = await request<R<StudioProjectRecord>>({
    url: `${BASE}/project/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalize(data?.data, normalizeProject, '项目详情');
}

async function createProject(data: StudioProjectCreate): Promise<string> {
  const { data: resp } = await request<R<string>>({
    url: `${BASE}/project`,
    method: 'post',
    headers: WRITE_HEADERS,
    data
  });
  return asCreatedId(resp?.data);
}

async function updateProject(data: StudioProjectUpdate): Promise<number> {
  const revision = await unwrapRequired<unknown>(
    request<R<unknown>>({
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
      method: 'delete'
    })
  );
}

async function toggleProjectStar(id: string, starred: Flag): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/project/star/${asPathId(id, '项目')}/${starred}`,
      method: 'put'
    })
  );
}

// ===================== 预览（P2-T29-02）=====================

async function getPreviewBundle(projectId: string): Promise<StudioPreviewBundle> {
  const pathId = asPathId(projectId, '项目');
  const result = await request({
    url: `${BASE}/project/${encodeURIComponent(pathId)}/preview-bundle`,
    method: 'get'
  });
  const { data, error } = result as { data: unknown; error: unknown };
  if (error) throw error;
  const raw = (data ?? {}) as {
    project?: unknown;
    pages?: unknown;
    canvases?: unknown;
    folders?: unknown;
  };
  return {
    project: normalizeProject(raw.project),
    pages: normalizeList(raw.pages, normalizePage),
    canvases: normalizeList(raw.canvases, normalizeCanvas),
    folders: normalizeList(raw.folders, normalizeFolder)
  };
}

// ===================== 页面 =====================

async function listPages(projectId: string): Promise<StudioPageRecord[]> {
  const pathId = asPathId(projectId, '项目');
  const { data, error } = await request<R<StudioPageRecord[]>>({
    url: `${BASE}/page/list/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalizeList(data?.data, normalizePage, '页面记录');
}

async function getPage(id: string): Promise<StudioPageRecord> {
  const pathId = asPathId(id, '页面');
  const { data, error } = await request<R<StudioPageRecord>>({
    url: `${BASE}/page/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalize(data?.data, normalizePage, '页面详情');
}

async function createPage(data: StudioPageCreate): Promise<string> {
  const { data: resp } = await request<R<string>>({
    url: `${BASE}/page`,
    method: 'post',
    headers: WRITE_HEADERS,
    data
  });
  return asCreatedId(resp?.data);
}

async function savePage(data: StudioPageSave): Promise<number> {
  const revision = await unwrapRequired<unknown>(
    request<R<unknown>>({
      url: `${BASE}/page`,
      method: 'put',
      headers: WRITE_HEADERS,
      data
    })
  );
  return toNumber(revision);
}

async function savePagePatch(data: StudioPagePatch): Promise<number> {
  const revision = await unwrapRequired<unknown>(
    request<R<unknown>>({
      url: `${BASE}/page/patch`,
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
      method: 'delete'
    })
  );
}

async function listTrashPages(projectId: string): Promise<StudioPageRecord[]> {
  const pathId = asPathId(projectId, '项目');
  const { data, error } = await request<R<StudioPageRecord[]>>({
    url: `${BASE}/page/trash/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalizeList(data?.data, normalizePage, '回收站页面记录');
}

async function restorePages(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/page/restore/${ids.join(',')}`,
      method: 'put'
    })
  );
}

async function purgePages(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/page/purge/${ids.join(',')}`,
      method: 'delete'
    })
  );
}

// ===================== 画布 =====================

async function listCanvases(projectId: string): Promise<StudioCanvasRecord[]> {
  const pathId = asPathId(projectId, '项目');
  const { data, error } = await request<R<StudioCanvasRecord[]>>({
    url: `${BASE}/canvas/list/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalizeList(data?.data, normalizeCanvas, '画布记录');
}

async function listTrashCanvases(projectId: string): Promise<StudioCanvasRecord[]> {
  const pathId = asPathId(projectId, '项目');
  const { data, error } = await request<R<StudioCanvasRecord[]>>({
    url: `${BASE}/canvas/trash/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalizeList(data?.data, normalizeCanvas, '回收站画布记录');
}

async function getCanvas(id: string): Promise<StudioCanvasRecord> {
  const pathId = asPathId(id, '画布');
  const { data, error } = await request<R<StudioCanvasRecord>>({
    url: `${BASE}/canvas/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalize(data?.data, normalizeCanvas, '画布详情');
}

async function createCanvas(data: StudioCanvasCreate): Promise<string> {
  const { data: resp } = await request<R<string>>({
    url: `${BASE}/canvas`,
    method: 'post',
    headers: WRITE_HEADERS,
    data
  });
  return asCreatedId(resp?.data);
}

async function updateCanvas(data: StudioCanvasUpdate): Promise<number> {
  const revision = await unwrap<unknown>(
    request<R<unknown>>({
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
      method: 'delete'
    })
  );
}

async function restoreCanvases(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/restore/${ids.join(',')}`,
      method: 'put'
    })
  );
}

async function purgeCanvases(ids: string[]): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/purge/${ids.join(',')}`,
      method: 'delete'
    })
  );
}

async function assignCanvasFolder(canvasId: string, folderId: string | null): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/canvas/folder`,
      method: 'put',
      headers: WRITE_HEADERS,
      data: { canvasId, folderId }
    })
  );
}

// ===================== 文件夹（文档 17 C9）=====================

async function listFolders(projectId: string): Promise<StudioFolderRecord[]> {
  const pathId = asPathId(projectId, '项目');
  const { data, error } = await request<R<StudioFolderRecord[]>>({
    url: `${BASE}/folder/list/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalizeList(data?.data, normalizeFolder, '文件夹记录');
}

async function getFolder(id: string): Promise<StudioFolderRecord> {
  const pathId = asPathId(id, '文件夹');
  const { data, error } = await request<R<StudioFolderRecord>>({
    url: `${BASE}/folder/${encodeURIComponent(pathId)}`,
    method: 'get'
  });
  if (error) throw error;
  return normalize(data?.data, normalizeFolder, '文件夹详情');
}

async function createFolder(data: StudioFolderCreate): Promise<string> {
  const { data: resp } = await request<R<string>>({
    url: `${BASE}/folder`,
    method: 'post',
    headers: WRITE_HEADERS,
    data
  });
  return asCreatedId(resp?.data);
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
      method: 'delete'
    })
  );
}

// ===================== 组件库 / 协作 / 变量事件 =====================

async function search(query: string): Promise<StudioSearchResult> {
  const { data, error } = await request<R<StudioSearchResult>>({
    url: `${BASE}/search`,
    method: 'get',
    params: { q: query }
  });
  if (error) throw error;
  const raw = data?.data;
  if (!raw) throw new Error('搜索响应为空');
  return {
    projects: normalizeList(raw.projects, normalizeProject, '搜索-项目'),
    pages: normalizeList(raw.pages, normalizePage, '搜索-页面'),
    canvases: normalizeList(raw.canvases, normalizeCanvas, '搜索-画布')
  };
}

/** 20261002-chenweihua：向后端注册当前前端会话；主要用于协作房间管理 */
async function registerSession(projectId: string, sessionId: string): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/project/${encodeURIComponent(asPathId(projectId, '项目'))}/session/${encodeURIComponent(sessionId)}`,
      method: 'post'
    })
  );
}

async function removeSession(projectId: string, sessionId: string): Promise<void> {
  await invoke(
    request({
      url: `${BASE}/project/${encodeURIComponent(asPathId(projectId, '项目'))}/session/${encodeURIComponent(sessionId)}`,
      method: 'delete'
    })
  );
}

// ===================== export =====================

export const studioRepository: StudioRepository = {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProjects,
  toggleProjectStar,

  getPreviewBundle,

  listPages,
  getPage,
  createPage,
  savePage,
  savePagePatch,
  updatePageOrder,
  deletePages,
  listTrashPages,
  restorePages,
  purgePages,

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
  deleteFolders,

  search,
  registerSession,
  removeSession
};

export const studioAssetHttp = {
  query: (params: {
    projectId: string;
    keyword?: string;
    category?: string;
    pageNum?: number;
    pageSize?: number;
  }): Promise<StudioAssetRecord[]> => {
    const { projectId, ...rest } = params;
    return studioAssetHttp.query(params.projectId, rest);
  }
};

export const studioCommentHttp = {
  query: (params: StudioCommentQuery): Promise<StudioCommentRecord[]> => {
    return request<R<StudioCommentRecord[]>>({
      url: `${BASE}/comment/list`,
      method: 'get',
      params
    }).then(r => {
      if (r.error) throw r.error;
      return r.data?.data ?? [];
    });
  },
  add: (data: StudioCommentPayload): Promise<string> => {
    return request<R<string>>({
      url: `${BASE}/comment`,
      method: 'post',
      headers: WRITE_HEADERS,
      data
    }).then(r => {
      if (r.error) throw r.error;
      return String(r.data?.data ?? '');
    });
  },
  remove: (id: string): Promise<void> => {
    return request({
      url: `${BASE}/comment/${id}`,
      method: 'delete'
    }).then(() => {
      /* noop */
    });
  }
};

export function useStudioCollabApi() {
  const authStore = useAuthStore();
  const token = authStore.token ?? '';
  return {
    studioRepository,
    studioCommentHttp,
    studioAssetHttp,
    token
  };
}
