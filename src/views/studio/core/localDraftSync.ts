/* eslint-disable no-await-in-loop -- 本模块是一次性数据迁移，步骤之间存在硬依赖：
   必须先建项目才有 projectId、先建画布才能挂页、先建文件夹才能挂画布。
   顺序就是语义，并发化只会把依赖打断；迁移本身只在后端恢复那一瞬间跑一趟，
   串行带来的耗时远小于「建错从属关系」的代价。 */

/**
 * 本地草稿 → 服务端上推（P1-T27-08 的回程，20260929-chenweihua）
 *
 * 背景：后端 5xx / 断网时前端整体降级到 localStudioRepository，改动只落 localStorage；
 * 在此之前没有任何回程路径，服务恢复后本地那份改动等于被丢弃（横幅也只能提示用户
 * 重新打开在线项目）。本模块补上这条回程：探测到后端可用就把本地库整体推到服务器，
 * 推完清空本地库并切回 HTTP，之后一切读写都回到服务器。
 *
 * 迁移语义（步骤顺序即语义）：
 *   项目元信息 → 文件夹 → 画布 → 页面 → 页面事件/变量 → 排序
 *   1. 后端 createProject 会固定建 1 张默认画布 + 1 个默认页，必须复用它们，
 *      否则服务器上会留下孤儿画布与空白页；
 *   2. 后端保存页时会 strip content 里内嵌的 events/variables（独立表才是权威源），
 *      因此本地 content 内嵌的事件/变量必须另行写进 studio_event / studio_variable，
 *      否则这一趟迁移会静默丢掉全部交互逻辑；
 *   3. 全局变量不用单独迁 —— 后端只 strip 页 content，libraryJson 原样入库，
 *      打开项目时服务端自己会把 libraryJson.variables 惰性迁出到独立表。
 *
 * 幂等：本地 id → 服务器 id 的映射跨轮次保留（含失败后的重试），不会重复建对象；
 *      各实体的内容指纹未变就不发写请求，重跑轮只补增量。
 *
 * 依赖：./contentHash、./localDraftMode、../repository
 * 被依赖：views/studio/index.vue、views/studio/editor/index.vue
 */

import { readonly, ref } from 'vue';
import type { Ref } from 'vue';
import {
  clearLocalDraftDb,
  httpStudioRepository,
  readLocalDraftDb,
  studioEventHttp,
  studioVariableHttp
} from '../repository';
import type {
  LocalDb,
  StudioCanvasRecord,
  StudioEventUpsertPayload,
  StudioFolderRecord,
  StudioPageRecord,
  StudioProjectRecord,
  StudioVariableUpsertPayload
} from '../repository';
import { usePrefsStore } from '../stores/prefs';
import { contentHash } from './contentHash';
import { exitLocalDraftMode, isLocalDraftMode, isRetriableBackendError } from './localDraftMode';

/** 后端探测间隔。15s 是「恢复后体感即时」与「故障期间不打空炮」的折中 */
const PROBE_INTERVAL_MS = 15_000;

/**
 * 单次同步内允许的重跑轮数。
 * 每轮：把编辑器内存改动落库 → 读快照 → 推送 → 回读比对；库里又变了才进下一轮。
 * 正常情况下第 2 轮就收工；上限只是防止用户一直在编辑时无限循环。
 */
const MAX_ROUNDS = 5;

/** 成功/失败提示的保留时长，到点自动回到 idle（提示不该长期占着首页顶部） */
const STATE_LINGER_MS = 8_000;

export type LocalDraftSyncStatus = 'idle' | 'syncing' | 'success' | 'error';

export interface LocalDraftSyncState {
  status: LocalDraftSyncStatus;
  /** 展示文案；idle 为空串 */
  text: string;
}

const state = ref<LocalDraftSyncState>({ status: 'idle', text: '' });

/** 供首页横幅 / 编辑器订阅的同步状态（只读） */
export const localDraftSyncState: Readonly<Ref<LocalDraftSyncState>> = readonly(state);

/**
 * 本地 id → 服务器 id 映射与推送进度。
 * 跨轮次、跨重试保留：半途失败时下次继续用同一份映射，绝不重复建项目。
 */
