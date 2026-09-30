/**
 * 本地草稿 → 服务端上推单测（P1-T27-08 的回程）。
 * 20260929-chenweihua
 *
 * 只用 HTTP 仓储的替身：本地库读写刻意走生产实现（localStorage 快照），
 * 这样 readLocalDraftDb / clearLocalDraftDb 也被真正覆盖到。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STUDIO_LS_PREFIX } from '../route';
import { enterLocalDraftMode, isLocalDraftMode, resetLocalDraftModeForTest } from './localDraftMode';
import {
  lastSyncedProjectId,
  localDraftSyncState,
  registerLocalDraftFlushHook,
  resetLocalDraftSyncForTest,
  syncLocalDraftNow
} from './localDraftSync';

// HTTP 侧整体替身；真实模块仍要加载，以便沿用它的本地库读写
const http = vi.hoisted(() => ({
  listProjects: vi.fn(),
  listCanvases: vi.fn(),
  listPages: vi.fn(),
  createProject: vi.fn(),
  createCanvas: vi.fn(),
  updateCanvas: vi.fn(),
  updateCanvasOrder: vi.fn(),
  assignCanvasFolder: vi.fn(),
  deleteCanvases: vi.fn(),
  restoreCanvases: vi.fn(),
  createPage: vi.fn(),
  savePage: vi.fn(),
  updatePageOrder: vi.fn(),
  createFolder: vi.fn(),
  updateFolder: vi.fn(),
  updateProject: vi.fn(),
  toggleProjectStar: vi.fn(),
  eventBatchSave: vi.fn(),
  variableBatchSave: vi.fn()
}));

vi.mock('../repository', async importOriginal => {
  const actual = await importOriginal<typeof import('../repository')>();
  return {
    ...actual,
    httpStudioRepository: {
      listProjects: http.listProjects,
      listCanvases: http.listCanvases,
      listPages: http.listPages,
      createProject: http.createProject,
      createCanvas: http.createCanvas,
      updateCanvas: http.updateCanvas,
      updateCanvasOrder: http.updateCanvasOrder,
      assignCanvasFolder: http.assignCanvasFolder,
      deleteCanvases: http.deleteCanvases,
      restoreCanvases: http.restoreCanvases,
      createPage: http.createPage,
      savePage: http.savePage,
      updatePageOrder: http.updatePageOrder,
      createFolder: http.createFolder,
      updateFolder: http.updateFolder,
      updateProject: http.updateProject,
      toggleProjectStar: http.toggleProjectStar
    },
    studioEventHttp: { batchSave: http.eventBatchSave },
    studioVariableHttp: { batchSave: http.variableBatchSave }
  };
});

// 偏好补推是 runSync 成功收工的挂钩点：替身掉 store，避免测试链到 pinia 与真实网络
const prefsFlush = vi.hoisted(() => ({ flush: vi.fn(async () => true) }));
vi.mock('../stores/prefs', () => ({
  usePrefsStore: () => ({ flushPreferencesToBackend: prefsFlush.flush })
}));

/** 本地库存储键；与 localStudioRepository 内的拼法保持一致 */
const LOCAL_DB_KEY = `${STUDIO_LS_PREFIX}local.db`;

/** 页内容里的运行期数据：1 条页级事件 + 1 条节点级事件 + 1 个页面变量 + 1 个全局变量 */
const PAGE_CONTENT = JSON.stringify({
  nodes: [
    {
      id: 'n1',
      events: [
        { id: 'ev-node-1', trigger: 'click', triggerParam: 'n1', actions: [{ type: 'navigate' }], enabled: true }
      ]
    }
  ],
  events: [{ id: 'ev-page-1', trigger: 'pageLoad', actions: [], enabled: true }],
  variables: [
    { id: 'var-page-1', name: 'count', type: 'number', scope: 'page', defaultValue: 0 },
    { id: 'var-global-1', name: 'theme', type: 'text', scope: 'global', defaultValue: 'dark' }
  ]
});

const AUDIT = {
  createBy: 'chenweihua',
  createTime: '2026-09-29 10:00:00',
  updateBy: 'chenweihua',
  updateTime: '2026-09-29 10:00:00'
};

