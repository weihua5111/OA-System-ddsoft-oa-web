/**
 * 20260918-chenweihua
 * StudioRepository 本地实现：数据落 localStorage，不打后端。
 *
 * 背景：画布/页面新建 404；用户要求先把前端功能做通，后台统一接入延后。
 * 切换回 HTTP：改 `repository/index.ts` 一行导出即可（见 PROGRESS / MEMORY）。
 *
 * 从属口径（硬约束）：
 *   1. 项目 / 画布 / 页面各自独立 id（nextId 前缀 prj/cv/pg）；
 *   2. 页面必须带 canvasId，且画布须同项目、未进回收站；
 *   3. 读库时 repair 悬空页，挂回同项目首张活跃画布。
 *
 * 依赖：core/id、core/constants、repository/types
 * 被依赖：repository/index.ts
 */

import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH } from '../../core/constants';
import { nextId } from '../../core/id';
import { STUDIO_LS_PREFIX } from '../../route';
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
  StudioPagePatch,
  StudioPageRecord,
  StudioPageSave,
  StudioProjectCreate,
  StudioProjectPageResult,
  StudioProjectQuery,
  StudioProjectRecord,
  StudioProjectUpdate,
  StudioRepository
} from '../types';

/** localStorage 键；切回 HTTP 后本库可弃用或作离线兜底 */
const LS_KEY = `${STUDIO_LS_PREFIX}local.db`;

interface LocalDb {
  projects: StudioProjectRecord[];
  pages: StudioPageRecord[];
  canvases: StudioCanvasRecord[];
  folders: StudioFolderRecord[];
}

function emptyDb(): LocalDb {
  return { projects: [], pages: [], canvases: [], folders: [] };
}

function nowIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function loadDb(): LocalDb {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw) as Partial<LocalDb>;
    const db: LocalDb = {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      pages: Array.isArray(parsed.pages) ? parsed.pages : [],
      canvases: Array.isArray(parsed.canvases) ? parsed.canvases : [],
      folders: Array.isArray(parsed.folders) ? parsed.folders : []
    };
    repairPageCanvasOwnership(db);
    return db;
  } catch {
    return emptyDb();
  }
}

/**
 * 修复悬空页：无 canvasId、画布不存在、或画布跨项目时，挂回同项目首张活跃画布。
 * 注意：画布已进回收站（deletedAt）时页仍挂在该画布上，**不得**迁走，否则恢复画布会丢页。
 * 20260918-chenweihua
 */
function repairPageCanvasOwnership(db: LocalDb): void {
  let dirty = false;
  for (const page of db.pages) {
    const canvas = page.canvasId ? db.canvases.find(c => c.id === page.canvasId) : undefined;
    // 画布存在且同项目（含回收站）→ 从属有效，保留
    if (canvas && canvas.projectId === page.projectId) continue;

    const host = db.canvases.find(c => c.projectId === page.projectId && !c.deletedAt);
    if (!host) continue;
    page.canvasId = host.id;
    dirty = true;
  }
  if (dirty) saveDb(db);
}

function saveDb(db: LocalDb): void {
  localStorage.setItem(LS_KEY, JSON.stringify(db));
}

function emptyPageContent(): string {
  return JSON.stringify({
    nodes: [],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  });
}

function fail(message: string): never {
  throw new Error(message);
}

async function listProjects(query: StudioProjectQuery): Promise<StudioProjectPageResult> {
  const db = loadDb();
  let rows = [...db.projects];
  const keyword = query.projectName?.trim().toLowerCase();
  if (keyword) {
    rows = rows.filter(p => p.projectName.toLowerCase().includes(keyword));
  }
  if (query.starred === '1') {
    rows = rows.filter(p => p.starred === '1');
  }
  if (query.projectType) {
    rows = rows.filter(p => p.projectType === query.projectType);
  }
  rows.sort((a, b) => String(b.updateTime).localeCompare(String(a.updateTime)));
  const pageNum = Math.max(1, query.pageNum || 1);
  const pageSize = Math.max(1, query.pageSize || 24);
  const start = (pageNum - 1) * pageSize;
  return { total: rows.length, rows: rows.slice(start, start + pageSize) };
}