interface SyncContext {
  projectIds: Map<string, string>;
  projectRevs: Map<string, number>;
  canvasIds: Map<string, string>;
  canvasRevs: Map<string, number>;
  pageIds: Map<string, string>;
  pageRevs: Map<string, number>;
  folderIds: Map<string, string>;
  /** 本地项目 id → 承接默认画布 / 默认页的服务器 id（页面无画布可挂时的兜底） */
  hostCanvasIds: Map<string, string>;
  /** 画布在服务器上是否已进回收站（决定下一次要 delete 还是 restore） */
  canvasTrashed: Map<string, boolean>;
  /** 指纹表：`种类:本地id` → 上次推送过的内容指纹 */
  fingerprints: Map<string, string>;
  /** 本地页 id → 已推送的事件行 id（重跑轮先删后插，避免重复行） */
  pageEventRows: Map<string, string[]>;
  pageVarRows: Map<string, string[]>;
  /** 最近一次完整推送的快照指纹 */
  pushedFingerprint: string;
}

let context: SyncContext | null = null;
let inFlight = false;
let probeTimer: ReturnType<typeof setInterval> | null = null;
let lingerTimer: ReturnType<typeof setTimeout> | null = null;
/** 编辑器注册的「把内存改动落进本地库」钩子；首页没有可落库的内存文档，故可为空 */
let flushHook: (() => Promise<void>) | null = null;
/** 上次成功同步的本地项目 → 服务器项目对照，供编辑器换到在线地址 */
let lastProjectMap: Map<string, string> | null = null;

function createContext(): SyncContext {
  return {
    projectIds: new Map(),
    projectRevs: new Map(),
    canvasIds: new Map(),
    canvasRevs: new Map(),
    pageIds: new Map(),
    pageRevs: new Map(),
    folderIds: new Map(),
    hostCanvasIds: new Map(),
    canvasTrashed: new Map(),
    fingerprints: new Map(),
    pageEventRows: new Map(),
    pageVarRows: new Map(),
    pushedFingerprint: ''
  };
}

function setState(status: LocalDraftSyncStatus, text: string, sticky = false): void {
  if (lingerTimer !== null) {
    clearTimeout(lingerTimer);
    lingerTimer = null;
  }
  state.value = { status, text };
  // sticky：需要用户动手才能解除的问题（如重新登录）。它不能到点自隐 ——
  // 探测是 15s 一轮，自隐会变成「亮 8s、灭 7s」的反复闪烁。
  if (!sticky && (status === 'success' || status === 'error')) {
    lingerTimer = setTimeout(() => {
      lingerTimer = null;
      // 提示自然过期即可；期间若已开始新一轮同步，状态已被覆盖，这里不再动它
      if (state.value.status === status) state.value = { status: 'idle', text: '' };
    }, STATE_LINGER_MS);
  }
}

// ============================================================
// 指纹：只覆盖「会被推送到服务器」的字段
// 未变即代表服务器上已是这份内容，于是可以跳过写请求、也可以在收工时安全判定「推完了」
// ============================================================

function projectFingerprint(project: StudioProjectRecord): string {
  return [
    project.projectName,
    project.projectType,
    project.description ?? '',
    project.canvasWidth,
    project.canvasHeight,
    project.coverUrl ?? '',
    project.libraryJson ?? ''
  ].join('\u0001');
}

/** 画布元信息（不含归属与回收站状态，那两项各自独立判定） */
function canvasFingerprint(canvas: StudioCanvasRecord): string {
  return [canvas.canvasName, canvas.width, canvas.height, canvas.background ?? ''].join('\u0001');
}

/** 画布的归属与回收站状态 */
function canvasStateFingerprint(canvas: StudioCanvasRecord): string {
  return [canvas.folderId ?? '', canvas.deletedAt ? '1' : '0'].join('\u0001');
}

/**
 * 页面元信息 + 内容。
 * 刻意不含 canvasId：后端更新页的 SQL 根本没有 canvas_id 这一列，
 * 页的归属只在新建时决定 —— 把画布写进指纹只会制造永远追不平的假差异。
 * 也不含 sortOrder：排序走 updatePageOrder，不该触发一次整页 PUT。
 */
function pageFingerprint(page: StudioPageRecord): string {
  return [
    page.pageName,
    page.width,
    page.height,
    page.background ?? '',
    page.content ? contentHash(page.content) : ''
  ].join('\u0001');
}