/** 一项目 / 一画布 / 一页的最小本地库 */
function oneLocalDb() {
  return {
    projects: [
      {
        id: 'local-proj-1',
        projectName: '本地项目',
        projectType: 'design',
        description: null,
        canvasWidth: 1440,
        canvasHeight: 900,
        coverUrl: null,
        starred: '0',
        status: '0',
        revision: 1,
        libraryJson: null,
        ...AUDIT
      }
    ],
    canvases: [
      {
        id: 'local-canvas-1',
        projectId: 'local-proj-1',
        canvasName: '画布',
        sortOrder: 0,
        folderId: null,
        width: 1440,
        height: 900,
        background: null,
        deletedAt: null,
        revision: 1,
        ...AUDIT
      }
    ],
    pages: [
      {
        id: 'local-page-1',
        projectId: 'local-proj-1',
        canvasId: 'local-canvas-1',
        pageName: '页面 1',
        sortOrder: 0,
        width: 1440,
        height: 900,
        background: null,
        content: PAGE_CONTENT,
        revision: 1,
        ...AUDIT
      }
    ],
    folders: []
  };
}

function seedLocalDb(db: { projects: unknown[]; pages: unknown[]; canvases: unknown[]; folders: unknown[] }): void {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
}

function readSeededDb(): string | null {
  return localStorage.getItem(LOCAL_DB_KEY);
}

