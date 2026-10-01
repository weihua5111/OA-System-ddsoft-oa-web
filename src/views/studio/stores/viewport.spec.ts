/**
 * 平移要跟手，不能每帧抬高文档版本；松手必须立刻标脏并按模式持久化。
 *
 * 在线模式（默认）：视口只走后台防抖写（禁 localStorage），失败才落草稿；
 * 草稿模式：直接落 localStorage 草稿；恢复在线后草稿整体上推并清除。
 * 20260921-chenweihua / 20260922 立刻 markStruct + localStorage
 * 20260930-chenweihua：mock 三个后台客户端 —— document store 启动
 * 会拉后台偏好，viewport 平移停止会防抖写视口，单测不碰真实网络。
 * 20261001-chenweihua：后台优先策略 —— 在线禁 localStorage、草稿上推。
 */

import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioDocument, StudioPage } from '../types';
import { readViewSession } from '../core/viewSession';
import { enterLocalDraftMode, exitLocalDraftMode, resetLocalDraftModeForTest } from '../core/localDraftMode';
import { studioViewSessionHttp } from '../repository/remote/studioViewSessionHttp';
import { createPage, useDocumentStore } from './document';
import { useViewportStore } from './viewport';

vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => {})
  }
}));

vi.mock('../repository/remote/studioViewSessionHttp', () => ({
  studioViewSessionHttp: {
    getViewSession: vi.fn(async () => null),
    saveViewSession: vi.fn(async () => {}),
    flushViewSessionOnUnload: vi.fn(() => {})
  }
}));

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '100',
    docNo: '',
    name: '视口',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'none' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId: pages[0]?.id ?? '',
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

function nextFrame(): Promise<void> {
  return new Promise(resolve => {
    requestAnimationFrame(() => resolve());
  });
}

/** 等一个真实防抖周期（500ms），让后台写真正发出 */
function waitSyncFlush(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 520));
}

describe('viewport pan', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetLocalDraftModeForTest();
    localStorage.clear();
    vi.clearAllMocks();
    const document = useDocumentStore();
    const page = createPage('页 1');
    document.load({ document: makeDocument([page]), pageRevisions: { [page.id]: 1 } });
  });

  afterEach(() => {
    resetLocalDraftModeForTest();
    localStorage.clear();
    vi.useRealTimers();
  });

  it('同一帧多次平移要累加；落帧后写 page.view 并标脏（在线只走后台，不落 localStorage）', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const pageId = document.currentPage!.id;
    const version = document.version;

    viewport.panBy(30, 40);
    viewport.panBy(10, 5);
    expect(document.version).toBe(version);

    await nextFrame();
    expect(viewport.view.x).toBe(40);
    expect(viewport.view.y).toBe(45);
    expect(document.currentPage?.view).toEqual({ x: 40, y: 45, zoom: 1 });
    expect(document.version).toBeGreaterThan(version);
    // 后台通时视口禁 localStorage：防抖窗口内与发出后都不落盘
    expect(readViewSession('100', pageId)).toBeNull();
    expect(studioViewSessionHttp.saveViewSession).not.toHaveBeenCalled();

    await waitSyncFlush();
    expect(studioViewSessionHttp.saveViewSession).toHaveBeenCalledTimes(1);
    expect(studioViewSessionHttp.saveViewSession).toHaveBeenCalledWith('100', pageId, {
      x: 40,
      y: 45,
      zoom: 1
    });
  });

  it('拖动中的预览不改 view；松手一次写入并立刻 markStruct（在线禁 localStorage）', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const pageId = document.currentPage!.id;
    const version = document.version;

    viewport.preview({ x: 12, y: 8, zoom: 1 });
    viewport.preview({ x: 20, y: 9, zoom: 1 });
    expect(viewport.peek()).toEqual({ x: 20, y: 9, zoom: 1 });
    expect(viewport.view).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(document.version).toBe(version);

    viewport.commitPreview();
    expect(viewport.view).toEqual({ x: 20, y: 9, zoom: 1 });
    expect(document.currentPage?.view).toEqual({ x: 20, y: 9, zoom: 1 });
    expect(document.version).toBeGreaterThan(version);
    expect(viewport.isPreviewing()).toBe(false);
    expect(readViewSession('100', pageId)).toBeNull();

    await waitSyncFlush();
    expect(studioViewSessionHttp.saveViewSession).toHaveBeenCalledWith('100', pageId, {
      x: 20,
      y: 9,
      zoom: 1
    });
  });

  it('hydrateFromDocument 把 page.view 抄进 live', () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const page = document.currentPage!;
    page.view = { x: 80, y: 90, zoom: 1.25 };
    viewport.hydrateFromDocument();
    expect(viewport.view).toEqual({ x: 80, y: 90, zoom: 1.25 });
  });

  it('草稿模式：视口落 localStorage 草稿，不写后台', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const pageId = document.currentPage!.id;

    enterLocalDraftMode();
    viewport.panBy(30, 40);
    await nextFrame();

    expect(viewport.view).toEqual({ x: 30, y: 40, zoom: 1 });
    expect(readViewSession('100', pageId)).toEqual({ x: 30, y: 40, zoom: 1 });
    expect(studioViewSessionHttp.saveViewSession).not.toHaveBeenCalled();
  });

  it('在线写后台失败：落 localStorage 草稿兜底，本机值不丢', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const pageId = document.currentPage!.id;

    vi.mocked(studioViewSessionHttp.saveViewSession).mockRejectedValueOnce(new Error('network down'));
    viewport.panBy(30, 40);
    await nextFrame();
    await waitSyncFlush();

    // 后台不可达的瞬间：草稿落盘，恢复在线后 watch/加载流程会整体上推
    expect(readViewSession('100', pageId)).toEqual({ x: 30, y: 40, zoom: 1 });
  });

  it('恢复在线：草稿整体上推后台并清除', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const pageId = document.currentPage!.id;

    enterLocalDraftMode();
    viewport.panBy(30, 40);
    await nextFrame();
    expect(readViewSession('100', pageId)).toEqual({ x: 30, y: 40, zoom: 1 });

    exitLocalDraftMode();
    // 等上推微任务落定（saveViewSession resolve 后 removeViewSession 同步清草稿）
    await Promise.resolve();
    await Promise.resolve();

    expect(studioViewSessionHttp.saveViewSession).toHaveBeenCalledWith('100', pageId, {
      x: 30,
      y: 40,
      zoom: 1
    });
    expect(readViewSession('100', pageId)).toBeNull();
  });
});
