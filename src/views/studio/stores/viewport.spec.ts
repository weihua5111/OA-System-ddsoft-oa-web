/**
 * 平移要跟手，不能每帧抬高文档版本；视口全程不进 document.version（标脏会带出整页重算）。
 *
 * 视口只走后台防抖写；失败不改本机值、不落任何本地副本 ——
 * page.view 只在内存里更新，视口落库全靠 view_session 这一路。
 * 20260921-chenweihua / 20260922 markStruct（20261006 去掉）
 * 20260930-chenweihua：mock 三个后台客户端 —— document store 启动
 * 会拉后台偏好，viewport 平移停止会防抖写视口，单测不碰真实网络。
 * 20261002-chenweihua：本地草稿整体下线，视口不再留 localStorage 副本。
 */

import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioDocument, StudioPage } from '../types';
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
  return new Promise<void>(resolve => {
    setTimeout(resolve, 520);
  });
}

describe('viewport pan', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.clearAllMocks();
    const document = useDocumentStore();
    const page = createPage('页 1');
    document.load({
      document: makeDocument([page]),
      pageRevisions: { [page.id]: 1 }
    });
  });

  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('同一帧多次平移要累加；落帧后写 page.view 但不标脏（只走后台，不落本地副本）', async () => {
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
    // 视口不改文档版本：以前这里会递增，连带整页重画/索引重建/整页 PUT，性能白花的
    expect(document.version).toBe(version);
    // 防抖窗口内还没发出，发出后也不落盘：视口数据只存在于内存与后台
    expect(localStorage.length).toBe(0);
    expect(studioViewSessionHttp.saveViewSession).not.toHaveBeenCalled();

    await waitSyncFlush();
    expect(studioViewSessionHttp.saveViewSession).toHaveBeenCalledTimes(1);
    expect(studioViewSessionHttp.saveViewSession).toHaveBeenCalledWith('100', pageId, {
      x: 40,
      y: 45,
      zoom: 1
    });
  });

  it('拖动中的预览不改 view；松手一次写入但不标脏（不落本地副本）', async () => {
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
    expect(document.version).toBe(version);
    expect(viewport.isPreviewing()).toBe(false);
    expect(localStorage.length).toBe(0);

    await waitSyncFlush();
    expect(studioViewSessionHttp.saveViewSession).toHaveBeenCalledWith('100', pageId, {
      x: 20,
      y: 9,
      zoom: 1
    });
  });

  it('writeBack:false 只摆画框：不改 page.view、不写后台（预览页的 100% 居中）', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const version = document.version;
    const before = document.currentPage?.view ?? null;

    viewport.apply({ x: 300, y: 200, zoom: 1 }, { writeBack: false });
    await nextFrame();

    expect(viewport.view).toEqual({ x: 300, y: 200, zoom: 1 });
    expect(document.currentPage?.view ?? null).toEqual(before);
    expect(document.version).toBe(version);

    await waitSyncFlush();
    expect(studioViewSessionHttp.saveViewSession).not.toHaveBeenCalled();
  });

  it('hydrateFromDocument 把 page.view 抄进 live', () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const page = document.currentPage!;
    page.view = { x: 80, y: 90, zoom: 1.25 };
    viewport.hydrateFromDocument();
    expect(viewport.view).toEqual({ x: 80, y: 90, zoom: 1.25 });
  });

  it('写后台失败：不改本机值，也不落任何本地副本', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();

    vi.mocked(studioViewSessionHttp.saveViewSession).mockRejectedValueOnce(new Error('network down'));
    viewport.panBy(30, 40);
    await nextFrame();
    await waitSyncFlush();

    // 后台不可达：视口留在内存与 page.view（之后任何一次内容保存会带上它），
    // 本地不留副本 —— 本地副本会在恢复在线时反过来覆盖后台更权威的值
    expect(viewport.view).toEqual({ x: 30, y: 40, zoom: 1 });
    expect(document.currentPage?.view).toEqual({ x: 30, y: 40, zoom: 1 });
    expect(localStorage.length).toBe(0);
  });
});