function folderFingerprint(folder: StudioFolderRecord): string {
  return [folder.folderName, folder.sortOrder].join('\u0001');
}

/** 顺序指纹：id + 序号。顺序只影响展示，故与实体指纹分开判定 */
function orderFingerprint(items: { id: string; sortOrder: number }[]): string {
  return items
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(item => `${item.id}:${item.sortOrder}`)
    .join(',');
}

/**
 * 整库快照指纹：覆盖上面每一个会被推送的维度。
 * 与推送完成后的回读指纹一致 ⇒ 本地已无未上推内容，可以清库切回服务器。
 */
function snapshotFingerprint(db: LocalDb): string {
  return JSON.stringify([
    db.projects.map(p => `${p.id}\u0001${projectFingerprint(p)}\u0001${p.starred}`),
    db.canvases.map(c => `${c.id}\u0001${canvasFingerprint(c)}\u0001${canvasStateFingerprint(c)}`),
    orderFingerprint(db.canvases),
    db.pages.map(p => `${p.id}\u0001${pageFingerprint(p)}`),
    orderFingerprint(db.pages),
    db.folders.map(f => `${f.id}\u0001${folderFingerprint(f)}`)
  ]);
}

// ============================================================
// content 内嵌运行期数据解析
// 本地草稿模式不迁出独立表（useDocumentSession 在本地模式跳过 hydrate），
// 事件/变量仍在页 content 里，必须在推送时拆出来单独入表
// ============================================================

function parseJsonObject(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    // content 坏了只影响这一页的运行期数据；整趟迁移不能因此中断
    return null;
  }
}

function stringifyTriggerParam(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  return String(value);
}

function stringifyDefaultValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (value === undefined || value === null) return '';
  return String(value);
}

interface PageRuntime {
  events: StudioEventUpsertPayload[];
  variables: StudioVariableUpsertPayload[];
}

/** 抽出页 content 内嵌的事件（页级 + 节点级）与页面变量 */
function extractPageRuntime(content: string | null | undefined): PageRuntime {
  const events: StudioEventUpsertPayload[] = [];
  const variables: StudioVariableUpsertPayload[] = [];
  const root = parseJsonObject(content);
  if (!root) return { events, variables };

  // 服务端 insert/update 会先把 content 内嵌事件 strip 掉，这里重建的 sortNo 与页面展示顺序一致
  let sortNo = 0;
  const pushEvent = (scope: 'page' | 'component', nodeId: string, raw: unknown): void => {
    if (raw === null || typeof raw !== 'object') return;
    const item = raw as {
      id?: unknown;
      trigger?: unknown;
      triggerParam?: unknown;
      actions?: unknown;
      enabled?: unknown;
    };
    events.push({
      // tempId 是服务端回包认出「这是哪条」的唯一凭据；本地 id 缺失时给个稳定占位
      tempId: typeof item.id === 'string' && item.id ? item.id : `sync-ev-${scope}-${nodeId}-${sortNo}`,
      nodeId,
      scope,
      trigger: String(item.trigger ?? ''),
      triggerParam: stringifyTriggerParam(item.triggerParam),
      actions: JSON.stringify(Array.isArray(item.actions) ? item.actions : []),
      sortNo,
      enabled: item.enabled === false ? '0' : '1'
    });
    sortNo += 1;
  };

  const walkNodes = (nodes: unknown): void => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (node !== null && typeof node === 'object') {
        const item = node as { id?: unknown; events?: unknown; children?: unknown };
        const nodeId = typeof item.id === 'string' ? item.id : '';
        if (nodeId && Array.isArray(item.events)) {
          for (const ev of item.events) pushEvent('component', nodeId, ev);
        }
        walkNodes(item.children);
      }
    }
  };

  if (Array.isArray(root.events)) {
    for (const ev of root.events) pushEvent('page', '', ev);
  }
  walkNodes(root.nodes);
  // 兼容旧字段名
  walkNodes(root.components);

  if (Array.isArray(root.variables)) {
    let index = 0;
    for (const variable of root.variables) {
      if (variable !== null && typeof variable === 'object') {
        const item = variable as {
          id?: unknown;
          name?: unknown;
          type?: unknown;
          scope?: unknown;
          defaultValue?: unknown;
        };
        // 全局变量随 libraryJson 入库，由服务端惰性迁出；这里只搬页面级
        if (item.scope === 'page') {
          variables.push({
            tempId: typeof item.id === 'string' && item.id ? item.id : `sync-var-${index}`,
            scope: 'page',
            name: String(item.name ?? ''),
            value: stringifyDefaultValue(item.defaultValue),
            valueType: String(item.type ?? 'text'),
            sortNo: index
          });
          index += 1;
        }
      }
    }
  }

  return { events, variables };
}