/**
 * 按 id 取项目；本地库没有时自动建一份空壳（兼容旧编辑器 URL / 硬刷新）。
 * 20260918-chenweihua
 */
async function getProject(id: string): Promise<StudioProjectRecord> {
  const db = loadDb();
  const existing = db.projects.find(p => p.id === id);
  if (existing) return { ...existing };

  const ts = nowIso();
  const canvasId = nextId('cv');
  const pageId = nextId('pg');
  const project: StudioProjectRecord = {
    id,
    projectName: '未命名项目',
    projectType: 'design',
    description: null,
    canvasWidth: DEFAULT_CANVAS_WIDTH,
    canvasHeight: DEFAULT_CANVAS_HEIGHT,
    coverUrl: null,
    starred: '0',
    status: '0',
    revision: 0,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  };
  db.projects.unshift(project);
  db.canvases.push({
    id: canvasId,
    projectId: id,
    canvasName: '画布',
    sortOrder: 0,
    folderId: null,
    width: DEFAULT_CANVAS_WIDTH,
    height: DEFAULT_CANVAS_HEIGHT,
    background: null,
    deletedAt: null,
    revision: 0,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  });
  db.pages.push({
    id: pageId,
    projectId: id,
    canvasId,
    pageName: '页面 1',
    sortOrder: 0,
    width: DEFAULT_CANVAS_WIDTH,
    height: DEFAULT_CANVAS_HEIGHT,
    background: null,
    content: emptyPageContent(),
    revision: 0,
    deletedAt: null,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  });
  saveDb(db);
  return { ...project };
}

async function createProject(data: StudioProjectCreate): Promise<string> {
  const db = loadDb();
  const ts = nowIso();
  const projectId = nextId('prj');
  const canvasId = nextId('cv');
  const pageId = nextId('pg');
  const width = data.canvasWidth ?? DEFAULT_CANVAS_WIDTH;
  const height = data.canvasHeight ?? DEFAULT_CANVAS_HEIGHT;

  const project: StudioProjectRecord = {
    id: projectId,
    projectName: data.projectName.trim() || '未命名项目',
    projectType: data.projectType,
    description: data.description ?? null,
    canvasWidth: width,
    canvasHeight: height,
    coverUrl: null,
    starred: '0',
    status: '0',
    revision: 0,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  };

  const canvas: StudioCanvasRecord = {
    id: canvasId,
    projectId,
    canvasName: '画布',
    sortOrder: 0,
    folderId: null,
    width,
    height,
    background: null,
    deletedAt: null,
    revision: 0,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  };

  const page: StudioPageRecord = {
    id: pageId,
    projectId,
    canvasId,
    pageName: '页面 1',
    sortOrder: 0,
    width,
    height,
    background: null,
    content: emptyPageContent(),
    revision: 0,
    deletedAt: null,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  };

  db.projects.unshift(project);
  db.canvases.push(canvas);
  db.pages.push(page);
  saveDb(db);
  return projectId;
}

async function updateProject(data: StudioProjectUpdate): Promise<number> {
  const db = loadDb();
  const project = db.projects.find(p => p.id === data.id);
  if (!project) fail('项目不存在');
  if (project.revision !== data.revision) fail('该项目已被其他会话修改，请刷新后重试');
  if (data.projectName !== undefined) project.projectName = data.projectName;
  if (data.description !== undefined) project.description = data.description;
  if (data.coverUrl !== undefined) project.coverUrl = data.coverUrl;
  if (data.canvasWidth !== undefined) project.canvasWidth = data.canvasWidth;
  if (data.canvasHeight !== undefined) project.canvasHeight = data.canvasHeight;
  if (data.libraryJson !== undefined) project.libraryJson = data.libraryJson;
  project.revision += 1;
  project.updateTime = nowIso();
  saveDb(db);
  return project.revision;
}