describe('localDraftSync', () => {
  beforeEach(() => {
    prefsFlush.flush.mockReset().mockResolvedValue(true);
    enterLocalDraftMode();
    http.listProjects.mockResolvedValue({ total: 0, rows: [] });
    http.createProject.mockResolvedValue('srv-proj-1');
    http.createCanvas.mockResolvedValue('srv-canvas-9');
    http.updateCanvas.mockResolvedValue(1);
    http.updateCanvasOrder.mockResolvedValue(undefined);
    http.assignCanvasFolder.mockResolvedValue(undefined);
    http.deleteCanvases.mockResolvedValue(undefined);
    http.restoreCanvases.mockResolvedValue(undefined);
    http.createPage.mockResolvedValue('srv-page-9');
    http.savePage.mockResolvedValue(1);
    http.updatePageOrder.mockResolvedValue(undefined);
    http.createFolder.mockResolvedValue('srv-folder-1');
    http.updateFolder.mockResolvedValue(undefined);
    http.updateProject.mockResolvedValue(1);
    http.toggleProjectStar.mockResolvedValue(undefined);
    http.eventBatchSave.mockResolvedValue([{ id: 'ev-row-1' }]);
    http.variableBatchSave.mockResolvedValue([{ id: 'var-row-1' }]);
    // 新建项目时后端必给的默认画布与默认页，迁移必须复用它们
    http.listCanvases.mockResolvedValue([
      {
        id: 'srv-canvas-1',
        projectId: 'srv-proj-1',
        canvasName: '画布',
        sortOrder: 0,
        folderId: null,
        width: 1440,
        height: 900,
        background: null,
        deletedAt: null,
        revision: 0
      }
    ]);
    http.listPages.mockResolvedValue([
      {
        id: 'srv-page-1',
        projectId: 'srv-proj-1',
        canvasId: 'srv-canvas-1',
        pageName: '页面 1',
        sortOrder: 0,
        width: 1440,
        height: 900,
        background: null,
        revision: 0
      }
    ]);
  });

  afterEach(() => {
    resetLocalDraftSyncForTest();
    resetLocalDraftModeForTest();
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('不在本地草稿模式：直接跳过，不探测不推送', async () => {
    resetLocalDraftModeForTest();
    seedLocalDb(oneLocalDb());

    expect(await syncLocalDraftNow()).toBe(false);
    expect(http.listProjects).not.toHaveBeenCalled();
    expect(readSeededDb()).not.toBeNull();
  });

  it('后端仍未恢复：不推送、不切模式、提示收场', async () => {
    seedLocalDb(oneLocalDb());
    http.listProjects.mockRejectedValue({ response: { status: 503 } });

    expect(await syncLocalDraftNow()).toBe(false);
    expect(isLocalDraftMode()).toBe(true);
    expect(http.createProject).not.toHaveBeenCalled();
    expect(readSeededDb()).not.toBeNull();
    expect(localDraftSyncState.value).toEqual({ status: 'idle', text: '' });
  });

  it('服务已通但鉴权失败：常驻提示、不推送', async () => {
    seedLocalDb(oneLocalDb());
    http.listProjects.mockRejectedValue({ response: { status: 403 } });

    expect(await syncLocalDraftNow()).toBe(false);
    expect(isLocalDraftMode()).toBe(true);
    expect(localDraftSyncState.value.status).toBe('error');
    expect(localDraftSyncState.value.text).toContain('重新登录');
    expect(http.createProject).not.toHaveBeenCalled();
  });

  it('本地库为空：只切回服务器，不建任何对象', async () => {
    seedLocalDb({ projects: [], pages: [], canvases: [], folders: [] });

    expect(await syncLocalDraftNow()).toBe(true);
    expect(isLocalDraftMode()).toBe(false);
    expect(http.createProject).not.toHaveBeenCalled();
    expect(readSeededDb()).toBeNull();
  });

  it('恢复后整体上推：复用默认画布/页、事件变量入独立表、清库并切回服务器', async () => {
    seedLocalDb(oneLocalDb());
    const flush = vi.fn().mockResolvedValue(undefined);
    registerLocalDraftFlushHook(flush);

    expect(await syncLocalDraftNow()).toBe(true);

    // 迁移前必须先把编辑器内存改动落库
    expect(flush).toHaveBeenCalled();
    // 收工：清库 + 切回在线 + 留下索引供编辑器换地址
    expect(isLocalDraftMode()).toBe(false);
    expect(readSeededDb()).toBeNull();
    expect(localDraftSyncState.value.status).toBe('success');
    expect(lastSyncedProjectId('local-proj-1')).toBe('srv-proj-1');

    // 默认画布与默认页被复用，不额外创建
    expect(http.createProject).toHaveBeenCalledTimes(1);
    expect(http.createCanvas).not.toHaveBeenCalled();
    expect(http.createPage).not.toHaveBeenCalled();
    // 新建对象本来就在回收站外，不得空发 restore
    expect(http.restoreCanvases).not.toHaveBeenCalled();
    expect(http.deleteCanvases).not.toHaveBeenCalled();

    expect(http.savePage).toHaveBeenCalledTimes(1);
    const savedPage = http.savePage.mock.calls[0][0];
    expect(savedPage.id).toBe('srv-page-1');
    expect(savedPage.content).toBe(PAGE_CONTENT);
    expect(http.updatePageOrder).toHaveBeenCalledWith([{ id: 'srv-page-1', sortOrder: 0 }]);

    // 页级事件在前、节点级在后；全局变量不在此搬（随 libraryJson 入库）
    const eventPayload = http.eventBatchSave.mock.calls[0][0];
    expect(eventPayload.projectId).toBe('srv-proj-1');
    expect(eventPayload.pageId).toBe('srv-page-1');
    expect(eventPayload.upserts.map((item: { tempId: string }) => item.tempId)).toEqual(['ev-page-1', 'ev-node-1']);
    expect(eventPayload.upserts.map((item: { scope: string }) => item.scope)).toEqual(['page', 'component']);
    expect(eventPayload.upserts.map((item: { sortNo: number }) => item.sortNo)).toEqual([0, 1]);

    const varPayload = http.variableBatchSave.mock.calls[0][0];
    expect(varPayload.upserts).toHaveLength(1);
    expect(varPayload.upserts[0].name).toBe('count');
  });

  it('半途失败后重试：沿用映射，不重复建项目、不重复建画布', async () => {
    seedLocalDb(oneLocalDb());
    http.savePage.mockRejectedValueOnce(new Error('写入失败'));

    expect(await syncLocalDraftNow()).toBe(false);
    expect(isLocalDraftMode()).toBe(true);
    expect(readSeededDb()).not.toBeNull();
    expect(http.createProject).toHaveBeenCalledTimes(1);

    expect(await syncLocalDraftNow()).toBe(true);
    expect(http.createProject).toHaveBeenCalledTimes(1);
    expect(http.createCanvas).not.toHaveBeenCalled();
    expect(http.createPage).not.toHaveBeenCalled();
    expect(readSeededDb()).toBeNull();
  });

  it('成功收工前补推未同步偏好，成功文案带偏好状态（Phase3 §4.3）', async () => {
    seedLocalDb(oneLocalDb());

    expect(await syncLocalDraftNow()).toBe(true);

    expect(prefsFlush.flush).toHaveBeenCalledTimes(1);
    expect(localDraftSyncState.value.text).toContain('偏好已同步');
  });

  it('偏好补推失败不阻断切回在线模式', async () => {
    seedLocalDb(oneLocalDb());
    prefsFlush.flush.mockResolvedValueOnce(false);

    expect(await syncLocalDraftNow()).toBe(true);
    expect(isLocalDraftMode()).toBe(false);
    expect(localDraftSyncState.value.text).toContain('偏好待下次变更自动同步');
  });
});