// ============================================================
// 推送
// ============================================================

/**
 * 单个项目的推送范围。
 * 收成一个对象而不是逐个位置参数：这几个值总是成组出现（服务器 id / 本地 id / 快照 / 映射），
 * 位置参数一多就难免传错顺序，而这类错不会报错，只会静默写错对象。
 */
interface ProjectPushScope {
  /** 服务器上的项目 id */
  serverProjectId: string;
  /** 本地项目 id（用来从快照里挑出该项目的对象） */
  projectId: string;
  /** 本次推送依据的本地库快照 */
  db: LocalDb;
  /** 跨轮次映射 */
  ctx: SyncContext;
}

/**
 * 复用后端建项时自动创建的默认画布与默认页。
 * 默认画布 → 本地排序最前的活跃画布；默认页 → 挂在该画布上、排序最前的本地页。
 * 之所以要按「归属」挑页：后端更新接口不支持改页的 canvasId，页挂错画布就再也搬不回来。
 * 若该项目在活跃画布上一页都没有（本地允许删空画布里的页），默认页只能留在服务器上，
 * 表现为一张多余的空页 —— 宁可多一张空页，也不能丢用户真正的内容。
 */
async function adoptDefaultCanvasAndPage(scope: ProjectPushScope): Promise<void> {
  const { serverProjectId, projectId, db, ctx } = scope;
  const [canvases, pages] = await Promise.all([
    httpStudioRepository.listCanvases(serverProjectId),
    httpStudioRepository.listPages(serverProjectId)
  ]);
  const defaultCanvas = canvases[0];
  if (!defaultCanvas) return;

  const localCanvases = db.canvases
    .filter(c => c.projectId === projectId && !c.deletedAt)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const hostCanvas = localCanvases[0];
  if (!hostCanvas) return;

  ctx.canvasIds.set(hostCanvas.id, defaultCanvas.id);
  ctx.canvasRevs.set(hostCanvas.id, defaultCanvas.revision);
  ctx.hostCanvasIds.set(projectId, defaultCanvas.id);

  const hostPage = db.pages
    .filter(p => p.projectId === projectId && p.canvasId === hostCanvas.id)
    .sort((a, b) => a.sortOrder - b.sortOrder)[0];
  const defaultPage = pages[0];
  if (hostPage && defaultPage) {
    ctx.pageIds.set(hostPage.id, defaultPage.id);
    ctx.pageRevs.set(hostPage.id, defaultPage.revision);
  }
}

async function ensureProject(project: StudioProjectRecord, db: LocalDb, ctx: SyncContext): Promise<string> {
  const mapped = ctx.projectIds.get(project.id);
  if (mapped) return mapped;
  const serverId = await httpStudioRepository.createProject({
    projectName: project.projectName,
    projectType: project.projectType,
    description: project.description ?? undefined,
    canvasWidth: project.canvasWidth,
    canvasHeight: project.canvasHeight
  });
  ctx.projectIds.set(project.id, serverId);
  // 新建项目的 revision 固定为 0；后续 updateProject 必须带它才能过乐观锁
  ctx.projectRevs.set(project.id, 0);
  await adoptDefaultCanvasAndPage({ serverProjectId: serverId, projectId: project.id, db, ctx });
  return serverId;
}

/**
 * 推送文件夹。服务端 insert 只在缺省时才给 max+1，因此必须带上本地序号，
 * 否则文件夹顺序会被打乱。
 */