async function deleteProjects(ids: string[]): Promise<void> {
  const db = loadDb();
  const remove = new Set(ids);
  db.projects = db.projects.filter(p => !remove.has(p.id));
  db.canvases = db.canvases.filter(c => !remove.has(c.projectId));
  db.pages = db.pages.filter(p => !remove.has(p.projectId));
  db.folders = db.folders.filter(f => !remove.has(f.projectId));
  saveDb(db);
}

async function toggleProjectStar(id: string, starred: Flag): Promise<void> {
  const db = loadDb();
  const project = db.projects.find(p => p.id === id);
  if (!project) fail('项目不存在');
  project.starred = starred;
  project.updateTime = nowIso();
  saveDb(db);
}

async function countProjectPages(projectId: string): Promise<number> {
  const db = loadDb();
  // 仅计活跃画布上的活跃页（回收站不计）
  const live = new Set(db.canvases.filter(c => c.projectId === projectId && !c.deletedAt).map(c => c.id));
  return db.pages.filter(p => p.projectId === projectId && p.canvasId && live.has(p.canvasId) && !p.deletedAt).length;
}

async function listPages(projectId: string): Promise<StudioPageRecord[]> {
  return loadDb()
    .pages.filter(p => p.projectId === projectId && !p.deletedAt)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ content: _content, ...rest }) => ({ ...rest, content: undefined }));
}

async function getPage(id: string): Promise<StudioPageRecord> {
  const page = loadDb().pages.find(p => p.id === id);
  if (!page) fail('页面不存在');
  return { ...page };
}

async function createPage(data: StudioPageCreate): Promise<string> {
  const db = loadDb();
  const project = db.projects.find(p => p.id === data.projectId);
  if (!project) fail('项目不存在');
  const canvasId = data.canvasId?.trim() ?? '';
  if (!canvasId) fail('新建页面必须指定归属画布（canvasId）');
  const canvas = db.canvases.find(c => c.id === canvasId && !c.deletedAt);
  if (!canvas) fail('归属画布不存在或已在回收站');
  if (canvas.projectId !== data.projectId) fail('画布与项目不匹配，无法挂页');

  const siblings = db.pages.filter(p => p.canvasId === canvasId && !p.deletedAt);
  const maxOrder = siblings.reduce((m, p) => Math.max(m, p.sortOrder), -1);
  const ts = nowIso();
  // 每页独立 id；与画布 id、项目 id 均不共用
  const id = nextId('pg');
  if (db.pages.some(p => p.id === id)) fail('页面 ID 冲突，请重试');

  db.pages.push({
    id,
    projectId: data.projectId,
    canvasId,
    pageName: data.pageName.trim() || '页面',
    sortOrder: maxOrder + 1,
    width: data.width ?? canvas.width,
    height: data.height ?? canvas.height,
    background: null,
    content: emptyPageContent(),
    revision: 0,
    deletedAt: null,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  });
  project.updateTime = ts;
  saveDb(db);
  return id;
}

async function savePage(data: StudioPageSave): Promise<number> {
  const db = loadDb();
  const page = db.pages.find(p => p.id === data.id);
  if (!page) fail('页面不存在');
  if (page.revision !== data.revision) fail('该页面已被其他会话修改，请刷新后重试');
  if (data.content !== undefined) page.content = data.content;
  if (data.pageName !== undefined) page.pageName = data.pageName;
  if (data.width !== undefined) page.width = data.width;
  if (data.height !== undefined) page.height = data.height;
  if (data.background !== undefined) page.background = data.background;
  if (data.canvasId !== undefined) {
    const nextCanvasId = data.canvasId.trim();
    if (!nextCanvasId) fail('页面必须归属画布，canvasId 不能为空');
    const canvas = db.canvases.find(c => c.id === nextCanvasId && !c.deletedAt);
    if (!canvas) fail('目标画布不存在或已在回收站');
    if (canvas.projectId !== page.projectId) fail('不能把页面挂到其他项目的画布');
    page.canvasId = nextCanvasId;
  }
  if (!page.canvasId) fail('页面缺少归属画布');
  page.revision += 1;
  page.updateTime = nowIso();
  const project = db.projects.find(p => p.id === page.projectId);
  if (project) project.updateTime = page.updateTime;
  saveDb(db);
  return page.revision;
}

/**
 * 页面按 id 差分保存（方案 (b)）的本地实现：校验 revision，按 id 合入 content 的 nodes。
 * 与 savePage 同口径（乐观锁 revision+1）；仅做与后端 applyNodePatch 语义一致的合并，供单测/离线用。
 * 20261006-chenweihua
 */
async function savePagePatch(data: StudioPagePatch): Promise<number> {
  const db = loadDb();
  const page = db.pages.find(p => p.id === data.id);
  if (!page) fail('页面不存在');
  if (page.revision !== data.revision) fail('该页面已被其他会话修改，请刷新后重试');
  // content 由 emptyPageContent()/savePage 保证为字符串；缺省时按空页处理（与整页保存同口径）
  const content = JSON.parse(page.content ?? '{"nodes":[]}') as {
    nodes: Array<Record<string, unknown>>;
    [k: string]: unknown;
  };
  const nodes = Array.isArray(content.nodes) ? [...content.nodes] : [];
  const deleted = new Set(data.deletes);
  const kept = nodes.filter(n => !deleted.has(String(n.id)));
  const byId = new Map(kept.map(n => [String(n.id), n]));
  for (const upsert of data.upserts as Array<Record<string, unknown>>) {
    byId.set(String(upsert.id), upsert);
  }
  content.nodes = [...byId.values()];
  // 视口随补丁可选合入，与远端 NodePatchApplier 同口径：不传则顶层 view 原样保留。20261006-chenweihua
  if (data.view) content.view = data.view;
  page.content = JSON.stringify(content);
  page.revision += 1;
  page.updateTime = nowIso();
  const project = db.projects.find(p => p.id === page.projectId);
  if (project) project.updateTime = page.updateTime;
  saveDb(db);
  return page.revision;
}

async function updatePageOrder(orders: StudioPageOrderItem[]): Promise<void> {
  const db = loadDb();
  const map = new Map(orders.map(o => [o.id, o.sortOrder]));
  for (const page of db.pages) {
    const next = map.get(page.id);
    if (next !== undefined) page.sortOrder = next;
  }
  saveDb(db);
}

async function deletePages(ids: string[]): Promise<void> {
  const remove = new Set(ids);
  const db = loadDb();
  const byCanvas = new Map<string, number>();
  for (const page of db.pages) {
    if (!remove.has(page.id) || page.deletedAt) continue;
    if (!page.canvasId) fail('页面缺少归属画布');
    byCanvas.set(page.canvasId, (byCanvas.get(page.canvasId) ?? 0) + 1);
  }
  for (const [canvasId, n] of byCanvas) {
    const active = db.pages.filter(p => p.canvasId === canvasId && !p.deletedAt).length;
    if (active - n < 1) fail('画布内至少保留一页，无法全部移入回收站');
  }
  const ts = nowIso();
  for (const page of db.pages) {
    if (remove.has(page.id) && !page.deletedAt) page.deletedAt = ts;
  }
  saveDb(db);
}

async function listTrashPages(projectId: string): Promise<StudioPageRecord[]> {
  return loadDb()
    .pages.filter(p => p.projectId === projectId && Boolean(p.deletedAt))
    .sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)))
    .map(({ content: _content, ...rest }) => ({ ...rest, content: undefined }));
}