async function ensureFolders(serverProjectId: string, folders: StudioFolderRecord[], ctx: SyncContext): Promise<void> {
  for (const folder of folders) {
    const folderFp = folderFingerprint(folder);
    const mapped = ctx.folderIds.get(folder.id);
    if (!mapped) {
      const serverId = await httpStudioRepository.createFolder({
        projectId: serverProjectId,
        folderName: folder.folderName,
        sortOrder: folder.sortOrder
      });
      ctx.folderIds.set(folder.id, serverId);
      ctx.fingerprints.set(`folder:${folder.id}`, folderFp);
    } else if (ctx.fingerprints.get(`folder:${folder.id}`) !== folderFp) {
      // updateFolder 不带乐观锁，重名/改名都能直接落库
      await httpStudioRepository.updateFolder({
        id: mapped,
        folderName: folder.folderName,
        sortOrder: folder.sortOrder
      });
      ctx.fingerprints.set(`folder:${folder.id}`, folderFp);
    }
  }
}

async function ensureCanvases(
  serverProjectId: string,
  canvases: StudioCanvasRecord[],
  ctx: SyncContext
): Promise<void> {
  // 活跃画布在前：默认画布只能被活跃画布认领，先建活跃的才能保证从属正确
  const ordered = [
    ...canvases.filter(c => !c.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder),
    ...canvases.filter(c => c.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder)
  ];

  for (const canvas of ordered) {
    let serverId = ctx.canvasIds.get(canvas.id);
    if (!serverId) {
      serverId = await httpStudioRepository.createCanvas({
        projectId: serverProjectId,
        canvasName: canvas.canvasName,
        width: canvas.width,
        height: canvas.height
      });
      ctx.canvasIds.set(canvas.id, serverId);
      ctx.canvasRevs.set(canvas.id, 0);
    }

    const metaFp = canvasFingerprint(canvas);
    if (ctx.fingerprints.get(`canvas:${canvas.id}`) !== metaFp) {
      const revision = ctx.canvasRevs.get(canvas.id) ?? 0;
      const next = await httpStudioRepository.updateCanvas({
        id: serverId,
        revision,
        canvasName: canvas.canvasName,
        width: canvas.width,
        height: canvas.height,
        // 后端只在非空时覆盖 background：本地为 null 时保持服务器原样
        ...(canvas.background ? { background: canvas.background } : {})
      });
      ctx.canvasRevs.set(canvas.id, next);
      ctx.fingerprints.set(`canvas:${canvas.id}`, metaFp);
    }

    const stateFp = canvasStateFingerprint(canvas);
    if (ctx.fingerprints.get(`canvasState:${canvas.id}`) !== stateFp) {
      const folderId = canvas.folderId ? (ctx.folderIds.get(canvas.folderId) ?? null) : null;
      if (folderId) await httpStudioRepository.assignCanvasFolder(serverId, folderId);
      // 回收站状态只在「确实变过」时才发请求：新建画布本来就在回收站外，
      // 对它调 restore 只会换回一句「没有可恢复的画布」
      const trashedBefore = ctx.canvasTrashed.get(canvas.id) ?? false;
      if (canvas.deletedAt && !trashedBefore) await httpStudioRepository.deleteCanvases([serverId]);
      else if (!canvas.deletedAt && trashedBefore) await httpStudioRepository.restoreCanvases([serverId]);
      ctx.canvasTrashed.set(canvas.id, Boolean(canvas.deletedAt));
      ctx.fingerprints.set(`canvasState:${canvas.id}`, stateFp);
    }
  }
}

async function ensurePages(scope: ProjectPushScope, pages: StudioPageRecord[]): Promise<void> {
  const { serverProjectId, projectId, ctx } = scope;
  const fallbackCanvasId = ctx.hostCanvasIds.get(projectId) ?? '';
  for (const page of pages) {
    let serverId = ctx.pageIds.get(page.id);
    if (!serverId) {
      // 悬空 canvasId（本地库被手工改坏等）不能丢页：挂到承接默认画布的那张上
      const canvasId = (page.canvasId ? ctx.canvasIds.get(page.canvasId) : '') ?? fallbackCanvasId;
      serverId = await httpStudioRepository.createPage({
        projectId: serverProjectId,
        pageName: page.pageName,
        canvasId,
        width: page.width,
        height: page.height
      });
      ctx.pageIds.set(page.id, serverId);
      ctx.pageRevs.set(page.id, 0);
    }

    const fp = pageFingerprint(page);
    if (ctx.fingerprints.get(`page:${page.id}`) !== fp) {
      const revision = ctx.pageRevs.get(page.id) ?? 0;
      const next = await httpStudioRepository.savePage({
        id: serverId,
        revision,
        pageName: page.pageName,
        width: page.width,
        height: page.height,
        ...(page.background ? { background: page.background } : {}),
        content: page.content ?? undefined
      });
      ctx.pageRevs.set(page.id, next);
      ctx.fingerprints.set(`page:${page.id}`, fp);
    }
  }
}

/**
 * 把某页 content 内嵌的事件/变量搬进独立表。
 *
 * 重跑轮先删上一轮写下的行再整体重插：本地事件 id 是会话级临时 id，
 * 只能当 tempId 用来新建，无法作为更新凭据；先删后插才能保证不留下重复行。
 */
async function ensurePageRuntime(serverProjectId: string, page: StudioPageRecord, ctx: SyncContext): Promise<void> {
  const serverPageId = ctx.pageIds.get(page.id);
  if (!serverPageId) return;
  const runtime = extractPageRuntime(page.content);

  const eventFp = JSON.stringify(runtime.events);
  const prevEventIds = ctx.pageEventRows.get(page.id) ?? [];
  if (ctx.fingerprints.get(`events:${page.id}`) !== eventFp) {
    if (runtime.events.length > 0 || prevEventIds.length > 0) {
      const saved = await studioEventHttp.batchSave({
        projectId: serverProjectId,
        pageId: serverPageId,
        upserts: runtime.events,
        deleteIds: prevEventIds
      });
      ctx.pageEventRows.set(
        page.id,
        saved.map(row => row.id).filter(id => id !== '')
      );
    }
    ctx.fingerprints.set(`events:${page.id}`, eventFp);
  }

  const varFp = JSON.stringify(runtime.variables);
  const prevVarIds = ctx.pageVarRows.get(page.id) ?? [];
  if (ctx.fingerprints.get(`vars:${page.id}`) !== varFp) {
    if (runtime.variables.length > 0 || prevVarIds.length > 0) {
      const saved = await studioVariableHttp.batchSave({
        projectId: serverProjectId,
        pageId: serverPageId,
        upserts: runtime.variables,
        deleteIds: prevVarIds
      });
      ctx.pageVarRows.set(
        page.id,
        saved.map(row => row.id).filter(id => id !== '')
      );
    }
    ctx.fingerprints.set(`vars:${page.id}`, varFp);
  }
}

/** 推送项目元信息（组件库 JSON / 描述 / 封面 / 收藏） */
async function ensureProjectMeta(project: StudioProjectRecord, ctx: SyncContext): Promise<void> {
  const serverId = ctx.projectIds.get(project.id);
  if (!serverId) return;

  const fp = projectFingerprint(project);
  if (ctx.fingerprints.get(`project:${project.id}`) !== fp) {
    const revision = ctx.projectRevs.get(project.id) ?? 0;
    const next = await httpStudioRepository.updateProject({
      id: serverId,
      revision,
      projectName: project.projectName,
      description: project.description ?? undefined,
      coverUrl: project.coverUrl ?? undefined,
      canvasWidth: project.canvasWidth,
      canvasHeight: project.canvasHeight,
      // 组件库 / 全局变量 / 文本样式都在这里；原样上推，服务端打开时自己惰性迁出
      libraryJson: project.libraryJson ?? null
    });
    ctx.projectRevs.set(project.id, next);
    ctx.fingerprints.set(`project:${project.id}`, fp);
  }

  const starFp = project.starred;
  if (ctx.fingerprints.get(`star:${project.id}`) !== starFp) {
    if (project.starred === '1') await httpStudioRepository.toggleProjectStar(serverId, '1');
    ctx.fingerprints.set(`star:${project.id}`, starFp);
  }
}