async function restorePages(ids: string[]): Promise<void> {
  const restore = new Set(ids);
  const db = loadDb();
  for (const page of db.pages) {
    if (restore.has(page.id) && page.deletedAt) page.deletedAt = null;
  }
  saveDb(db);
}

async function purgePages(ids: string[]): Promise<void> {
  const purge = new Set(ids);
  const db = loadDb();
  db.pages = db.pages.filter(p => !(purge.has(p.id) && p.deletedAt));
  saveDb(db);
}

async function listCanvases(projectId: string): Promise<StudioCanvasRecord[]> {
  return loadDb()
    .canvases.filter(c => c.projectId === projectId && !c.deletedAt)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(c => ({ ...c }));
}

async function listTrashCanvases(projectId: string): Promise<StudioCanvasRecord[]> {
  return loadDb()
    .canvases.filter(c => c.projectId === projectId && Boolean(c.deletedAt))
    .sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)))
    .map(c => ({ ...c }));
}

async function getCanvas(id: string): Promise<StudioCanvasRecord> {
  const canvas = loadDb().canvases.find(c => c.id === id);
  if (!canvas || canvas.deletedAt) fail('画布不存在或已在回收站');
  return { ...canvas };
}

async function createCanvas(data: StudioCanvasCreate): Promise<string> {
  const db = loadDb();
  const project = db.projects.find(p => p.id === data.projectId);
  if (!project) fail('项目不存在');
  const active = db.canvases.filter(c => c.projectId === data.projectId && !c.deletedAt);
  const maxOrder = active.reduce((m, c) => Math.max(m, c.sortOrder), -1);
  const ts = nowIso();
  const id = nextId('cv');
  db.canvases.push({
    id,
    projectId: data.projectId,
    canvasName: (data.canvasName ?? '').trim() || `画布 ${active.length + 1}`,
    sortOrder: data.sortOrder ?? maxOrder + 1,
    folderId: null,
    width: data.width ?? project.canvasWidth,
    height: data.height ?? project.canvasHeight,
    background: null,
    deletedAt: null,
    revision: 0,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  });
  project.updateTime = ts;
  saveDb(db);
  return id;
}

async function updateCanvas(data: StudioCanvasUpdate): Promise<number> {
  const db = loadDb();
  const canvas = db.canvases.find(c => c.id === data.id);
  if (!canvas || canvas.deletedAt) fail('画布不存在或已在回收站');
  if (canvas.revision !== data.revision) fail('该画布已被其他会话修改，请刷新后重试');
  if (data.canvasName !== undefined) canvas.canvasName = data.canvasName;
  if (data.width !== undefined) canvas.width = data.width;
  if (data.height !== undefined) canvas.height = data.height;
  if (data.background !== undefined) canvas.background = data.background;
  if (data.sortOrder !== undefined) canvas.sortOrder = data.sortOrder;
  canvas.revision += 1;
  canvas.updateTime = nowIso();
  saveDb(db);
  return canvas.revision;
}

async function updateCanvasOrder(orders: StudioCanvasOrderItem[]): Promise<void> {
  const db = loadDb();
  const map = new Map(orders.map(o => [o.id, o.sortOrder]));
  for (const canvas of db.canvases) {
    const next = map.get(canvas.id);
    if (next !== undefined) canvas.sortOrder = next;
  }
  saveDb(db);
}

async function deleteCanvases(ids: string[]): Promise<void> {
  const db = loadDb();
  const remove = new Set(ids);
  const first = db.canvases.find(c => remove.has(c.id));
  if (!first) fail('画布不存在');
  const active = db.canvases.filter(c => c.projectId === first.projectId && !c.deletedAt);
  if (active.length - ids.length < 1) fail('至少保留一张画布，无法全部移入回收站');
  const ts = nowIso();
  for (const canvas of db.canvases) {
    if (remove.has(canvas.id) && !canvas.deletedAt) {
      canvas.deletedAt = ts;
      canvas.updateTime = ts;
    }
  }
  saveDb(db);
}