/** 推送单个项目的全部对象（按依赖顺序） */
async function pushProject(project: StudioProjectRecord, db: LocalDb, ctx: SyncContext): Promise<void> {
  const serverProjectId = await ensureProject(project, db, ctx);
  const scope: ProjectPushScope = { serverProjectId, projectId: project.id, db, ctx };
  const canvases = db.canvases.filter(c => c.projectId === project.id);
  const pages = db.pages.filter(p => p.projectId === project.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const folders = db.folders.filter(f => f.projectId === project.id);

  await ensureFolders(serverProjectId, folders, ctx);
  await ensureCanvases(serverProjectId, canvases, ctx);
  await ensurePages(scope, pages);

  // 排序：新对象由服务端按创建顺序给了 0..n，值可能与本地不同但相对顺序一致；
  // 仍统一推一遍，保证之后本地拖动排序与服务器完全对齐
  const canvasOrders = canvases.map(canvas => ({
    id: ctx.canvasIds.get(canvas.id) ?? '',
    sortOrder: canvas.sortOrder
  }));
  const canvasOrderFp = orderFingerprint(canvases);
  if (ctx.fingerprints.get(`canvasOrder:${project.id}`) !== canvasOrderFp) {
    const valid = canvasOrders.filter(item => item.id !== '');
    if (valid.length > 0) await httpStudioRepository.updateCanvasOrder(valid);
    ctx.fingerprints.set(`canvasOrder:${project.id}`, canvasOrderFp);
  }

  const pageOrders = pages.map(page => ({
    id: ctx.pageIds.get(page.id) ?? '',
    sortOrder: page.sortOrder
  }));
  const pageOrderFp = orderFingerprint(pages);
  if (ctx.fingerprints.get(`pageOrder:${project.id}`) !== pageOrderFp) {
    const valid = pageOrders.filter(item => item.id !== '');
    if (valid.length > 0) await httpStudioRepository.updatePageOrder(valid);
    ctx.fingerprints.set(`pageOrder:${project.id}`, pageOrderFp);
  }

  for (const page of pages) {
    await ensurePageRuntime(serverProjectId, page, ctx);
  }
  await ensureProjectMeta(project, ctx);
}

/** 把一份本地库快照整体推到服务器 */
async function pushSnapshot(db: LocalDb, ctx: SyncContext): Promise<{ projects: number; pages: number }> {
  for (const project of db.projects) {
    await pushProject(project, db, ctx);
  }
  return { projects: db.projects.length, pages: db.pages.length };
}

// ============================================================
// 编排：探测 → 分轮推送 → 收工
// ============================================================

/**
 * 探测后端是否可用（探测本身就是一次最小代价的真实读请求）。
 * @returns ok 可用；down 仍不可达（等下一轮）；auth 服务通了但当前账号无权（401/403，须重新登录）
 */
async function probeBackendReachable(): Promise<'ok' | 'down' | 'auth'> {
  try {
    await httpStudioRepository.listProjects({ pageNum: 1, pageSize: 1 });
    return 'ok';
  } catch (error) {
    return isRetriableBackendError(error) ? 'down' : 'auth';
  }
}

/** 鉴权类失败：服务已恢复但当前身份进不去，必须提示用户重新登录（且提示不自动消失） */
const AUTH_BLOCKED_TEXT = '服务已恢复，但当前账号无权访问服务器，请重新登录后稍候自动同步';

/**
 * 收工：清空本地库并切回 HTTP。
 * 这两步必须在同一个同步块里完成 —— 中间一旦插入 await，用户此刻的编辑就可能
 * 写进刚被清空的库，或者带着本地 id 去写服务器。
 */
function finishSync(ctx: SyncContext, counts: { projects: number; pages: number }, prefsSynced: boolean): void {
  lastProjectMap = new Map(ctx.projectIds);
  context = null;
  clearLocalDraftDb();
  exitLocalDraftMode();
  const detail = counts.pages > 0 ? `${counts.projects} 个项目 / ${counts.pages} 个页面` : `${counts.projects} 个项目`;
  const prefsNote = prefsSynced ? '，偏好已同步' : '，偏好待下次变更自动同步';
  setState('success', `本地草稿已同步到服务器（${detail}）${prefsNote}，已切回在线模式`);
}

/**
 * 执行一次同步。返回是否成功切回服务器。
 * @param ctx 跨重试保留的映射上下文；由调用方保证串行
 */
async function runSync(ctx: SyncContext): Promise<boolean> {
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    // 先把编辑器内存里的改动落进本地库：否则迁移的是上一次落库的旧快照
    if (flushHook) {
      try {
        await flushHook();
      } catch {
        // 落库失败不阻断迁移：以库里现有内容为准，剩下的留到下一轮
      }
    }

    const db = readLocalDraftDb();
    const fp = snapshotFingerprint(db);
    if (fp === ctx.pushedFingerprint) {
      // 项目/页面已全部推送一致 → 收工前把未同步偏好也补推后台（文档 35 §8.1；
      // 失败不阻断切回在线模式，偏好留待下次变更自动补推）
      const prefsSynced = await usePrefsStore().flushPreferencesToBackend();
      finishSync(ctx, { projects: db.projects.length, pages: db.pages.length }, prefsSynced);
      return true;
    }

    await pushSnapshot(db, ctx);
    ctx.pushedFingerprint = fp;
  }

  // 库里内容在同步期间持续变化（用户在一直编辑）：保留映射，等下一轮探测继续补
  const counts = { projects: ctx.projectIds.size, pages: ctx.pageIds.size };
  setState('error', `已推送 ${counts.projects} 个项目，但本地仍有新改动写入，稍候会自动继续同步`);
  return false;
}