async function restoreCanvases(ids: string[]): Promise<void> {
  const db = loadDb();
  const restore = new Set(ids);
  let n = 0;
  for (const canvas of db.canvases) {
    if (restore.has(canvas.id) && canvas.deletedAt) {
      canvas.deletedAt = null;
      canvas.updateTime = nowIso();
      n += 1;
    }
  }
  if (n === 0) fail('没有可恢复的画布');
  saveDb(db);
}

async function purgeCanvases(ids: string[]): Promise<void> {
  const db = loadDb();
  const purge = new Set(ids);
  const toRemove = db.canvases.filter(c => purge.has(c.id) && c.deletedAt).map(c => c.id);
  if (toRemove.length === 0) fail('没有可彻底删除的画布');
  const removeSet = new Set(toRemove);
  db.canvases = db.canvases.filter(c => !removeSet.has(c.id));
  db.pages = db.pages.filter(p => !p.canvasId || !removeSet.has(p.canvasId));
  saveDb(db);
}

async function assignCanvasFolder(canvasId: string, folderId: string | null): Promise<void> {
  const db = loadDb();
  const canvas = db.canvases.find(c => c.id === canvasId);
  if (!canvas || canvas.deletedAt) fail('画布不存在或已在回收站');
  if (folderId !== null) {
    const folder = db.folders.find(f => f.id === folderId);
    if (!folder) fail('文件夹不存在');
    if (folder.projectId !== canvas.projectId) fail('文件夹与画布不在同一项目');
  }
  canvas.folderId = folderId;
  canvas.updateTime = nowIso();
  saveDb(db);
}

async function listFolders(projectId: string): Promise<StudioFolderRecord[]> {
  return loadDb()
    .folders.filter(f => f.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(f => ({ ...f }));
}

async function getFolder(id: string): Promise<StudioFolderRecord> {
  const folder = loadDb().folders.find(f => f.id === id);
  if (!folder) fail('文件夹不存在');
  return { ...folder };
}

async function createFolder(data: StudioFolderCreate): Promise<string> {
  const db = loadDb();
  if (!db.projects.some(p => p.id === data.projectId)) fail('项目不存在');
  const siblings = db.folders.filter(f => f.projectId === data.projectId);
  const maxOrder = siblings.reduce((m, f) => Math.max(m, f.sortOrder), -1);
  const ts = nowIso();
  const id = nextId('fd');
  db.folders.push({
    id,
    projectId: data.projectId,
    folderName: (data.folderName ?? '').trim() || `文件夹 ${siblings.length + 1}`,
    sortOrder: data.sortOrder ?? maxOrder + 1,
    createBy: 'local',
    createTime: ts,
    updateBy: 'local',
    updateTime: ts
  });
  saveDb(db);
  return id;
}

async function updateFolder(data: StudioFolderUpdate): Promise<void> {
  const db = loadDb();
  const folder = db.folders.find(f => f.id === data.id);
  if (!folder) fail('文件夹不存在');
  if (data.folderName !== undefined) folder.folderName = data.folderName;
  if (data.sortOrder !== undefined) folder.sortOrder = data.sortOrder;
  folder.updateTime = nowIso();
  saveDb(db);
}

async function deleteFolders(ids: string[]): Promise<void> {
  const db = loadDb();
  const remove = new Set(ids);
  for (const canvas of db.canvases) {
    if (canvas.folderId && remove.has(canvas.folderId)) canvas.folderId = null;
  }
  db.folders = db.folders.filter(f => !remove.has(f.id));
  saveDb(db);
}

/** 本地仓储单例 */
export const localStudioRepository: StudioRepository = {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProjects,
  toggleProjectStar,
  countProjectPages,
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
  deleteFolders
};