/** 单飞 + 仅在本地草稿模式下工作的同步入口 */
async function trySync(): Promise<boolean> {
  if (inFlight || !isLocalDraftMode()) return false;
  inFlight = true;
  try {
    // 先探测再改状态：探测是 15s 一轮的常态动作，若先切到「正在同步」再回退，
    // 每次探测都会让横幅亮灭一次，正是用户最反感的闪烁。
    const probe = await probeBackendReachable();
    if (probe === 'auth') {
      // 服务通了、身份不通，只能靠用户重新登录；提示常驻，登录后本轮探测自会转为 ok
      setState('error', AUTH_BLOCKED_TEXT, true);
      return false;
    }
    // 仍不可达：什么都不动（可能正挂着上一条鉴权提示，那条比「还在等」更有用）
    if (probe === 'down') return false;

    setState('syncing', '正在把本地草稿同步到服务器…');
    // 后端可达即接管上下文：半途失败时下次沿用同一份映射，不会重复建项目
    context ??= createContext();
    const ok = await runSync(context);
    if (!ok && state.value.status === 'syncing') setState('idle', '');
    return ok;
  } catch (error) {
    setState('error', `同步本地草稿失败，稍候自动重试（${error instanceof Error ? error.message : '未知错误'}）`);
    return false;
  } finally {
    inFlight = false;
  }
}

/** 手动触发一次同步（测试与显式入口共用） */
export function syncLocalDraftNow(): Promise<boolean> {
  return trySync();
}

/** 上次成功同步时，本地项目 id 对应的服务器项目 id */
export function lastSyncedProjectId(localProjectId: string): string | undefined {
  return lastProjectMap?.get(localProjectId);
}

/** 编辑器注册「把内存改动写入本地库」的钩子；传 null 注销 */
export function registerLocalDraftFlushHook(hook: (() => Promise<void>) | null): void {
  flushHook = hook;
}

/**
 * 发起一次同步但不等待结果。
 * trySync 内部已吞掉全部异常，「不 reject」由构造保证；catch 只为满足 no-floating-promises。
 */
function fireSync(): void {
  trySync().catch(() => undefined);
}

/**
 * 启动自动同步（幂等）。
 * 定时探测 + 网络恢复 / 标签页重新可见时立即试一次：后端恢复后用户最快的那次感知
 * 通常就是切回标签页，等到下一个 15s 太慢。
 */
export function startLocalDraftAutoSync(): void {
  if (probeTimer === null) {
    probeTimer = setInterval(fireSync, PROBE_INTERVAL_MS);
    window.addEventListener('online', fireSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  fireSync();
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'visible') fireSync();
}

/** 单测重置：清掉定时器、上下文与状态 */
export function resetLocalDraftSyncForTest(): void {
  if (probeTimer !== null) {
    clearInterval(probeTimer);
    probeTimer = null;
    window.removeEventListener('online', fireSync);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
  if (lingerTimer !== null) {
    clearTimeout(lingerTimer);
    lingerTimer = null;
  }
  context = null;
  lastProjectMap = null;
  flushHook = null;
  inFlight = false;
  state.value = { status: 'idle', text: '' };
}
